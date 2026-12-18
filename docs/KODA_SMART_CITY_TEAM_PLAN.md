# Koda Smart City · Two-developer plan

**Developer A is the repository owner. Developer B is the owner’s brother.** A handles learning and integration. B handles destinations and the learner experience. Each reviews the other’s pull requests. These are planning assignments only. No SC1 code, branches or GitHub issues have been created.

Read the [learning goals and pilot](KODA_SMART_CITY_LEARNING_PLAN.md) before starting. The [Classic handoff](KODA_CITY_ONLINE_FRIENDS_BUILD_PLAN.md) tracks phone checks and deployment separately. C4 and M3.2 remain paused.

## GitHub handoff

**A · First push.** Push the latest committed `main` including these three plans. Share the repository link and the output of `git rev-parse HEAD` with B. Confirm B can read the repository and open a pull request. This push shares the plans. The SC1-00 interface work comes next.

**B · First checkout.** Use Node.js 22 to match CI. For a fresh checkout, replace `REPOSITORY_URL` with A’s GitHub clone URL.

```sh
git clone REPOSITORY_URL koda-v4
cd koda-v4
git rev-parse HEAD
npm ci
npm test -- src/lib/todayPlan.test.ts src/world/city
```

For an existing checkout, check `git status` first. Preserve outstanding work before switching branches. Run `git switch main` and `git pull --ff-only origin main` instead of cloning. Compare the commit with A’s handoff. If main has advanced, confirm the agreed commit is included with `git merge-base --is-ancestor AGREED_SHA HEAD` (exit code 0). Use the [project README](../README.md) for local app setup. Keep local secrets out of Git.

**B · While A prepares SC1-00.** Run the baseline above, read [Today’s Plan](../src/lib/todayPlan.ts) and [city activities](../src/world/city/activities.ts), then review the shared examples below. Flag any missing cases on A’s pull request. Wait for SC1-00 to merge before implementing SC1-02.

## Parallel work

| Round | Developer A · Learning and integration | Developer B · City and experience |
| --- | --- | --- |
| Kickoff | SC1-00 shared types and example shapes | Check baseline and review SC1-00 |
| 1 | SC1-01 read the active learner’s plan | SC1-02 map the selected step to a destination |
| 2 | SC1-04 synthetic fixtures and launcher tests | SC1-03 activity card and English/Khmer text |
| 3 | SC1-05 wire Home, City Hall and the launcher | Review wiring, then SC1-06 verify the merged journey |
| SC2 after SC1 acceptance | SC2-03 recheck selection, then SC2-04 integrate | SC2-01 routing, then SC2-02 travel choices |
| SC3 after SC2 acceptance | SC3-03 progress on return, then SC3-04 integrate | SC3-01 queues, then SC3-02 arrival UI and joint phone checks |

**Start each ticket from updated main.** After SC1-00 merges, both developers run the first two commands. B’s first branch is shown below. A substitutes `sc1/01-plan`. Use a new branch for each subsequent ticket.

```sh
git switch main
git pull --ff-only origin main
git switch -c sc1/02-destinations
```

After implementing and testing, commit only the ticket’s files. Run `git push -u origin HEAD` and open a pull request into `main` with the ticket ID and handoff template below. The other developer reviews it. A coordinates merges and updates the phase checkpoint. If a dependency is missing, list it on the pull request and avoid duplicating its code.

## File ownership

New module names below are proposed paths under `src/world/city/learning/`. Existing platform code remains the source of learning progress.

| Owner | Files and responsibilities |
| --- | --- |
| A | `types.ts`, `plan.ts`, `fixtures.ts`, adapter and launcher tests. A alone wires `src/App.tsx`, `src/world/home/KodaHomePage.tsx`, `src/world/city/KodaCityPage.tsx` and `src/world/panels/PlanPanel.tsx`. A maintains the roadmap and plans. |
| B | `destinations.ts`, `ActivityCard.tsx`, their tests and `journey.test.tsx`. B owns the new English and Khmer keys in `src/lib/i18n/locales/`. From SC2, B owns `trip.ts`, city streets, surface, scene and door queues. |

If B needs a new prop, callback or shared type, agree on its shape in the pull request first. A updates the interface and shared wiring. B can develop the card with local examples matching SC1-00 while A builds the test harness. Neither developer needs to edit the other’s files for the parallel tickets.

