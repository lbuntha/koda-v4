#!/bin/bash
# Ship from this Mac: GitHub and the VPS stay in step with one tested commit.
#
#   deploy/ship.sh github            merge, test, push main + buntha + kakada + pitou
#   deploy/ship.sh vps               the same, then deploy that commit to the VPS
#   deploy/ship.sh status            where main, buntha, kakada, pitou and the VPS are
#   deploy/ship.sh test              merge + test only; pushes nothing
#   options: --skip-tests            only when the owner says so
#            --build-on-mac          vps: build here instead of on GitHub
#                                    (a backup for when GitHub is down)
#
# Work happens in a clean worktree, so the working folder is never touched and
# uncommitted edits never ship:
#   1. fetch; start from local main and merge in origin/main, origin/buntha,
#      origin/kakada and origin/pitou (friends' work). A conflict stops here, nothing is pushed.
#   2. quick checks on that exact commit (a few minutes): app type-check and
#      the vitest files related to what changed since origin/main; API ruff,
#      "does it start" and the pytest files for what changed (in the dev api
#      image: Python 3.12 + ffmpeg, like GitHub's runner). The full suite is
#      GitHub's job after the push — this 8 GB Mac cannot run it in time.
#      A commit that passed once is remembered, so `vps` after `github` is quick.
#   3. push the one commit to main, buntha, kakada and pitou together (--atomic).
#   4. bring local main forward to it (skipped, with a warning, if an
#      uncommitted edit is in the way).
#   vps only:
#   5. refuse if the VPS runs a commit that this one does not contain
#      (another session deployed newer work).
#   6. start GitHub's deploy (Actions "Run workflow" on main): the full test
#      suite, then the images are built on GitHub, then the VPS pulls them
#      (deploy/vps/activate.sh). Wait for it, then confirm the VPS really runs
#      the commit. The Mac only waits: it can sleep the lid only after "done".
#      With --build-on-mac: deploy/vps/push-from-mac.sh <commit> instead.
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
VPS="${VPS:-root@37.44.244.129}"
BRANCHES=(main buntha kakada pitou)
PASSED="$REPO/.git/ship-passed"
STATE="$REPO/.git/ship"
mkdir -p "$STATE"

MODE="${1:-}"; shift || true
SKIP_TESTS=0
BUILD_ON_MAC=0
for arg in "$@"; do
  case "$arg" in
    --skip-tests) SKIP_TESTS=1 ;;
    --build-on-mac) BUILD_ON_MAC=1 ;;
    *) echo "unknown option: $arg"; exit 2 ;;
  esac
done

say()  { printf '\n\033[1m→ %s\033[0m\n' "$*"; }
fail() { printf '\n\033[31m✗ %s\033[0m\n' "$*"; exit 1; }
g()    { git -C "$REPO" "$@"; }

vps_commits() {  # every commit tag on the image the VPS app runs
  ssh -o ConnectTimeout=20 "$VPS" '
    id=$(docker image inspect -f "{{.Id}}" ghcr.io/lbuntha/koda-app:local 2>/dev/null) || exit 0
    docker images --no-trunc --format "{{.Tag}} {{.ID}}" ghcr.io/lbuntha/koda-app | awk -v id="$id" "\$2==id {print \$1}"
  ' | grep -vE '^(local|prev|latest)$' || true
}

status() {
  g fetch -q origin
  for b in "${BRANCHES[@]}"; do
    printf '%-8s %s\n' "$b" "$(g log -1 --format='%h %s' "origin/$b" | cut -c1-80)"
  done
  printf '%-8s %s\n' "local" "$(g log -1 --format='%h %s' main | cut -c1-80) (local main; folder on $(g branch --show-current))"
  printf '%-8s %s\n' "vps" "$(vps_commits | tr '\n' ' ')"
}

case "$MODE" in
  github|vps|test) ;;
  status) status; exit 0 ;;
  *) sed -n 2,8p "$0"; exit 2 ;;
esac

# Ships the local `main` branch, whichever branch the folder is on: sessions
# build on feature branches and merge them into main when they are done.
OLD_MAIN="$(g rev-parse main)"

# ── 1. merge ────────────────────────────────────────────────────────────────
say "fetch GitHub"
g fetch -q origin
for b in "${BRANCHES[@]}"; do
  g rev-parse -q --verify "origin/$b" >/dev/null || fail "origin/$b does not exist"
done

