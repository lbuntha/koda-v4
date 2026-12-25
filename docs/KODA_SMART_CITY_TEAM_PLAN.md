# Koda Smart City · Two-developer plan

**A (repository owner) owns the learning track: SC1, SC3, SC4, SC9, SC10, SC12a, and SC7 once M3.2 resumes. B (Kakada) owns the street track: SC2, SC5, SC6 and SC8. Both build SC11 and SC12b.** Work in parallel from the SC1-00 contracts on main. Each developer reviews the other’s pull requests. Only the joint SC2-05 integration needs the accepted SC1 journey.

Read the [learning goals and pilot](KODA_SMART_CITY_LEARNING_PLAN.md) before starting. The [Classic handoff](KODA_CITY_ONLINE_FRIENDS_BUILD_PLAN.md) tracks phone checks and deployment separately. C4 and M3.2 remain paused.

## GitHub handoff

**SC1-00 baseline** — Use the latest `main` containing the commit titled `feat(city): define SC1-00 learning contracts and handoff examples`. Read [types.ts](../src/world/city/learning/types.ts) and [fixtures.ts](../src/world/city/learning/fixtures.ts) before implementing either ticket. The examples are synthetic. This commit introduces no learner-facing behavior.

**B · First checkout.** Use Node.js 22 to match CI. With repository access, run the following for a fresh checkout.

```sh
git clone https://github.com/lbuntha/koda-v4.git
cd koda-v4
git log -1 --oneline -- src/world/city/learning/types.ts
npm ci
npm test -- src/world/city
```

For an existing checkout, check `git status` first. Preserve outstanding work before switching branches. Run `git switch main` and `git pull --ff-only origin main` instead of cloning. Compare the commit with A’s handoff. If main has advanced, confirm the agreed commit is included with `git merge-base --is-ancestor AGREED_SHA HEAD` (exit code 0). Use the [project README](../README.md) for local app setup. Keep local secrets out of Git.

## Parallel work

| Stage | A · SC1 | B · SC2 |
| --- | --- | --- |
| Current (2026-12-23) | SC13 and SC15 are live; the owner's phone checks are open. SC14 learning music is built (2026-12-25); the owner uploads songs and checks it on a phone. | SC5, SC6 and SC8-00..04 are done. A finishes SC11. SC8-05 street sounds are built. Kakada does K2 to K4 of the [Endless city](KODA_SMART_CITY_LEARNING_PLAN.md#endless-city--sc16sc18--buntha-and-kakada) lists. |
| Independent work | SC1-05 wiring and SC1-06 acceptance without travel | SC2-01 routing, SC2-02 controls, SC2-03 trip lifecycle, SC2-04 navigation tests |
| SC2-05 joint integration | Bind the selected activity and revalidate it before launch | Connect travel controls and trip results, then verify with A |
| After SC2 acceptance | SC3 arrival, queues and progress | Review navigation compatibility and assist with device checks |

**B · Start now.** Confirm main has `TripRequest` and `TripResult` in `src/world/city/learning/types.ts`. No SC1 feature branch is required. Start from a clean, updated checkout.

```sh
git switch main
git pull --ff-only origin main
git switch -c sc2/00-trip-contracts
```

**A · Local review order.** Compare `sc1/01-plan` with main, `sc1/04-scenarios` with `sc1/01-plan`, `sc1/02-destinations` with `sc1/04-scenarios`, `sc1/03-activity-card` with `sc1/02-destinations`, then `sc1/05-integration` with `sc1/03-activity-card`. The resolver uses only SC1-00 contracts. Its branch includes the earlier local checkpoints to preserve the plan history. Merge in that order. Start subsequent tickets on updated main.

After implementing and testing, commit only the ticket’s files. Run `git push -u origin HEAD` and open a pull request into `main` with the ticket ID and handoff template below. The other developer reviews it. A coordinates merges and updates the phase checkpoint. If a dependency is missing, list it on the pull request and avoid duplicating its code.

## File ownership

Module names below are paths under `src/world/city/learning/`. Existing platform code remains the source of learning progress.

| Owner | Files and responsibilities |
| --- | --- |
| A | SC1 types, fixtures, recommendations, destinations, ActivityCard, English/Khmer activity text, launcher and journey tests. A owns shared wiring in `src/App.tsx`, `src/world/home/KodaHomePage.tsx`, `src/world/city/KodaCityPage.tsx` and `src/world/panels/PlanPanel.tsx`, plus SC3 arrival UI, queues and progress. |
| B | SC2 `trip.ts`, synthetic trips, navigation tests, standalone travel controls, streets, surface and scene. Keep travel strings separate from SC1 activity keys. Coordinate shared locale edits and scene hooks with A. |

A determines eligible learning destinations. B routes to a supplied CityPlaceId. Agree shared type changes before editing. B can test travel controls with callbacks while A develops the card. At SC2-05, A connects shared pages and B connects the scene. No learning records enter the scene.

**B’s first implementation prompt**

> I am Developer B. Start SC2-00 from updated main using the existing TripRequest and TripResult in src/world/city/learning/types.ts. Create synthetic School and Library trips and tests for arrived, superseded and blocked responses. Use local IDs and mock callbacks only. Keep SC1 wiring, learner data, rewards and deployment untouched. Report tests and interface gaps before SC2-01.