**B’s first implementation prompt**

> Read docs/KODA_SMART_CITY_TEAM_PLAN.md and docs/KODA_SMART_CITY_LEARNING_PLAN.md. I am Developer B. Confirm SC1-00 is merged and inspect its types. Work only on SC1-02 in destinations.ts and its tests. Map all eight plan kinds, handle unavailable content and keep a direct start option. Do not edit shared wiring, write learning progress or deploy. Report tests and any interface questions for A.

## SC1 agreements

The following are proposed interfaces for SC1-00. Reuse [PlanStep and stepKey](../src/lib/todayPlan.ts), [CityPlaceId](../src/world/city/activities.ts) and the existing [startWorldStep launcher](../src/App.tsx). The names below describe responsibilities and can be refined together before implementation.

| Producer → consumer | Input and result | Required behavior |
| --- | --- | --- |
| Learning → integration | Active learner, local day and live plan → no plan, next unfinished step, or all done | Treat learner, day, plan creation time and step key as the local selection identity. Return the original step and estimated minutes. Use the live plan’s replacements and synced completion state. |
| Destinations → integration | Step and available places → eligible place IDs or direct-only | An eligible lesson reference maps to School and a selected book to Library in SC1. Other valid kinds keep the existing direct launcher. Never substitute a different exercise silently. |
| Integration → experience | Display title, reason, minutes, eligible places and availability → start, later or choose another | The card accepts fixtures while the real adapter is in progress. Add Walk in SC2. Use a neutral unavailable state if content cannot be resolved. |
| Integration → platform | Selected identity and current plan → launch the current matching step once or refresh | Recheck the active learner, day, availability and completion at launch. Reuse `onPlanStep`. Its return value does not establish completion. |
| Platform → learning | Existing learning events and synced plan → updated progress | Use `stepDoneAnywhere` or the live provider’s equivalent result. A preview, visit, invitation, elapsed timer or cancelled trip grants nothing. |
| Integration → scene from SC2 | Local trip ID and destination → arrived, superseded or blocked | Keep learner and task details outside the scene and presence payload. Discard late results. Blocked travel keeps direct start available. |

**Shared examples for the first review**

| Fixture | Expected result |
| --- | --- |
| Due review with a valid lesson reference, followed by a book | School offers the exact review. After verified completion, Home and City Hall show the same remaining book. |
| Selected book already finished on the other device | Refresh before launch. No duplicate credit, reward or repeated completion celebration. |
| Unavailable book or missing lesson | Use the platform’s replacement when available and show the new choice. Otherwise offer the plan without opening unrelated content. |
| Valid puzzle, tracing or coloring step | Direct launch works without requiring a building. Test all eight plan kinds, including fix, new and continue. |
| Later, preview, repeated tap, offline replay or interrupted lesson | No false completion. Repeated taps launch at most once. Replayed events do not create an extra award. |
| Learner switch, local midnight or plan replacement | Discard the old selection. No previous learner details remain on screen. |
| Empty or completed plan, or return after a break | Show the appropriate state. Respect the existing welcome-back behavior and allow rest or exploration. |

## Ticket board

Use GitHub pull requests to track the IDs below. All tickets are pending. SC1-00 is first. Use **In progress → Review → Verified** and record blockers in the pull request. A updates the plans at phase close. Each ticket depends on the merged work listed in its row.