# One fixed scratch place, so a run that was killed (no chance to tidy up)
# is cleared by the next one. Outside .git: vitest skips files under .git.
# The real path (macOS /var is a link to /private/var): from the link,
# `vitest related` finds no tests and passes silently.
SCRATCH="$(cd "${TMPDIR:-/tmp}" && pwd -P)/koda-ship"
WT="$SCRATCH/worktree"
LOCK="$SCRATCH/lock"
API_TEST="koda-ship-api-test"
mkdir -p "$SCRATCH"
if ! mkdir "$LOCK" 2>/dev/null; then
  other="$(cat "$LOCK/pid" 2>/dev/null || true)"
  [ -n "$other" ] && kill -0 "$other" 2>/dev/null && fail "another ship run is going (pid $other) — wait for it"
  rm -rf "$LOCK"; mkdir "$LOCK"
fi
echo $$ >"$LOCK/pid"
cleanup() {
  docker rm -f "$API_TEST" >/dev/null 2>&1 || true
  g worktree remove --force "$WT" >/dev/null 2>&1 || rm -rf "$WT"
  g worktree prune
  rm -rf "$LOCK"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
# Clear whatever a killed run left behind, then keep only the last 5 logs.
docker rm -f "$API_TEST" >/dev/null 2>&1 || true
g worktree remove --force "$WT" >/dev/null 2>&1 || rm -rf "$WT"
g worktree prune
# shellcheck disable=SC2012
ls -1t "$STATE" 2>/dev/null | tail -n +6 | while read -r old; do rm -rf "${STATE:?}/$old"; done
[ -f "$PASSED" ] && tail -n 50 "$PASSED" >"$PASSED.tmp" && mv "$PASSED.tmp" "$PASSED"
g worktree add -q --detach "$WT" main

for b in "${BRANCHES[@]}"; do
  n=$(git -C "$WT" rev-list --count "HEAD..origin/$b")
  [ "$n" = 0 ] && continue
  say "merge origin/$b ($n new commit(s))"
  git -C "$WT" log --oneline "HEAD..origin/$b" | head -20
  if ! git -C "$WT" merge -q --no-edit "origin/$b"; then
    git -C "$WT" diff --name-only --diff-filter=U
    fail "origin/$b conflicts with local main — resolve it by hand; nothing was pushed"
  fi
done
NEW="$(git -C "$WT" rev-parse HEAD)"
SHORT="$(git -C "$WT" rev-parse --short HEAD)"
echo "ship commit: $SHORT $(git -C "$WT" log -1 --format=%s)"

# ── 2. test ─────────────────────────────────────────────────────────────────
if grep -qx "$NEW" "$PASSED" 2>/dev/null; then
  say "tests already passed for $SHORT"
elif [ "$SKIP_TESTS" = 1 ]; then
  say "tests SKIPPED (--skip-tests)"
else
  LOG="$STATE/$SHORT"; mkdir -p "$LOG"
  say "test $SHORT (logs: $LOG)"

  # What changed since GitHub's main: those are the files worth testing here.
  BASE="$(g rev-parse origin/main)"
  CHANGED="$(git -C "$WT" diff --name-only --diff-filter=d "$BASE" HEAD)"
  echo "$(printf '%s\n' "$CHANGED" | grep -c . || true) file(s) changed since origin/main"

  # App: reuse the folder's node_modules unless the lockfile changed; one
  # suite at a time and two workers — more overloads this Mac.
  if cmp -s "$WT/package-lock.json" "$REPO/package-lock.json"; then
    [ -e "$WT/node_modules" ] || ln -sn "$REPO/node_modules" "$WT/node_modules"
  else
    echo "package-lock.json changed — npm ci in the worktree"
    (cd "$WT" && npm ci --no-audit --no-fund >"$LOG/npm-ci.log" 2>&1) || fail "npm ci failed — $LOG/npm-ci.log"
  fi
  echo "app: type-check ..."
  (cd "$WT" && npm run lint) >"$LOG/app.log" 2>&1 || {
    grep -E 'error TS' "$LOG/app.log" | head -30; fail "type-check failed — nothing was pushed ($LOG/app.log)"; }
  # Test files that changed, and the tests beside changed code (same folder;
  # a locale file counts for src/lib/i18n). Not `vitest related`: a change to
  # App.tsx or a locale makes nearly every test "related", and the whole
  # suite times out on this Mac. GitHub runs the full suite after the push.
  SRC="$(printf '%s\n' "$CHANGED" | grep -E '^src/.*\.(tsx?|jsx?|json)$' || true)"
  APP_TESTS=""
  for f in $SRC; do
    case "$f" in
      *.test.ts|*.test.tsx) APP_TESTS="$APP_TESTS $f"; continue ;;
      src/lib/i18n/locales/*) dir=src/lib/i18n ;;
      *) dir="$(dirname "$f")" ;;
    esac
    for t in "$WT/$dir"/*.test.ts "$WT/$dir"/*.test.tsx; do
      [ -e "$t" ] && APP_TESTS="$APP_TESTS ${t#"$WT/"}"
    done
  done
  APP_TESTS="$(printf '%s\n' $APP_TESTS | sort -u | grep . | tr '\n' ' ' || true)"
  if [ -n "$APP_TESTS" ]; then
    echo "app: $(printf '%s\n' $APP_TESTS | wc -l | tr -d ' ') test file(s) for the changed code ..."
    # shellcheck disable=SC2086
    (cd "$WT" && npx vitest run --maxWorkers=2 $APP_TESTS) >>"$LOG/app.log" 2>&1 || {
      grep -E 'FAIL|×|Test Files|Tests ' "$LOG/app.log" | head -30; fail "app tests failed — nothing was pushed ($LOG/app.log)"; }
    grep -E 'Test Files|Tests ' "$LOG/app.log" | tail -2
  else
    echo "app: no tests beside the changed app code"
  fi

  # API: the dev api image (deps + ffmpeg) running this commit's server code.
  API_CID="$(cd "$REPO" && docker compose ps -q api)"
  [ -n "$API_CID" ] || fail "start the dev stack first (docker compose up -d) — the API tests use its image and Mongo"
  IMAGE="$(docker inspect -f '{{.Config.Image}}' "$API_CID")"
  NET="$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{end}}' "$API_CID")"
  cmp -s "$WT/server/pyproject.toml" "$REPO/server/pyproject.toml" \
    || echo "warning: server/pyproject.toml changed — rebuild the api image if tests miss a package"
  # Test files that changed, and those naming a changed module (online_presence
  # or its route spelling online-presence).
  TESTS=""
  for f in $(printf '%s\n' "$CHANGED" | grep -E '^server/(app|tests)/.*\.py$' || true); do
    case "$f" in
      server/tests/test_*.py) TESTS="$TESTS ${f#server/}" ;;
      server/app/*)
        stem="$(basename "$f" .py)"
        [ "$stem" = __init__ ] && stem="$(basename "$(dirname "$f")")"
        for t in $(cd "$WT/server" && grep -lE "\b($stem|${stem//_/-})\b" tests/test_*.py 2>/dev/null || true); do
          TESTS="$TESTS $t"
        done ;;
    esac
  done
  # No matching test file must mean no tests: an empty list printed as " "
  # made pytest run the whole server suite, which hangs on this Mac.
  TESTS="$(printf '%s\n' $TESTS | grep . | sort -u | tr '\n' ' ' || true)"
  TESTS="${TESTS%% }"
  if [ -n "$(printf '%s\n' "$CHANGED" | grep -E '^server/' || true)" ]; then
    echo "api: ruff + start check${TESTS:+ + $(printf '%s\n' $TESTS | wc -l | tr -d ' ') test file(s)} ..."
    if ! docker run --rm --name "$API_TEST" --network "$NET" -w /srv \
      -v "$WT/server/app:/srv/app:ro" -v "$WT/server/tests:/srv/tests:ro" \
      -v "$WT/server/pyproject.toml:/srv/pyproject.toml:ro" \
      -e MONGODB_URI=mongodb://mongo:27017 -e JWT_SECRET=ship-only-secret-at-least-32-characters \
      -e PYTHONDONTWRITEBYTECODE=1 -e TESTS="$TESTS" \
      "$IMAGE" sh -c 'ruff check app tests && python -c "from app.main import create_app; create_app()" \
        && { [ -z "$TESTS" ] || pytest -q -p no:cacheprovider $TESTS; }' >"$LOG/api.log" 2>&1; then
      grep -E '^(FAILED|ERROR)|passed|failed|rror' "$LOG/api.log" | tail -30
      fail "API checks failed — nothing was pushed ($LOG/api.log)"
    fi
    echo "api: passed${TESTS:+ — $(tail -1 "$LOG/api.log")}"
  else
    echo "api: no server code changed"
  fi
  echo "$NEW" >>"$PASSED"
fi

# ── 3–4. GitHub + local main ────────────────────────────────────────────────
[ "$MODE" = test ] && { say "test only: $SHORT passed, nothing pushed"; exit 0; }
VPS_NOW=""
if [ "$MODE" = vps ]; then
  # Step 5 before anything moves: never roll the VPS back.
  say "check what the VPS runs"
  VPS_NOW="$(vps_commits)"
  echo "VPS: ${VPS_NOW:-(nothing tagged)}"
  covered=0
  for t in $VPS_NOW; do
    if ! g cat-file -e "$t^{commit}" 2>/dev/null; then
      fail "the VPS runs '$t', which this Mac has never seen — another session deployed it; stop and ask"
    fi
    if g merge-base --is-ancestor "$t" "$NEW"; then covered=1; fi
  done
  [ -z "$VPS_NOW" ] || [ "$covered" = 1 ] || fail "the VPS runs work that $SHORT does not contain — stop and ask"
fi

say "push $SHORT to ${BRANCHES[*]}"
refs=(); for b in "${BRANCHES[@]}"; do refs+=("$NEW:refs/heads/$b"); done
g push --atomic origin "${refs[@]}" || fail "push refused (someone pushed meanwhile?) — run again"

if [ "$OLD_MAIN" != "$NEW" ]; then
  if [ "$(g branch --show-current)" != main ]; then
    # main is not checked out, so moving it touches no file in the folder.
    g update-ref refs/heads/main "$NEW" "$OLD_MAIN" && echo "local main → $SHORT"
  elif g merge -q --ff-only "$NEW" 2>/dev/null; then
    echo "local main → $SHORT"
  else
    echo "warning: local main not moved — an uncommitted edit is in a file the merge changed. Commit or stash it, then: git merge --ff-only $SHORT"
  fi
fi

# ── 6. VPS ──────────────────────────────────────────────────────────────────
if [ "$MODE" = vps ]; then
  running=0
  for t in $VPS_NOW; do if [ "$(g rev-parse "$t^{commit}")" = "$NEW" ]; then running=1; fi; done
  if [ "$running" = 1 ]; then
    say "the VPS already runs $SHORT — nothing to deploy"
  else
    if [ "$BUILD_ON_MAC" = 1 ]; then
      say "deploy $SHORT to the VPS (built on this Mac)"
      "$REPO/deploy/vps/push-from-mac.sh" "$NEW"
      TAG="$SHORT"
    else
      TAG="$NEW"  # GitHub tags the images with the full commit
      say "GitHub: full tests, build and deploy $SHORT (about 10–15 min)"
      ghr() {  # gh with retries: the internet here drops now and then
        local i; for i in 1 2 3 4 5; do gh "$@" -R lbuntha/koda-v4 && return 0; sleep 10; done; return 1
      }
      before="$(ghr run list -w deploy.yml -e workflow_dispatch -L 1 --json databaseId -q '.[0].databaseId' || true)"
      ghr workflow run deploy.yml --ref main >/dev/null || fail "could not start GitHub's deploy — try again, or --build-on-mac"
      run=""
      for _ in $(seq 1 36); do
        sleep 5
        run="$(ghr run list -w deploy.yml -e workflow_dispatch -L 1 --json databaseId,headSha \
          -q ".[0] | select(.headSha==\"$NEW\") | .databaseId" || true)"
        [ -n "$run" ] && [ "$run" != "$before" ] && break
        run=""
      done
      [ -n "$run" ] || fail "GitHub's deploy run for $SHORT did not show up — look in the Actions tab"
      echo "run: https://github.com/lbuntha/koda-v4/actions/runs/$run"
      st=""
      while :; do
        st="$(ghr run view "$run" --json status,conclusion -q '.status + " " + .conclusion' || true)"
        case "$st" in completed*) break ;; esac
        sleep 30
      done
      ghr run view "$run" --json jobs -q '.jobs[] | "  \(.name): \(.conclusion)"' || true
      [ "$st" = "completed success" ] || fail "GitHub's deploy run ended '${st#completed }' — the VPS keeps what it ran unless the deploy job ran (see the run)"
    fi
    # Never trust an exit code alone: check the VPS runs this commit's images.
    ssh -o ConnectTimeout=20 "$VPS" bash -s -- "$TAG" <<'REMOTE' || fail "the VPS is NOT running $SHORT — look at the output above"
set -e
for img in ghcr.io/lbuntha/koda-app ghcr.io/lbuntha/koda-api; do
  [ "$(docker image inspect -f '{{.Id}}' "$img:local")" = "$(docker image inspect -f '{{.Id}}' "$img:$1")" ]
done
curl -s -m 5 http://127.0.0.1:3101/v1/health | grep -q '"ok"'
REMOTE
    echo "VPS runs $SHORT and is healthy"
  fi
fi

say "done: GitHub (${BRANCHES[*]}) = $SHORT$([ "$MODE" = vps ] && echo " = VPS")"
DIRTY=$(g status --porcelain | grep -vc '^??' || true)
[ "$DIRTY" = 0 ] || echo "note: $DIRTY uncommitted file(s) in the working folder were not shipped"