## SC1 agreements

The shared contracts are defined in [types.ts](../src/world/city/learning/types.ts). Reuse [PlanStep and stepKey](../src/lib/todayPlan.ts), [CityPlaceId](../src/world/city/activities.ts) and the existing [startWorldStep launcher](../src/App.tsx). Agree changes with the other developer before modifying these types.

| Producer → consumer | Input and result | Required behavior |
| --- | --- | --- |
| Learning → integration | Active learner, local day and live plan → no plan, next unfinished step, or all done | Treat learner, day, plan creation time and step key as the local selection identity. Return the original step and estimated minutes. Use the live plan’s replacements and synced completion state. |
| Destinations → integration | Step and available places → eligible place IDs or direct-only | An eligible lesson reference maps to School and a selected book to Library in SC1. Other valid kinds keep the existing direct launcher. Never substitute a different exercise silently. |
| Integration → experience | Display title, reason, minutes, eligible places and availability → start, later or choose another | The card accepts fixtures while the real adapter is in progress. Add Walk in SC2. Use a neutral unavailable state if content cannot be resolved. |
| Integration → platform | Selected identity and current plan → launch the current matching step once or refresh | Recheck the active learner, day, availability and completion at launch. Reuse `onPlanStep`. Its return value does not establish completion. |
| Platform → learning | Existing learning events and synced plan → updated progress | Use `stepDoneAnywhere` or the live provider’s equivalent result. A preview, visit, invitation, elapsed timer or cancelled trip grants nothing. |
| Integration → scene from SC2 | Local trip ID and destination → arrived, superseded or blocked | Keep learner and task details outside the scene and presence payload. Discard late results. Blocked travel keeps direct start available. |

**Resolver rules** — Reject a malformed step with `invalid-step` before checking availability. Lesson steps need a nonempty `skillId/lessonId` reference, reading needs a book ID, tracing and coloring need a collection ID, and puzzles need no reference. Reject conflicting identifiers and blank or padded IDs so the launcher cannot open unrelated content. For a well-formed step with unavailable content, return `content-unavailable`. Never start unavailable work. For available content, map lesson steps to School and books to Library when eligible. Otherwise return `direct`. A mapped result still allows direct start. SC1-03 must hide or disable Start for an unavailable result.

**Selection safety** — Keep the active learner, local day, plan creation time and step key private. When revalidating a selection, compare the content identifiers too. A replacement tracing collection may share the original step key. The trip ID is local to the scene. Never send the selected task in presence updates.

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

Use **In progress → Review → Verified** in GitHub pull requests. Record blockers and review evidence. Dependencies refer to merged work unless the row explicitly requires milestone acceptance. SC2-00 through SC2-04 can proceed independently of SC1 feature tickets.