| ID | Owner | Depends on | Deliverable and acceptance |
| --- | --- | --- | --- |
| SC1-00 | A | Start when requested | Agree the interfaces and shared synthetic examples with B. Merge types and fixture shape. No new storage or network protocol. |
| SC1-01 | A | SC1-00 | Read the existing daily plan and compute the next eligible step. Cover no plan, completed, welcome-back, learner change and remote completion. |
| SC1-02 | B | SC1-00 | Resolve all eight step kinds to School, Library or direct start. Reject unavailable content and closed destinations. Test without WebGL. |
| SC1-03 | B | SC1-02 | Build a standalone card using fixtures. Show task, reason, estimated study time, direct start, later and change choice. Check both languages, keyboard and small screens. |
| SC1-04 | A | SC1-01 | Build synthetic scenarios and a test harness with a fake launcher. Supply expected results for direct and City starts. Capture baseline checks for existing Home and City Hall. |
| SC1-05 | A | SC1-01, SC1-02, SC1-03, SC1-04 | Connect the modules to the live provider and shared launcher. Verify exact lesson and book launches. Preserve ordinary browsing, direct study and non-WebGL behavior. |
| SC1-06 | B | SC1-05 | Compare direct and City starts on the integrated build. Record progress parity, learner isolation, replay behavior, study-start delay and outstanding device checks. |
| SC2-01 | B | SC1 accepted | Add route selection and cancellation using Classic streets. Demonstrate rerouting and a blocked bridge without losing the task. |
| SC2-02 | B | SC2-01 | Add walk, start here and change venue choices using the agreed trip states. Separate travel time from study time. |
| SC2-03 | A | SC1 accepted | Revalidate the selection after travel, reconnect, backgrounding and learner changes. Test stale results independently of the scene. |
| SC2-04 | A | SC2-01, SC2-02, SC2-03 | Integrate and verify with B. A redirect preserves the task and a blocked path leaves a usable direct start. |
| SC3-01 | B | SC2 accepted | Reserve and release waiting spots. Prove two walkers leave the entrance clear through redirects and departures. |
| SC3-02 | B | SC3-01 | Present Start, Later, alternate venue and return choices. Test crowded doors, reduced motion and both languages. |
| SC3-03 | A | SC2 accepted | Refresh verified progress on return. Preserve unfinished work, suppress duplicate celebrations and offer a break when done. |
| SC3-04 | A | SC3-01, SC3-02, SC3-03 | Run the [full pilot checklist](KODA_SMART_CITY_LEARNING_PLAN.md#first-playable-milestone--sc1sc3) with B. Record remaining failures and device evidence before closing the pilot. |

## Review and handoff

- The module owner runs focused tests and supplies evidence. The other developer reviews the behavior at the boundary they consume. Include before/after views for interface changes. Use synthetic learner data in shared evidence.
- Run `npm test -- src/lib/todayPlan.test.ts src/lib/todayPlanSync.test.ts src/lib/learning/learnerIsolation.test.ts src/components/learn/missionPlanCard.test.tsx src/world/city` for the current pilot baseline. Add tests for new paths as they land. Use `npm run lint`, `npm test` and `npm run build` on the integrated result, matching the [web workflow](../.github/workflows/deploy.yml).
- Check that a learner can stop, resume, practice privately and earn credit exactly once. Compare direct study with the city journey. Track regular practice and later review success separately from time spent exploring.
- Keep local, CI, VPS and phone results distinct. A passing pull request does not deploy the app. Deploy only with authorization. If the new journey fails, keep the existing plan launcher accessible and revert the affected integration. A map rollback alone does not disable learning changes.
- At phase close, record the tested commit, merged tickets, open defects, phone evidence, owner of the next action and next eligible ticket in the [learning plan](KODA_SMART_CITY_LEARNING_PLAN.md#resume). Keep unverified checks open.

**Copy into a ticket or pull request**

```text
Ticket / owner / reviewer
Status / base commit / branch / pull request
Dependencies / blockers / next action
Files owned / shared changes agreed with
Learner outcome / acceptance examples
Tests run / results / evidence / checks still open
Privacy and duplicate-credit checks / rollback
```

## After the pilot

| Phase | Lead (other developer reviews) | Dependency to resolve before implementation |
| --- | --- | --- |
| SC4 objects | B | Reuse the SC3 interaction and completion rules |
| SC5 camera and UI | B | Validate the SC3 arrival states across devices |
| SC6 resident schedules | B | Preserve SC3 doorway and pedestrian clearance |
| SC7 study together | A | Explicit M3.2 resumption and approved buddy safeguards |
| SC8 transport | B | Reuse SC2 routing and SC3 waiting behavior |
| SC9 growth feedback | A | Use verified SC1 progress and later review evidence |
| SC10 events | B | Preserve access to SC1 work and SC4 activities |
| SC11 scale | A | Compare with baselines captured from SC1 onward |
| SC12 authoring | A | Stable activity and map contracts, validation and coordination with C10 |

**Current handoff** — A will push the baseline. B can then check out the repository and run the baseline tests. Once implementation is requested, A starts SC1-00 and B reviews it. No release is scheduled.
