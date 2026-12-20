---
name: koda-push
description: Use when the owner says "push to github", "push to vps", "deploy", "ship it", or asks whether main, buntha, kakada, pitou and the VPS are up to date in koda-v4.
---

# Koda push

GitHub `main`, `buntha`, `kakada`, `pitou` and the VPS stay on **one tested commit**.
Friends push to `kakada` and `pitou`; GitHub tests every push to those
branches (tests only, no deploy), so a break shows up for whoever pushed it.
`deploy/ship.sh` does the whole job; run it, don't do the steps by hand.

| Owner says | Run |
|---|---|
| "push to github" | `deploy/ship.sh github` |
| "push to vps" / "deploy" | `deploy/ship.sh vps` (does the GitHub push too) |
| "are they up to date?" | `deploy/ship.sh status` |

The script merges friends' work (origin/kakada, origin/pitou, origin/buntha) into local main
in a clean worktree, runs quick checks on that exact commit (app type-check +
vitest files beside the changed code; API ruff, start check + pytest files for
changed modules, in the dev api image), pushes it to all four branches at
once, and for `vps` starts GitHub's deploy run (full tests → images built on
GitHub → the VPS pulls them via `deploy/vps/activate.sh`), waits for it
and confirms the VPS really runs it. A passed commit is remembered, so `vps`
right after `github` skips the tests.

## Before running

1. **Commit first.** Only committed work ships. If the owner's finished work is
   uncommitted, commit it (named files only — whole phases live unstaged in
   this folder; never `git add -A`, never `git checkout` a tracked file).
2. The dev stack must be up (`docker compose up -d`): the API tests use its
   image and Mongo.
3. It takes ~2–10 min (`vps`: plus ~10–15 min of GitHub's run; the Mac only
   waits, so it must stay awake until "done"). Run it with `run_in_background: true` and wait for the
   notification; don't poll. Never run the full vitest/pytest suites on this
   Mac instead — 8 GB is not enough, they time out. The full suite runs on
   GitHub after the push (8 parallel jobs, ~7 min); after pushing, mention the
   run and check it later with `gh run list --limit 1`.

## When it stops

| Message | Do |
|---|---|
| `conflicts with local main` | Resolve the merge in a scratch worktree with the owner; nothing was pushed. |
| `tests failed` / `checks failed` | Read `.git/ship/<sha>/app.log` / `api.log`, fix, commit, run again. Never `--skip-tests` unless the owner says so. |
| `VPS runs work that … does not contain` / `never seen` | Another session deployed newer work. Stop and tell the owner; don't force it. |
| `push refused` | Someone pushed meanwhile; just run again. |
| `local main not moved` | Shipped fine; an uncommitted edit blocked the fast-forward. Tell the owner the `git merge --ff-only` line it printed. |
| `GitHub's deploy run ended …` | Open the run link it printed; a failed test or build left the VPS unchanged. Fix and run again. |
| `the VPS is NOT running` | Deploy failed even if the script looked fine. Roll back on the VPS (`docker tag …:prev …:local`, `docker compose up -d api app` in `/opt/koda/deploy/vps`) only if the site is down, and tell the owner. |

## Never

- Push or deploy without the owner asking; start GitHub's "Run workflow"
  deploy any way but through `deploy/ship.sh vps`.
- `--build-on-mac` (build on this Mac) unless GitHub is down and the owner
  agrees: it is slow on 8 GB and stops if the internet drops.
- Force-push, or push only some of the four branches.

## Report

One short line per target, e.g. "GitHub main/buntha/kakada/pitou = 1a2b3c4d; VPS = 1a2b3c4d, healthy",
plus any uncommitted-files note the script printed.