| ID | Owner | Depends on | Deliverable and acceptance |
| --- | --- | --- | --- |
| SC1-00 | A | Implemented | Shared interfaces and 12 destination examples across all eight kinds. B can start SC2-00. No new storage or network protocol. |
| SC1-01 | A | SC1-00 | Ready for review. Read the existing daily plan and compute the next eligible step. Cover no plan, completed, welcome-back, learner change and remote completion. |
| SC1-02 | A | SC1-00 | Ready for local review. Resolve all eight step kinds to School, Library or direct start. Reject unavailable content and keep direct start when venues close. Test without WebGL. |
| SC1-03 | A | SC1-02 | Ready for local review. Build a standalone card using fixtures. Show task, reason, estimated study time, direct start, later and change choice. Check both languages, keyboard and small screens. |
| SC1-04 | A | SC1-01 | Ready for local review. Build synthetic scenarios and a test harness with a fake launcher. Supply expected results for direct and City starts. Capture baseline checks for existing Home and City Hall. |
| SC1-05 | A | SC1-01, SC1-02, SC1-03, SC1-04 | Ready for local review. Connect the modules to the live provider and shared launcher. Verify exact lesson and book launches. Preserve ordinary browsing, direct study and non-WebGL behavior. |
| SC1-06 | A | SC1-05 | Compare direct and City starts on the integrated build. Record progress parity, learner isolation, replay behavior, study-start delay and outstanding device checks. |
| SC2-00 | B | SC1-00 | Reuse TripRequest and TripResult. Build synthetic School and Library trips and a fake scene callback for all three outcomes. |
| SC2-01 | B | SC2-00 | Select Classic street routes, reroute and demonstrate a blocked bridge without crossing water. |
| SC2-02 | B | SC2-01 | Build standalone Walk, Start here and Change venue controls. Separate travel time from study time. |
| SC2-03 | B | SC2-02 | Cancel and supersede trips. Ignore stale results after redirects, reconnects or backgrounding. |
| SC2-04 | B | SC2-03 | Test routing and controls with mocks, including blocked travel, cancellation, late arrival and direct fallback without WebGL. |
| SC2-05 | B with A | SC2-04, SC1 accepted | Integrate both tracks. B verifies redirects preserve the task and blocked paths allow direct start. A rechecks learner, day, plan, content and completion after travel, reconnect, backgrounding or learner changes. Test stale selections independently of the scene. |
| SC3-01 | A | SC2 accepted | Ready for review. Reserve and release waiting spots. Prove two walkers leave the entrance clear through redirects and departures. |
| SC3-02 | A | SC3-01 | Ready for review. Present Start, Later, alternate venue and return choices. Test crowded doors, reduced motion and both languages. |
| SC3-03 | A | SC2 accepted | Ready for review. Refresh verified progress on return. Preserve unfinished work, suppress duplicate celebrations and offer a break when done. |
| SC3-04 | A | SC3-01, SC3-02, SC3-03 | Done 2026-12-21: passed on real phones; the friend-avatar bug it found is fixed (fd6cc354). Run the [full pilot checklist](KODA_SMART_CITY_LEARNING_PLAN.md#first-playable-milestone--sc1sc3) with B. Record remaining failures and device evidence before closing the pilot. |
| SC4-00 | A | SC3-03 | Done on `sc4/01-bench`. Objects as kit data (`kit/world3d/objects`): kind, place, action and credit. No object can give coins, XP, minutes or a plan step. |
| SC4-01 | A | SC4-00 | Done on `sc4/01-bench`. Tap a bench: Koda walks over and sits; "Koda is having a rest." with Get up. Counts for nothing. |
| SC4-02 | A | SC4-00 | Done on `sc4/01-bench`. Signs: a short word or fact card in English and Khmer; a private "discovered" mark only. Owner reviews the text and records voices. |
| SC4-03 | A | SC4-00 | Done on `sc4/01-bench`. Gardens: a one-minute practice such as counting flowers. No XP or coins for now; small XP can be added later. |
| SC4-04 | A | SC4-00 | Done on `sc4/01-bench`. Playground: Koda plays (spin, dance, cheer). Counts for nothing. |
| SC4-05 | A | SC4-01..04 | Done; the owner's phone check passed 2026-12-21 at `8e23bd75`. SC4 closed. Both languages, phone width, reduced motion, no 3D, friends nearby; nothing private in presence. |
| SC4-06 | A | SC4-02 | Done on `sc4/01-bench`: 20 fact pictures as shared art on boards and cards; bubbles follow Koda; flicker fixed; crowd patience. |
| SC5-00 | Kakada | SC4 on main | Done by Kakada (`3ff796ff`, 2026-12-21). Screen check, no code. List every trip and arrival screen and fill the SC5 checklist below with pass/fail and a screenshot for each. |
| SC5-01 | Kakada | SC5-00 | Done by Kakada (`1df8c328`, 2026-12-21). Fix text and layout: Khmer never clipped, nothing under the title, Back, zoom or places buttons or the phone's notch, long cards scroll. Shared glass parts only. |
| SC5-02 | Kakada | SC5-01 | Done by Kakada (`4f017e97`, 2026-12-21). Trip status while walking: a small glass chip with the task, study minutes and how far is left, plus Start here. Travel time stays apart from study time. |
| SC5-03 | Kakada | SC5-01 | Done by Kakada (`3a12b62d`, 2026-12-21). Camera: a short look along the route at the start, follow while walking, and arrival framing that shows Koda and the door, never hidden by a building. With reduced motion the camera cuts and never flies. |
| SC5-04 | Kakada | SC5-02, SC5-03 | Done by Kakada (`e1d5d071`, 2026-12-21). Turning the phone mid-trip keeps the task and moves the bubbles to the right place. Every button has a label for screen readers. |
| SC5-05 | Kakada with A | SC5-04 | Done (2026-12-22): the owner passed the real-phone check. Tests done by Kakada (`0a6f6957`, 2026-12-21; screenshots in `docs/sc5/`) and reviewed by A. **Still open:** the real-phone check with A. Page tests for each state in both languages, then a real-phone check with A, upright and sideways. Closes SC5. |
| SC9-00 | A | SC4 on main | Done on main (`4e910cad`) (2026-12-21): [growthFor](../src/world/city/learning/growth.ts), plus a synced `remembered` list in the review store and the server merge. One growth fold, a pure function in `src/world/city/learning/`. From the active learner's [journal](../src/lib/learning/journal.ts), [review store](../src/lib/learning/review.ts) and [mastery](../src/lib/learning/mastery.ts) it returns three things: what was practised, what got easier and what's next. It keeps practice, a fixed mistake and a later review remembered separate from an immediate retry. Tests cover no data, a synced device and learner isolation. |
| SC9-01 | A | SC9-00 | Done on main (`4e910cad`) (2026-12-21): [whyFor](../src/world/city/learning/why.ts) picks the evidence. The line shows on the Home and door card and, through a new optional `reason` prop on TravelControls and CityTravelControls, under the title at City Hall. Khmer says អ្នក. The suggestion says why, in one sentence in English and Khmer, from real evidence: due review, fixing yesterday's mistake, continuing a book or a new lesson. It shows on the ActivityCard reason line at Home, City Hall and the doors. There is no reason without evidence. |
| SC9-02 | A | SC9-00 | Done on main (`4e910cad`) (2026-12-21): [CityRecap](../src/world/city/learning/CityRecap.tsx) on the new shared kit parts [GlassRecap, GlassRecapSection and GlassRecapLine](../src/skills/kit/world3d/ui/GlassRecap.tsx). It shows the first time back at a door after a finished step. "Next" follows the whole plan, and Go home is the main choice once the day is done. Checked in the running app with a real lesson. A reflection card on return, after a City study visit at Home or City Hall: the three answers on a shared glass card, optional, dismissed in one tap and shown once per visit. No ranking, no streak, no penalty for missed days. |
| SC9-03 | A | SC9-00 | Done on main (`4e910cad`) (2026-12-21): [WeekGrowth](../src/components/journal/WeekGrowth.tsx) shows on the parent's journal only, using the shared UIStatTile. Tests pass. The owner still has to look at it in the app (it is behind the family PIN). A private parent summary. The parent's journal week shows days practised, mistakes fixed and reviews remembered, folded from the same rows `GET /sync/journal` returns. If review data doesn't reach the parent's phone, write down the gap before adding any new collection. |
| SC9-04 | A with Kakada | SC9-01..03 | Tests done on main (`4e910cad`) (2026-12-21): [sc9Chain.test.tsx](../src/world/city/learning/sc9Chain.test.tsx) follows one passed review to the child's card and the parent's week, in English and Khmer, plus a same-day replay and a failed review. Real-phone check passed (owner, 2026-12-21). **SC9 closed.** Page tests in both languages, then a real-phone check with Kakada reviewing. Closes SC9. |
| SC10-00 | A | SC9 | Done (2026-12-21): [clock.ts](../src/skills/kit/world3d/time/clock.ts) and [events.ts](../src/skills/kit/world3d/time/events.ts), shared kit tools exported from the world3d kit, with 11 tests. Lunar dates for Pchum Ben, the Water Festival and Visak Bochea are left empty for the owner to type in; Khmer New Year 2027 is set to 14 April, and the owner should confirm it. Clock and festival rules, with no UI. They are rule-based and local, with no internet and no API. Day phase comes from the phone's clock (morning, day, evening, night), with the phase hours in one rules table. A **holiday table by country** (owner, 2026-12-21). Each row holds an id, a country (KH, GB, US or all), the English and Khmer names, a date (fixed, a rule such as Easter or the 4th Thursday of November, or set each year for lunar days), days, a look and an optional activity, a **repeat** setting (every year, or once with an exact start and end), plus an on/off switch. A child sees their sign-up country's days plus the "all" rows. Tests at the edge of each phase and festival. |
| SC10-01 | A | SC10-00 | Done (2026-12-21): the shared kit tool [createSkyLight](../src/skills/kit/world3d/time/skyLight.ts) blends the sky, fog, light, lamps and stars by phase, switching at once under reduced motion. The new kit part [GlassNotice](../src/skills/kit/world3d/ui/GlassNotice.tsx) shows the night "rest soon" line. The City only plugs them in. Evening was checked in the running app. Sky and light in the City: lamps light up in the evening, stars at night. Reduced motion stays calm. It never blocks a walk or a door. Koda says "Time to rest soon" at night, with no extra prompts. **Weather is skipped** (owner, 2026-12-21), so there is no rain and no season look. |
| SC10-02 | A | SC10-00 | Done (2026-12-21): the kit tool [openNow/opensAt](../src/skills/kit/world3d/time/hours.ts). The Shop, Fun Park and Sports are open 7:00–19:30. The door bubble says "Shop is closed now · It opens at 7:00" in English and Khmer, with no way in. A test keeps learning places free of hours. Opening hours: fun places (Shop, Fun Park, Sports) can close at night with a clear "Opens at …". Learning doors never close, and Start here always works, so the plan is never blocked. |
| SC10-03 | A | SC10-00 | Done (2026-12-21): the kit tool [buildDecoration](../src/skills/kit/world3d/time/decorations.ts) hangs each look round the plaza. A holiday button at the top right appears for the child's own country and opens an optional bilingual GlassFactCard (no coins). Each row in the table has a fact. Holidays and events from the table: City decorations plus one optional bilingual activity per row (a fact card or a short task), chosen by the child's country. The SC4 credit rule holds: coins only from learning. |
| SC10-05 | A | SC10-00 | **Admin Events page** (owner, 2026-12-21). Done (2026-12-21): [CityEventsPage](../src/world/city/admin/CityEventsPage.tsx), built with shared UI. The list is stored as the `world.events` system setting and checked on the server (app/models/world_events.py). Phones keep a copy offline and fall back to the shipped list. Each row repeats every year or happens once. Lunar days without a date get a "needs a date" reminder. Menu row "Events" (system:write). City Studio (SC12a) reuses this page later. |
| SC10-06 | A | SC10-01, SC10-02 | **City time settings** (owner, 2026-12-21). Done (2026-12-21): Admin → Koda World has six half-hour choices (morning, day, evening and night start, plus fun places open and close), read by [useCityTime](../src/world/city/useCityTime.ts). Out-of-order times fall back to the defaults. |
| SC10-07 | A | SC10-01 | Done (2026-12-22): Koda's room (Home) follows the same clock and Admin → Koda World times. The window sky changes with the phase, the room dims in the evening and at night (sleep still makes it fully dark), and the night rest line shows. The kit hook [useDayPhase](../src/skills/kit/world3d/time/useDayPhase.ts) is shared. |
| SC10-08 | A + Kakada | SC6, SC10-02 | Done (2026-12-22): residents skip the fun places while they are closed (`openStop` in [residents.ts](../src/world/city/residents.ts), the page's `isOpen` uses the admin hours), so the street matches the opening hours. |
| SC12a-01 | A | SC10-05 | Done (2026-12-22): content languages. Text is one entry per language code, and the `content.languages` setting lists the languages and which are needed to publish (English and Khmer to start). Holiday names and facts follow it: the Events page writes one language tab at a time ([UILanguageTabs](../src/components/ui/UILanguageTabs.tsx)), and a child sees only their chosen language ([contentLanguages](../src/lib/contentLanguages.ts)). |
| SC12a-02 | A | SC12a-01 | Done (2026-12-22): the `city_cards` server ([city_cards.py](../server/app/routers/city_cards.py)). It holds facts, questions and Try-this cards per place. Drafts are saved with their problems; publishing checks every needed language, the choices, the answer and the ages. Creators write drafts and the owner publishes. A card children have seen is turned off, never deleted. The 20 sign facts are the starter cards (same ids, digits 0–9). |
| SC12a-03 | A | SC12a-02 | Done (2026-12-22): the [City Studio](../src/world/city/studio/CityStudioPage.tsx) menu page. It lists cards, edits the language list, and edits a card with the shared age, topic and picture pickers and a phone preview (kit [GlassPlaceCard](../src/skills/kit/world3d/ui/GlassPlaceCard.tsx)). |
| SC12a-04 | A | SC12a-03 | Done (2026-12-22): on the phone, an offline copy of the published cards ([cityCardsStore](../src/world/city/cityCardsStore.ts)) falls back to the shipped signs. Signs and one optional card at each door are picked by place, age and interests, unseen first. The card is in one language, with no coins or XP. |
| SC10-04 | A with Kakada | SC10-01..03, SC10-05 | Done (2026-12-22): page tests in English and Khmer for night, closed places, holidays and the Events page; the owner checked it on the VPS (9f73dc54) and it works. Page tests in both languages for each phase and festival, then a real-phone check with Kakada reviewing. Closes SC10. |
| SC6-00 | Kakada | SC5 merged | Done (Kakada, 2026-12-22, merged in 9f73dc54). Resident schedules as kit data next to [visitors](../src/world/city/visitors.ts): each resident has a look and a day loop of place visits with wait times, generated from a seed with no network. Residents never show a name or a friend badge, so they can't be mistaken for an online friend. |
| SC6-01 | Kakada | SC6-00 | Done (Kakada, 2026-12-22, merged in 9f73dc54). Residents walk their loop on existing streets and crossings, using the crowd steering and its patience rule. They never take a learner's SC3 waiting spot and always leave doorways clear. |
| SC6-02 | Kakada | SC6-01 | Done (Kakada, 2026-12-22, merged in 9f73dc54). Visit, wait and leave at places. A resident may sit on an SC4 bench and gets up when a learner taps it. Residents never open a door panel or trigger learner prompts. |
| SC6-03 | Kakada | SC6-01 | Done (Kakada, 2026-12-22, merged in 9f73dc54). Phone budget: a resident count per phone tier, residents far off-screen pause, reduced motion slows them, and the plain no-3D view shows none. Record frame time before and after. |
| SC6-04 | Kakada with A | SC6-02, SC6-03 | Done (Kakada, 2026-12-22, merged in 9f73dc54). Tests for spot reservations, bench hand-back and the friend look-alike rule, then a real-phone check with A in both languages. Closes SC6. |
| SC13-00 | A | SC12a phone check | Done (2026-12-22). Local rules and sync are in place. Each learner earns at most one stage per place per local day. Koda World sets school days, times and the half-day split. Parent hours further limit visits. |
| SC13-01 | A | SC13-00 | Done (2026-12-22). The owner accepted the Library tree for now. The 3D kit also draws the lotus garden, fruit cart and weather station. My City shows the next stage, a mint outline for completed work and the overnight reveal. |
| SC13-02 | A | SC13-00 | Done (2026-12-22). The local program includes five weekday visitors, Star Night and Market Day. Each opens a timed visit with a lesson of two to five questions. Only lesson completion can pay. |
| SC13-03 | A | SC13-02 | Done (2026-12-22). The evening card opens the Visitors book. The parent report and weekly email show the week ahead. |
| SC13-04 | A | SC13-01, SC12a | Done (2026-12-22). City Studio drafts include visit schedules, questions and growth text in every configured language. Only the owner can publish. |
| SC13-05 | A with Kakada | SC13-01..04 | Local English and Khmer regression coverage added; tsc, 358 City app tests and 226 server tests passed 2026-12-22. Owner phone check pending. See the [checklist](city/sc13/README.md). |
| SC13-06 | A | SC13-01 | Done (2026-12-22), phone check pending. Owner idea 2026-12-22: the "missed you" look. After a few days without learning at a place, it looks thirsty (drooping leaves, a dry garden). It never loses a stage and shows no message. The first new lesson there perks it up with a small animation. The number of days comes from a Koda World setting. Tests: no stage loss, it perks up once, reduced motion is respected. |
| SC13-07 | A | SC13-01 | Done (2026-12-22), phone check pending. Owner idea 2026-12-22: the "My growing things" card. One kit glass card lists every growing object with its picture and % grown (stage ÷ final stage), marks "grows tonight", and tapping an object walks to its place. English and Khmer, 390px phone, offline. |
| SC13-08 | A | SC13-01 | Planned (owner, 2026-12-22): the shared City sound kit `kit/world3d/sound`, with short sounds made on the phone (no files, offline). It follows `sound_chimes` and stays quiet while Koda speaks. SC13 sounds: a sparkle for the mint outline, a chime for the morning reveal, a perk-up sound and a visitor welcome. Tests: the sound switch is off means silence, and nothing plays while speaking. |
| SC13-08a | A | SC13-08 plan | ✔ Built 2026-12-23, live as `db307eda` (`objectSounds.ts`, `worldSounds.ts`; street code calls `options.sounds?.play("bell", position)`): the kit part `kit/world3d/sound`. One data table (sound, style A and B, level), a player that takes an object's position and Koda's position and fades with distance, a limit on sounds at once, silent while Koda speaks, while the app is hidden, or when `soundEnabled` is off. Shares the voice-dip rule with `src/lib/calmSounds`. No city code in the kit. |
| SC13-08b | A | SC13-08a | ✔ Built 2026-12-23, live as `db307eda` (`program/growthSounds.ts`): connect the growing city in `cityScene.ts`: mint outline, morning reveal, a thirsty place perking up, a visitor arriving (`showVisit`). Each plays once per event, never on reload. |
| SC13-08c | A | SC13-08a | ✔ Built 2026-12-23, live as `db307eda` (`src/lib/citySounds.ts`, `components/citySounds`; only sounds the City plays are listed, so SC8-05 adds its ids to `CITY_SOUNDS`): settings. Admin → Koda World: each sound on/off, starting style and loudness. User Settings: City sounds on/off, loudness, style; synced per child like `calmSound`. A sound Admin turned off is hidden. English and Khmer, 390px. |
| SC13-08d | A | SC13-08b, SC13-08c, SC8-05 | Planned 2026-12-23: checks (sound off, voice, hidden app, far objects, offline, City speed), then the owner's phone check. |
| SC11-00 | Kakada | SC6, SC8-04 | Done by Kakada (`ebe8f3a7`, 2026-12-23): route and map transition benchmark, `/scripts/sc11/index.html`. |
| SC11-01 | Kakada | SC11-00 | Done by Kakada (`ccb5d05b`, 2026-12-23), live on the VPS with `db307eda`: nearby town blocks load, far ones unload, and far residents are simpler. Results so far are one run in desktop Chrome: 14% less town buffer space, but mixed load times. See [SC11 results](SC11-performance.md). |
| SC11-02 | A (from Kakada, 2026-12-23) | SC11-01 | ✔ Done (2026-12-23): four runs per version show no real slowdown (1206 ms before, 1268 ms after, overlapping ranges). The earlier gap was noise. See [SC11 results](SC11-performance.md). |
| SC11-03 | A (from Kakada, 2026-12-23) | SC11-02 | ✔ Done (2026-12-23): the benchmark's **Busy city** plan. A crowd of 28 costs the most (25 ms a frame on a slowed M1). Bus, fast camera, far view and night stay near 17 ms. Buildings cannot be missing in fast moves. Reduced motion and direct start are covered by the City tests (400 passed). |
| SC11-04 | A (from Kakada, 2026-12-23) | SC11-03 | In progress: the owner runs **Busy city** three times on each phone, one of them a low-cost Android. Then the owner's phone check closes SC11. |
| SC8-05 | Kakada | SC13-08a..c (done, live) | ✔ Built 2026-12-24 (finished by Buntha at the owner's request; owner phone check open): door opens, door closes, crossing, bus bell and bus engine; only the nearest walk light ticks, so a bell or door is always heard. Street sounds through the shared City sound kit. The sounds already exist in [worldSounds.ts](../src/skills/kit/world3d/sound/worldSounds.ts); the street only has to play them with `options.sounds?.play(id, position)`. A crossing tick while the walk light is on, a bus bell on arrival, doors, and a low engine hum only while riding. Add each played id to `CITY_SOUNDS` in [citySounds.ts](../src/lib/citySounds.ts), with its English and Khmer name, so Admin and users can set it. Only sounds near Koda play, and none loop forever. |
| SC14-00 | A | SC13 | Built 2026-12-25, owner phone check open: learning music server (MU-0 in [Learning music](LEARNING_MUSIC_PLAN.md)). `music_tracks` stores uploads in music quality with a licence field, drafts, published and off. Only the owner publishes. |
| SC14-01 | A | SC14-00 | Built 2026-12-25, owner phone check open: Music Studio (MU-1). Upload, details, phone-sized preview, publish, and mood assignment per place, Read and lesson subject. |
| SC14-02 | A | SC14-01 | Built 2026-12-25, owner phone check open: the shared music player (MU-2). Offline cache with a cap, Wi-Fi by default, dips under speech, voice clips, book audio and SC13-08 sounds, plus family and child on/off. |
| SC14-03 | A | SC14-02 | Built 2026-12-25, owner phone check open: music in City places, Read, lessons (not practice) and the morning reveal (MU-3), then an owner phone check. |
| SC15-00 | A | none | ✔ Built (64004f50), live 2026-12-23: `src/lib/calmSounds`. Plan was (owner, 2026-12-23): the shared calm-sound player, reused later by SC14 music. The 12 mock-up sounds as one data table, played on the phone (no files, offline), one at a time. It fades between sounds, dips while a [book voice](../src/library/voice.ts) or [clip](../src/lib/voiceClips.ts) plays, pauses when the app is hidden and stops on leaving. The child's sound and loudness are remembered and synced. The parent's sound switch wins. Tests: off means silent, dips under voice, stops on leave. |
| SC15-01 | A | none | ✔ Built, live 2026-12-23: `src/world/reading/readingRoom.ts`, pieces in `kit/world3d/props/readingNook.ts`. Plan was: the 3D Reading Room from kit parts: armchair, lamp, rainy window, shelves, rug and plant. Koda sits, reads and turns pages. The light follows the City clock. Still with reduced motion; a plain picture without 3D. Check speed on a phone. |
| SC15-02 | A | SC15-00, SC15-01 | ✔ Built, live 2026-12-23: `src/world/reading/ReadingRoomPage.tsx`, `panels/CalmSoundPanel.tsx`. Plan was: the room's screen in the shared glass parts: Read and Rest, the book picker (the book in progress first, then the child's language and level), the time choice, and the sound chooser. English and Khmer at 390px. |
| SC15-03 | A | SC15-02 | ✔ Built 2026-12-23, local: reading. [ReadingSession](../src/world/reading/ReadingSession.tsx) opens the Library's own reader, questions and results under a slim bar with a clock and the room's sound. The clock ([stopwatch.ts](../src/world/reading/stopwatch.ts)) stops while the app is hidden. Time's up waits for the next page turn, then offers Keep reading or Finish. The page is kept per book on this device, in the Library too. Books are paid by the shared `finishBook`, never for time. The room adds no minutes of its own: the app's one daily clock counts them once it is wired in (SC15-05). |
| SC15-04 | A | SC15-02 | ✔ Built 2026-12-23: Rest. [RestSession](../src/world/reading/RestSession.tsx): six slow breaths with Koda (one minute, in 4 s and out 6 s; Koda and the ring share one breath), or up to three minutes of listening, then "Ready to read?". Leaves at any moment, keeps the phone's screen on, pays nothing. |
| SC15-05 | A | SC15-03 | ✔ Built 2026-12-23: the ways in. Go in at the City Library opens the Reading Room and Back returns to that door; All books opens the full Library. At Koda's desk, Focus time has Read a book and Back returns to the room. All time in the room counts once in the daily limit, like the City; a book or rest already on is finished first. |
| SC15-06 | A | SC15-03..05 | In progress. Live on the VPS as 1d682469. Owner tried it on a phone 2026-12-23: "it look good". Checked 2026-12-23: a whole book to its stars with no internet, no 3D, Rest in Khmer (browser); limit reached while reading, each child's own page and sound (tests). Fixed: reward pop-ups now wait until the book is closed. Still open: an iPhone's silent switch (owner). |
| SC15-07 | A | SC15-06, SC14-02 | Planned, later: Admin chooses which sounds are offered and the starting one, and the owner's own tracks join the list. |
| SC15-08 | A | SC15-06 | ✔ Built 2026-12-23, live as `db307eda` (owner agreed): the Reading Room window follows the chosen sound. Rain falls only with the rain sound; other sounds show a clear window. |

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
| SC4 objects | A (taken over from B on 2026-12-21) | Reuse the SC3 interaction and completion rules |
| SC5 camera and UI · done | Kakada (B) | Validate the SC3 arrival states across devices |
| SC6 resident schedules · done | Kakada (B) | Preserve SC3 doorway and pedestrian clearance |
| SC7 study together · when the owner resumes M3.2 | A | Explicit M3.2 resumption and approved buddy safeguards |
| SC8 transport · SC8-05 sounds built, phone check open | Kakada (B) | Reuse SC2 routing and SC3 waiting behavior |
| SC9 growth feedback · done | A | Use verified SC1 progress and later review evidence |
| SC10 events · done | A | Preserve access to SC1 work and SC4 activities |
| SC11 scale · now | A | Compare with baselines captured from SC1 onward |
| SC12a place content · after SC10 | A | Keep the SC4 credit rule; reuse the Puzzle Studio pattern and the Art page |
| SC13 city that grows + visits · after SC12a | A | Coins only from lessons; no streak; a missed visit comes back; content through City Studio |
| SC14 learning music · after SC13 | A | Owner uploads licensed tracks; offline cache; dips under voice; families can turn it off |
| SC16 endless city, SC17 looks real, SC18 real friends · after SC11 | Kakada (B) leads; A does learning, map card and server | Full tickets, owner decisions and stop points: [Endless city](KODA_SMART_CITY_LEARNING_PLAN.md#endless-city--sc16sc18--buntha-and-kakada) |
| SC12b map authoring · last | A + B | Stable activity and map contracts, validation and coordination with C10 |

**SC1-00 local checks** — All 98 tests in the focused pilot baseline passed across 13 files. Vitest emitted two canvas warnings. The shared types and examples passed focused strict TypeScript checks. If a full type check exhausts Node’s default 2 GB heap, use `NODE_OPTIONS=--max-old-space-size=6144 npm run lint` in a POSIX shell.

**SC1-04 test handoff** — Run `npm test -- src/world/city/learning`. The [harness](../src/world/city/learning/launcherHarness.ts) supplies fresh plans with `journey()`, a finished review with `journey([reviewFinished])` and a recording callback with `fakeLauncher()`. The [screen checks](../src/world/city/learning/launcher.test.tsx) expect zero calls on open and one exact step per single tap across the direct card, Home and City Hall. All three reject a late tap after midnight or a learner switch. The [evidence tests](../src/world/city/learning/launcherHarness.test.ts) cover preview, interruption, replay, remote completion and a removed book.

For SC1-06, use the recorder to check that Later and unavailable work make zero calls, two rapid taps make one call, and replay awards nothing extra. The fake records every call and grants no credit.

**SC1-03 handoff** — [ActivityCard](../src/world/city/learning/ActivityCard.tsx) accepts localized title and reason, study minutes, the resolver result and an action callback. [Card tests](../src/world/city/learning/ActivityCard.test.tsx) exercise all 12 destination examples and a Khmer book that becomes unavailable. Run `npm test -- src/world/city/learning src/lib/i18n`.

**SC1-05 handoff** — [PlanActivity](../src/world/city/learning/PlanActivity.tsx) reads the live provider, offers the next recommendation and uses the existing plan list for Choose another. The [launcher](../src/world/city/learning/launch.ts) checks identity, content, completion and study time at tap. [App targets](../src/world/stepTarget.ts) select the exact lesson level, book or collection. See [live provider tests](../src/world/city/learning/livePlan.test.tsx) and [screen tests](../src/world/city/learning/launcher.test.tsx).

## SC5 handoff · Kakada · 2026-12-21

**Start.** SC4 and the shared fact card are on main at `3e9735f3` (or later). Start each ticket from updated main and open one pull request per ticket for A to review. Do not deploy; the owner ships.

```sh
git switch main
git pull --ff-only origin main
git merge-base --is-ancestor 3e9735f3 HEAD && echo ok
git switch -c sc5/00-screen-check
npm test -- src/world/city src/skills/kit/world3d
```

**Screens in scope** — the plan card and [ActivityCard](../src/world/city/learning/ActivityCard.tsx); [TravelControls](../src/world/city/learning/TravelControls.tsx) and [CityTravelControls](../src/world/city/learning/CityTravelControls.tsx) (Walk, Start here, Change venue); walking to School or Library; waiting at the door ([doorWaiting](../src/world/city/doorWaiting.ts)); the door choices (Start, Later, another venue, go home); return and progress; the object bubbles (bench, [GlassFactCard](../src/skills/kit/world3d/ui/GlassFactCard.tsx) for signs, garden practice, playground). All are on [KodaCityPage](../src/world/city/KodaCityPage.tsx); the camera lives in [cityScene](../src/world/city/cityScene.ts) (`view.flyTo`, `CITY.camera` framing).

**SC5 checklist** — check every screen in each of these and record pass/fail with a screenshot:

| Check | English | Khmer |
| --- | --- | --- |
| Phone upright, 390 × 844 | [ ] | [ ] |
| Phone sideways, 844 × 390 | [ ] | [ ] |
| Small phone, 360 × 640 | [ ] | [ ] |
| Reduced motion on | [ ] | [ ] |
| No 3D (plain view): direct start still works | [ ] | [ ] |
| Friends nearby and a crowded door | [ ] | [ ] |

**Rules** — Use the shared glass parts only: `GlassBubble`, `GlassFactCard`, `GlassPanel`, `GlassButton`, `GlassProgress`, `ChoiceBubble` and the styles in `kit/world3d/ui/glass.ts`. If a new piece is needed, add it to `kit/world3d/ui` with a test, never inline glass on a page. No yellow or amber, no emoji (art ids only). Every new string needs a key in both `en.json` and `km.json`; Khmer should sound natural to a child, not word for word. Bubbles over Koda use `bubbleBottom` so they follow Koda's head. The page test [cityObjectsPage.test.tsx](../src/world/city/cityObjectsPage.test.tsx) shows how to drive the page with a stand-in 3D view; copy that pattern. Run `NODE_OPTIONS=--max-old-space-size=4096 npm run lint` before each pull request. The owner records all voices; do not generate any.

**Note from SC9-01** — `TravelControls` and `CityTravelControls` have a new optional `reason` prop, a line under the title. Keep it when you restyle these cards.

**Done when** the SC5 row in the [learning plan](KODA_SMART_CITY_LEARNING_PLAN.md) holds: task, duration, route, arrival choices and progress stay readable in Khmer and English on upright and sideways phones.

**Current handoff · 2026-12-21** — SC1 and SC2 (SC2-00 through SC2-05) are on main and the VPS at `84c0ec44`. SC3-01 is on `sc3/01-waiting` for review. SC3-02 (door choices) followed on the same branch and also hides the Run and zoom buttons under the plan card. SC3-03 (return and progress) followed. Next is the SC3-04 pilot run together.

**Earlier handoff · 2026-12-19** — SC1-01 through SC1-05 are local. A takes SC1-06 after review and merge. B can continue SC2-00 through SC2-04 from main independently. Travel integration waits for SC2-05. Keep C4 and M3.2 paused. No release is scheduled.
