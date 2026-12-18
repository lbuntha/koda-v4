---
name: koda-push
description: Use when the owner says "push to github", "push to vps", "deploy", "ship it", or asks whether main, buntha, kakada and the VPS are up to date in koda-v4.
---

# Koda push

GitHub `main`, `buntha`, `kakada` and the VPS stay on **one tested commit**.
`deploy/ship.sh` does the whole job; run it, don't do the steps by hand.

| Owner says | Run |
|---|---|
| "push to github" | `deploy/ship.sh github` |
| "push to vps" / "deploy" | `deploy/ship.sh vps` (does the GitHub push too) |
| "are they up to date?" | `deploy/ship.sh status` |

The script merges friends' work (origin/kakada, origin/buntha) into local main
in a clean worktree, tests that exact commit on this Mac (app lint + vitest +
build, API ruff + pytest in the dev api image), pushes it to all three
branches at once, and for `vps` deploys it with `deploy/vps/push-from-mac.sh`
and confirms the VPS really runs it. A passed commit is remembered, so `vps`
right after `github` skips the tests.

## Before running

1. **Commit first.** Only committed work ships. If the owner's finished work is
   uncommitted, commit it (named files only — whole phases live unstaged in
   this folder; never `git add -A`, never `git checkout` a tracked file).
2. The dev stack must be up (`docker compose up -d`): the API tests use its
   image and Mongo.
3. It takes ~20 min (the API suite). Run it with `run_in_background: true`
   and wait for the notification; don't poll.

## When it stops

| Message | Do |
|---|---|
| `conflicts with local main` | Resolve the merge in a scratch worktree with the owner; nothing was pushed. |
| `tests failed` | Read `.git/ship/<sha>/app.log` / `api.log`, fix, commit, run again. Never `--skip-tests` unless the owner says so. |
| `VPS runs work that … does not contain` / `never seen` | Another session deployed newer work. Stop and tell the owner; don't force it. |
| `push refused` | Someone pushed meanwhile; just run again. |
| `local main not moved` | Shipped fine; an uncommitted edit blocked the fast-forward. Tell the owner the `git merge --ff-only` line it printed. |
| `the VPS is NOT running` | Deploy failed even if the script looked fine. Roll back on the VPS (`docker tag …:prev …:local`, `docker compose up -d api app` in `/opt/koda/deploy/vps`) only if the site is down, and tell the owner. |

## Never

- Start the GitHub "Run workflow" deploy, or push without the owner asking.
- Force-push, or push only one of the three branches.

## Report

One short line per target, e.g. "GitHub main/buntha/kakada = 1a2b3c4d; VPS = 1a2b3c4d, healthy",
plus any uncommitted-files note the script printed.
