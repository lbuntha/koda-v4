#!/bin/bash
# Runs ON the VPS: switch api + app to images already built for one commit.
#
#   ssh root@<vps> bash -s -- <tag> < deploy/vps/activate.sh
#
# Used by deploy/vps/push-from-mac.sh (tag = short commit, built on the Mac)
# and by the GitHub deploy job (tag = full commit, built on GitHub). Both push
# to ghcr.io, whose koda images are public, so the server pulls without a
# login.
#
# The running images are kept as :prev; the new ones become :local, which is
# what the server's .env (KODA_TAG=local) runs, so a reboot or a later
# `docker compose up` keeps this version. Roll back with
#   docker tag <image>:prev <image>:local && docker compose up -d api app
# in /opt/koda/deploy/vps. Nothing else in that folder is touched.
set -euo pipefail
TAG="${1:?usage: activate.sh <image tag>}"
cd /opt/koda/deploy/vps
grep -q '^KODA_TAG=local$' .env || { echo "expected KODA_TAG=local in .env"; exit 1; }

for img in ghcr.io/lbuntha/koda-app ghcr.io/lbuntha/koda-api; do
  docker pull -q "$img:$TAG"
  docker image inspect "$img:local" >/dev/null 2>&1 && docker tag "$img:local" "$img:prev"
  docker tag "$img:$TAG" "$img:local"
done
docker compose up -d api app

s=""
for _ in $(seq 1 40); do
  s=$(curl -s -m 3 http://127.0.0.1:3101/v1/health || true)
  echo "$s" | grep -q '"ok"' && break
  sleep 3
done
echo "health: $s"
echo "$s" | grep -q '"ok"' || { echo "the API did not come up healthy"; exit 1; }
docker compose ps --format '{{.Name}} {{.Image}} {{.Status}}' | grep -E 'api|app'
docker image prune -f >/dev/null
echo "✓ running $TAG"
