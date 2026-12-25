# Koda Smart City learning plan

**Status · 2026-12-22** — SC1–SC6, SC9 and SC10 are closed and live. SC5 passed the owner's phone check on 2026-12-22. SC6 (Kakada) closed with its bilingual phone review. SC10 closed: time of day, opening hours, holidays, the admin Events page, the City time settings, Home following the clock, and residents skipping closed places. SC12a (City Studio) is built (2026-12-22) and waits for the owner's phone check. SC8 and SC11's first district loading are live (`db307eda`, 2026-12-23). Classic revision 3 is the first map. C4 Phnom Penh and M3.2 are still on hold. See the [Classic handoff and device checks](KODA_CITY_ONLINE_FRIENDS_BUILD_PLAN.md).

**Team delivery** — Follow the [two-developer GitHub handoff](KODA_SMART_CITY_TEAM_PLAN.md#github-handoff). Two tracks run side by side. **A (owner)** builds the learning track: SC9, SC10, SC12a, and SC7 once M3.2 resumes. **B (Kakada)** builds the street track: SC5, SC6 and SC8. Both build SC11 and SC12b. Each reviews the other's pull requests.

## Purpose

Help children build the habit of choosing a manageable goal, practicing with focus, learning from mistakes and returning regularly. A child should be able to answer three questions after a visit. What did I practice? What got easier? What can I try next?

The learning platform decides which work is due and records progress. The city helps the child choose where to do that work, get there and see what changed. Keep a direct start option beside the walk so a short study session stays useful.

## A day in Classic

1. At Home, Koda offers the first unfinished step in Today’s Plan. “Ready to practice yesterday’s addition for about three minutes?” Show **Walk to School**, **Start here** and **Later**. Let the learner choose another step.
2. Show the selected task, destination, estimated study time and walking route. Keep the same task when changing the route. A child who changes goals can return to the earlier one.
3. At School, Koda waits beside a busy entrance and leaves the doorway clear. Offer **Start practice** or **Not now**. A friend sees Koda waiting and never sees the lesson, mistakes or score.
4. Open the exact lesson in the existing learning screen. Pause optional city prompts and invitations during practice. If the learner leaves early, keep the step open and offer to continue using the platform’s available resume state.
5. When the platform confirms completion, refresh the same plan at Home, City Hall and School. Give specific feedback supported by the result, such as “You finished your addition review.” Offer the next planned activity, a break or a return Home.
6. When the plan is complete, celebrate once and make it easy to finish for the day. After a missed day, use the existing welcome-back plan. Never create a backlog of city penalties.

**Example of growth over time** — A child practices addition at School, works on a missed question during a later visit and succeeds on a scheduled review. Show those steps privately. Only describe the skill as mastered when the learning platform supports that conclusion.

## Connect to the existing platform

| Existing source | Responsibility in Smart City |
| --- | --- |
| [Today’s Plan](../src/lib/todayPlan.ts) and [useTodayPlan](../src/components/learn/useTodayPlan.ts) | Reuse the active learner’s ordered daily steps, replacements for unavailable content, welcome-back behavior and estimated minutes. Do not generate a second daily plan. |
| [World plan panel](../src/world/panels/PlanPanel.tsx) and [City page](../src/world/city/KodaCityPage.tsx) | City Hall already opens the plan. Reuse its step launcher and summary for destination cards. Keep ordinary place browsing and direct learning available. |
| [City activities](../src/world/city/activities.ts) and [map definitions](../src/world/city/cityLayout.ts) | Resolve a shared activity to a local building, entrance and waiting area. Keep lesson identifiers independent of city coordinates and map revisions. |
| [Learning log](../src/lib/learning/learningLog.ts) and [Today’s Plan](../src/lib/todayPlan.ts) | Use the existing step key and completion checks, including synced completions. Only qualifying work by the active learner counts. A preview, walk, door entry, timer or purchase earns no learning credit. |
| [Review](../src/lib/learning/review.ts), [mastery](../src/lib/learning/mastery.ts), [streaks](../src/lib/streak.ts) and [rewards](../src/lib/rewards.ts) | Respect existing scheduling, skill evidence and reward rules. Keep one source of progress across all maps. Reopening, replaying or syncing a completed step must never pay twice. |

### Destination and activity rules

One place may offer many activities. One activity may have several suitable places. For each option define its learning goal, eligible plan steps, content reference, availability, duration, launch action, completion evidence, return destination and accessible fallback. A destination visit alone is a separate city event.

| Place | Proposed role | What counts |
| --- | --- | --- |
| Home and City Hall | Choose a goal, check progress, resume or reflect | The underlying plan step |
| School | Due review, correcting mistakes, continuing and new lessons | The referenced lesson completion |
| Library | Read the selected book and answer questions where available | The platform’s matching book completion |
| Art Studio | Tracing or coloring | The existing writing or coloring rule |
| Science and Adventure | Subject lessons and counting practice | The matching lesson when supported |
| Fun Park | Word puzzles and optional play | Only a qualifying puzzle completion counts for a puzzle step |
| Shop and Café | Optional applied math or language practice in a future lesson | A validated exercise, never spending or ordering |
| Friends, Sports and AI & Robotics | Optional study invitations, movement breaks and future projects | Invitations and breaks carry no academic credit |
| Riverside, garden and public objects | Rest, explore or launch a short observation task | Only a linked learning activity can advance the plan |

Keep Café, Sports and AI & Robotics marked as opening soon until their activities are implemented. Never recommend a closed, inaccessible or unavailable destination. If a step has no suitable building, launch it directly through the platform.

### Smart choices, travel and arrival

- **Choose the task first.** Start with the first unfinished eligible plan step. Explain the suggestion in one sentence. Keep the daily order stable and allow another choice. Respect the learner’s language, assigned content, permissions and available offline content.
- **Find a place.** Prefer an open, reachable destination that supports the exact task. Offer another suitable venue or direct start if it closes. A crowd or long walk must never block learning.
- **Choose the route.** Start with the shortest safe route. Later offer scenic, discovery, accessible and optional social routes. Show travel time separately from study time. Never infer a friend’s real-world location or use private learning data for routing.
- **Walk and reroute.** Use existing sidewalks, crossings, bridges and collision checks. Recalculate when blocked, preserve the selected step and cancel stale routes. Support reduced motion and non-WebGL navigation.
- **Arrive and decide.** Reserve a free waiting spot, keep exits clear and frame Koda and the door. Show the activity name, duration, start, later and alternate-place actions. A redirect, invalid route or blocked entrance must never open a lesson automatically.
- **Return safely.** Recheck the learner, local day, step and completion state after travel, reconnect or backgrounding. If another device finished the task, refresh the plan. If the learner changed, clear the trip and private suggestions.

## Encourage discipline and growth

| Habit | City behavior | Evidence to review |
| --- | --- | --- |
| Start consistently | Offer one manageable next step and an optional routine reminder | Distinct days with qualifying practice per active learner each week |
| Follow through | Keep a visible goal, offer a break and make resuming easy | Started steps completed and interrupted steps resumed |
| Learn from errors | Offer planned corrections privately and recognize effort | Due corrections completed and later success on the same skill |
| Retain learning | Surface scheduled review when it becomes due | Success on later reviews, separated from immediate retries |
| Develop independence | Let the child choose, reflect and stop when finished | Learner-initiated starts and returns after a break |

Use the learner’s own history for feedback. Do not rank children by marks, publish streaks, shame missed days, lock core learning behind play, or use purchases to restore progress. Keep reminders optional and dismissible. Preserve free exploration and rest. Friends can invite one another to learn without seeing each other’s assignments, scores or mistakes.

Before rollout, compare a Classic pilot with the existing direct learning flow over comparable weeks. Track time from choosing a task to starting it, abandoned trips, repeated prompts and duplicate rewards alongside the learning measures. Use existing permitted data where available. Document gaps before adding collection. More time in the city or more taps alone is not success.

## Step-by-step roadmap

Develop SC1 and SC2 in parallel using the shared SC1-00 types and synthetic trips. Join the two tracks at SC2-05 after SC1 acceptance and SC2-04. Start SC3 after SC2 acceptance. Start with the current Classic map, both languages, direct navigation, learner isolation and phone performance checks.

**SC8 handoff · 2026-12-22** — Kakada reported a good iPhone result on local `bb2e02b0` with no defects reported. [Transport review](SC8-transport.md) covers the English and Khmer browser checks. The city suite passed 381 tests and lint passed before the latest main sync. SC8-00 through SC8-04 are included in main at `9ed2322a`. Integrated checks and deployment remain open. SC11 is next for A and B after integration.

**SC11 local review · 2026-12-23** — Kakada added a [map transition benchmark and district loading](SC11-performance.md) on `sc11/00-district-loading`. Baseline checkout `ebe8f3a7` includes the benchmark. The first Chrome comparison reduced town instance buffers but showed mixed load times. A and B still need reference-phone comparisons and larger simulation checks.

**Revised order · 2026-12-21** — After SC4 the work splits into two tracks that don't wait on each other. Learning track (A): SC9, then SC10, then SC12a, then SC13, then SC14 learning music (added 2026-12-22). Street track (B): SC5, then SC6, then SC8. SC11 follows once SC6 and SC8 add crowds and traffic. SC12b (map authoring) comes last. SC7 starts only when the owner resumes M3.2. SC12 was split because place content doesn't depend on map editing.

| Phase | Scope | Complete when |
| --- | --- | --- |
| [x] SC1 | Learning destinations and activities | Home and City Hall show the same plan. School and Library can launch an exact planned lesson or book. Direct and city starts produce the same progress. |
| [x] SC2 | Smart destinations and routes | A selected task survives a redirect, bridge closure or venue change. Direct start remains available without a viable route. |
| [x] SC3 | Arrival, queues and return | Two learners can share a doorway without pushing. Start, defer, interrupt, resume and return Home all preserve correct progress. |
| [x] SC4 | Interactive objects and public spaces | Benches, signs, gardens and playgrounds support reusable rest, discovery or practice actions with clear credit rules. |
| [x] SC5 | Camera and destination UI (B · Kakada; closed 2026-12-22, owner phone check passed) | Task, duration, route, arrival choices and progress remain legible in Khmer and English on portrait and landscape phones. |
| [x] SC6 | Resident schedules (B · Kakada, closed 2026-12-22; tickets SC6-00..04) | Simulated residents visit, wait and leave naturally without blocking learners or impersonating online friends. |
| [ ] SC7 | Optional study together (A; the Library part started 2026-12-24, the rest waits for the owner to resume M3.2) | Approved friends can invite, decline and leave. Progress stays individual. Coordinate with M3.2 only after it is resumed. |
| [ ] SC8 | Traffic and transport (B · Kakada, phone reviewed, integrated) | Safe crossings, buses and other travel choices preserve the selected task and direct start. |
| [x] SC9 | Recommendations, reflection and growth (A; closed 2026-12-21, live `4e910cad`) | Suggestions explain why a step matters. Private summaries distinguish practice, correction and later retention. |
| [x] SC10 | Time and events, rule-based; weather skipped by the owner (A, closed 2026-12-22) | Seasonal activities are optional. Required work stays available outside events and opening hours. |
| [ ] SC11 | District loading and simulation at scale (Kakada built SC11-00 and 01; A finishes 02 to 04 from 2026-12-23) | Profile crowded routes and map transitions on reference phones. Record frame time, load time and memory against baseline. |
| [ ] SC12a | City Studio: place content (A, after SC10) | Built 2026-12-22, phone check pending. Authors add facts and short tasks per place in every content language (a list the admin grows; a child sees only their chosen language), with a topic, age range and Art picture. They preview and publish without changing learner records. The 20 sign facts move here, and the SC4 credit rule holds. |
| [ ] SC12b | City Studio: maps and activities (A + B, last) | Authors can assign approved activities, preview routes, validate content and publish or roll back a revision without changing learner records. Coordinate with C10. |
| [ ] SC13 | A city that grows and visits that come and go (A; added and built 2026-12-22, SC13-00..04 done, owner phone check pending) | A child has a reason to return each day. What they learned today grows a place overnight, a visitor or event is in the city for today only, and the evening shows what is coming tomorrow. A missed visit comes back later, nothing shrinks, and there is no streak. Each visit is a real lesson with 2–5 questions. Coins come only from that lesson. |
| [ ] SC14 | Learning music the owner uploads (A, after SC13; added 2026-12-22) | Music Studio takes the owner's licensed tracks. Each City place, Read and lessons by subject plays soft music by mood. It dips under Koda's voice and book audio, works offline from a small cache, and families can turn it off. No music in practice unless the family turns it on. Full plan: [Learning music](LEARNING_MUSIC_PLAN.md). |
| [ ] SC15 | Reading Room: a calm room to read and rest (A, after SC13-08; added 2026-12-23) | A child opens it from the City Library or Koda's room, picks a book, reads with a gentle timer and a chosen sound, and stops or goes on calmly, in English and Khmer on a real phone. |
| [ ] SC16–SC18 | Endless city, looks real, real friends (B · Kakada leads, with A; added 2026-12-23) | A child can walk past the old edge into new neighbourhoods that look real, meet approved buddies there, and always find a lesson, at the same speed on a low-cost phone. Full plan: [Endless city](#endless-city--sc16sc18--buntha-and-kakada). |
| [ ] SC19 | Koda's dream house: study, earn coins and build it part by part, up to three floors (A · Buntha; added 2026-12-24) | Plan only: [Koda's house](KODA_HOUSE_PLAN.md) |

**Owner idea for later steps · 2026-12-21** — Each place teaches its own things: the Library has reading facts and finds, the Shop has money tasks. Each child gets a few a day, picked by their interests and age. The idea came from focus apps that have a quiet library room. Mock: [Koda goes to the Library](https://claude.ai/artifact/23JhXFdkyGuzvKUw1a7iJ2). It adds no new step and changes no order:
- **SC7:** quiet reading time inside the Library. Koda sits at a table, a 10-minute timer runs, and approved friends read nearby with chat off. Progress stays individual, and the time counts as normal Books reading.
- **SC9:** "Today at the Library" door card, with each child's items picked by interests and age. The parent journal shows what was read.
- **SC12a:** authors add facts and tasks per place, with a picture from the Art page, and publish them. The 20 sign facts move here.
- **SC4's rule holds:** place facts and signs pay no coins, XP or plan credit.

**SC13 · A city that grows, and visits that come and go · 2026-12-22** — The owner found the City pleasant but not engaging enough: the child gets little reason to come back tomorrow. SC13 gives three daily reasons to come back. It doesn't wait on SC8 and changes no other step. Mock: [City that grows](https://claude.ai/artifact/LxwZEwKFATyiqsGHNJ2F2L).
- **It grows overnight.** Each place grows from learning in its subject: the Library's reading tree from books, the Shop's stalls from money and maths, the Science Lab's gadgets from science, and the School garden from maths. A place grows at most once a night, and the child sees it the next morning ("While you slept, your city grew"). The next stage shows as a dotted shape at the door, so the child knows what one more lesson brings. A My city view shows each place's stage and what it needs next.
- **Visits are for today only.** One visitor or event is in the city each day, for example a storyteller at the Library until 18:00 or a hot-air balloon at the Park until noon. Each week also has one day event (Market Day at the Shop) and one night event (Star night at the Park). Every visit is a real lesson with 2–5 questions.
- **The evening shows tomorrow.** In the evening the City shows what arrives tomorrow and this week. A parent can be reminded through the existing parent notifications.
- **A Visitors book.** It lists each visitor or event as met, today, coming soon or comes back later (for example "5 of 12 met this month").
- **Rules:**
  - Missing a day costs nothing. A missed visit comes back in a later cycle, nothing shrinks or dies, there is no streak, and the City never says "you missed it".
  - Growth and Visitors book pages are free. Coins come only from the lesson itself, which keeps the SC4 credit rule.
  - Visits never fall during school hours or after the parent's bedtime setting (SC10's clock and the plan's quiet times). Parents can see the week ahead.
  - A child's city is private. A buddy visit later is parent-controlled, under the SC7 and friends rules.
  - Visits and growth stages are content. Authors add them in City Studio in every content language, as in SC12a.
- **Real-life places and design (owner, 2026-12-22):** SC13 is built in the real 3D City, not as flat pictures. Places and objects look like real Cambodian places, for example a pagoda-style library, a fresh market with real fruit, mango trees and a tuk-tuk. Growth stages are 3D kit pieces in the existing City style, and visitors are 3D people like the residents. The mock's drawings are placeholders. Before SC13-01, build one place (the Library reading tree, stage by stage) in the real City and get the owner's OK on phone screenshots.

**SC13 next ideas (owner, 2026-12-22)** — Two follow-ups. Neither changes the no-loss rule:
- **"Missed you" look.** After a few days away, a place looks a little thirsty: the tree's leaves droop and the garden looks dry. The child never loses a stage. The first new lesson at that place perks it up straight away, with a small happy animation, and it grows again that night. It is a welcome back, never a warning, and the City shows no message about days missed.
- **"My growing things" card.** One summary card shows every growing object together: the object's picture (mango tree, lotus garden, fruit cart, weather station) and how much it has grown as a percentage (stage ÷ final stage, for example 2 of 4 = 50%), with "grows tonight" when today's learning is done. Tapping an object walks the child to that place. The card uses the kit glass card and the same 3D look as the City, and fits a 390px phone.

**City sound (owner, 2026-12-22)** — The City is silent today: only lessons play sounds. The street and the growing city need gentle sound that matches the real thing. One shared kit part, `kit/world3d/sound`, plays short sounds made on the phone (Web Audio, like `src/utils/audio.ts`): no files, works offline, and follows the family's sound switch (`sound_chimes`) and the phone's silent mode. Rules: short sounds only, no loops that play on and on (background music is separate: the owner uploads it, see [Learning music](LEARNING_MUSIC_PLAN.md)), soft by default, and louder only for what the child did (a tap, a ride, a growth). Nothing plays while Koda is speaking, and only sounds near Koda play.
- **Street (SC8):** a soft tick at a crossing while the walk light is on, a bell when the bus arrives, doors opening and closing, and a low engine hum only while riding.
- **Growing city and visits (SC13):** a soft sparkle when the mint "grows tonight" outline appears, a rising chime for the morning "your city grew" moment, a small happy sound when a thirsty place perks up, and a short welcome jingle when a visitor arrives.
- **Configurable (owner, 2026-12-23).** Admin → Koda World sets the starting choice for everyone: each sound on or off, its style (A or B) and its loudness. A Koda user can change it in their own Settings: City sounds on or off, loudness, and the style of each sound. The user's choice wins and syncs to their devices. A sound Admin turned off is hidden for users, and the main sound switch still silences everything. All sounds live in one data table in the kit. An uploaded recording as another style can come with SC14.
- **Recorded voice stays the owner's.** These are sound effects only. Any spoken line is listed for the owner to record in Voice Studio.

**Real people in the street (owner, 2026-12-24)** — ✔ Built. Walkers and the krama visitor are the same Kodas a child can be, dressed, instead of plain figures. The list is `CITY_LOOKS` in `src/world/city/cityPeople.ts`: a new character joins with one row. The shared part is `kit/world3d/avatar/walker.ts` (one model per look, three levels of detail by distance, four models at most on a small phone, plain figures offline). Endless city (K2 to K4) uses the same part for its crowds.

**SC13 local handoff · 2026-12-22** — Built from `eb23c2c8` on `sc13/00-growth`. The owner accepted the Library tree for now. [Screenshots and phone checklist](city/sc13/README.md) cover the mint outline, four growing places, visiting lessons, Visitors book and Studio. The physical phone check is open. No deployment or real parent messages were sent.

**Provisional scale targets** — Test toward 100+ destinations, 20+ districts, 1,000+ objects, 500+ activities and 200+ simulated residents per city, with 20+ layouts in the catalog. These are design targets. Start measuring from SC1. Load nearby districts and simplify distant residents before increasing counts. Reuse the same activity catalog, learning records and permissions across maps.

**SC15 · Reading Room · 2026-12-23** — The owner asked for a relaxing, focusing room to read books and liked the reading flow in the [mock-up](https://claude.ai/artifact/Bhmf2CAbgUmcgSDGa6W5W2). Not built yet.

- **Read:** pick a book (the one in progress first), choose 5, 10 or 15 minutes or no timer, then read in the existing Library reader with a small clock and a sound button. Koda sits and reads too. When time is up nothing stops suddenly: Keep reading or Finish, and the page is saved.
- **Rest:** one minute of slow breathing with Koda, or up to three minutes of listening.
- **Sounds:** Focus, Relax and Nature groups, Quiet, and loudness. Sounds made on the phone come first; the owner's tracks join through SC14. Sound drops while a voice reads.
- **Rules:** no coins for time in the room; coins come from reading, as today. It counts in the parent's daily time limit. No visitors, traffic or pop-ups inside. The room follows the time of day.
- **Confirmed by the owner (2026-12-23):** keep all 12 sounds, keep Rest, and open the room from both the City Library and Koda's room. Tickets SC15-00 to SC15-07 are on the [ticket board](KODA_SMART_CITY_TEAM_PLAN.md#ticket-board).
- **Open:** the app's sound switch starts off, so calm and City sounds would be silent until a family turns it on. The owner decides whether it starts on.

**SC7 in the Library: read with a buddy · 2026-12-24** — The owner asked how friends come to read together, and agreed to these three steps. They cover SC7's "approved friends read nearby with chat off" for the 3D library only; the rest of SC7 and M3.2 still wait for the owner. Each step is tested by the owner on two phones before the next.

| Ticket | Scope | State |
| --- | --- | --- |
| SC7-L1 | Real buddies in the library: their own Koda and name, in the place they sit, or standing while they look around. "Sit together" puts Koda beside them; each child reads their own book. | [ ] Built, two-phone check open |
| SC7-L2 | Read together: invite a buddy to a book (Join / Not now), the same book on both phones, a small face for the friend's page. Each child turns their own pages. | [ ] Not started |
| SC7-L3 | Wave and stars, ready-made messages only. Build once with SC18-03 and use it in the City too. | [ ] Not started |

- **Rules:** approved buddies only, both with online sharing and activity on (off at the start). No typing, no voice, no extra coins for inviting. The book's name is not shared in L1. If the connection drops, the child keeps reading and the friend's seat empties after 20 seconds.
- **How:** the phone tells the server "library" and the seat (`spot`) through today's online presence, every 3 seconds, only while the library is open. Same consent, buddy and block checks. No new service.

## Endless city · SC16–SC18 · Buntha and Kakada

**Status · 2026-12-23** — Plan only, nothing built. The owner asked for a city without an end that looks real and has real users in it, led by Kakada. This plan adds SC16, SC17 and SC18 after SC11. It changes no earlier step. Tickets already open stay on the [ticket board](KODA_SMART_CITY_TEAM_PLAN.md#ticket-board).

### What the child gets

1. **The city has no edge.** Walk past the last street and there is another neighbourhood: a market street, a riverside, a pagoda quarter, a village with rice fields.
2. **It looks like a real place in Cambodia.** Shophouses, market stalls, tuk-tuks, trees, evening lights and people with something to do.
3. **Real friends are in it.** Approved buddies walk the same streets and can wave.
4. **It still leads to learning.** Each neighbourhood has one small thing to learn. The day's plan and **Start here** are always one tap away.

### Where the code is today

| Part | Today | What endless needs |
| --- | --- | --- |
| Map | One hand-made map, Classic revision 3, about 13 places, with fixed `bounds` and `cameraBounds` | Classic stays the centre. Neighbourhoods around it are made from a number (a seed) |
| Area loading (SC11) | [districtBlocks.ts](../src/world/city/districtBlocks.ts) attaches 32 m cells near Koda and frees the far ones | The descriptions, walls and routes of the whole map stay in memory. An endless map must free those too |
| Walking | One street network, checked in full when the map opens | Routes made per neighbourhood and joined together |
| People | 4, 8 or 14 residents by phone type ([residentBudget.ts](../src/world/city/residentBudget.ts)) | The same number, always near Koda |
| Friends | The server shares one of 13 place names. It never shares a position | Friends outside the centre need a neighbourhood name, still no position |
| Look | Mostly coloured boxes, drawn together for speed | More detailed pieces at the same speed |

### How "endless" works

- **Made, not stored.** The same seed and the same neighbourhood number always give the same streets. Every phone builds the same city by itself, with no download, so it works offline and friends see the same place.
- **Hand-made centre, made-up surroundings.** Home, School, the Library and the other places stay where they are. Nobody has to find them again.
- **Only what is near exists.** The phone keeps the neighbourhoods around Koda and frees the rest. The cost must stay the same after one street or a hundred.
- **Streets always meet.** Two neighbours work out their shared edge from the same number, so a street never stops at a border.
- **A practical limit.** Drawing gets less exact very far from the centre, so the city stops growing about 4 km out. That is far more than a child walks in a day.

### Rules that do not change

- Walking, exploring, meeting and waving pay no coins and no XP. Only lessons pay.
- City time counts in the parent's daily limit. There are no prompts to keep walking. More time in the City is not success; more practice is.
- The plan's lessons never wait behind a long walk or a closed street.
- Only approved buddies are shown as real people, with sharing on for both. Simulated people never carry a name or a friend badge.
- No free chat, no stranger list, no real-world location, no position stream.
- Offline first, English and Khmer, 390px phone, reduced motion, and the plain view without 3D.
- No yellow in the interface and no emoji. The kit stays general and the pages bring data.

### Owner decisions

| # | Question | Suggestion | Needed before |
| --- | --- | --- | --- |
| D1 | Is the whole city open at once, or does it open as the child learns? | **Decided 2026-12-25: it opens with learning.** Each day with a finished plan step opens one new neighbourhood the next morning, like SC13. It never closes again. The centre is always open. | SC16-06 |
| D2 | Can M3.2 (friends at larger scale) start again? It is on hold. | Yes, but only the parts listed in SC18. | SC18-01 |
| D3 | Who counts as a real user on the street? | **Decided 2026-12-25: approved buddies only.** Showing other children, even without names, needs a separate safety review and parents' agreement. | SC18-01 |
| D4 | Which neighbourhoods come first? | Market street, riverside and village. | SC17-01 |

### Independent tasks

Each person works down their own list and never waits for the other inside a list. The lists join only at the four meeting points below.

**Ready to reuse · 2026-12-25** — Kakada's K3, K4 and K7 start from these, instead of new ones:

- **Trees:** six kinds as data in `kit/world3d/props/trees.ts` (`TREES`, `plantTrees`, `gardenTrees`).
- **Vehicles:** eight models as data in `kit/world3d/props/vehicles.ts` (`VEHICLES`, `buildVehicle`).
- **Traffic:** `cityTraffic.ts`, `cityVehicles.ts` and `cityBus.ts` (was `plazaBus.ts`) drive the real streets, both ways, round `paths.drive` of the map.
- **Building fronts:** `src/world/city/facade.ts` (columns, book windows, banners, benches, hedges).
- **The map:** `kodaStreet.ts` replaced `classic.ts`.
- **Hello between buddies:** `src/world/company/friendHello.ts`. Koda and a buddy hop, turn to each other, wave and say hello in the Library, the Shop and the City. It runs on this phone only and sends nothing. SC18-03 still adds a wave a child sends to the friend's phone.

**How we stay independent**

- **Agree on the shape first, then split.** SC16-00 is one small file of types plus three sample neighbourhoods. After it is on main, Buntha builds with the samples and Kakada builds the real ones.
- **Own files only.** Nobody edits the other's files. If you need a change there, ask for it in the pull request.
- **Always mergeable.** Every task ends with its own tests passing, behind a switch that is off, so unfinished work never blocks a release.

**Kakada · street side**

| Order | Task | Can start | Works in | Done alone when |
| --- | --- | --- | --- | --- |
| ✔ K1 | SC8-05 · Street sounds (built 2026-12-24, finished by Buntha; owner phone check open) | Done | `cityScene.ts`, `cityBus.ts`, `crossingView.ts`, `CITY_SOUNDS` | Tick, bell, doors and engine play near Koda, are silent under voice, and appear in Settings |
| K2 | SC16-00 · The shape and three samples | Now | `endless/types.ts`, `endless/samples.ts` | On main after Buntha's review (**meeting point 1**) |
| K3 | SC17-00 · One real-looking street | Now, on its own test page | `kit/world3d`, `previews/` | Day and night screenshots at 390px ready for the owner |
| K4 | SC16-01 · Make neighbourhoods | After K2 | `endless/generate.ts` | 1,000 neighbourhoods pass the tests, with no 3D needed |
| K5 | SC16-02, SC16-03 · Join and load them | After K4 and B0 | `cityScene.ts`, `endless/` | Koda walks out and back over 100 neighbourhoods and memory stays flat (**meeting point 2**) |
| K6 | SC16-04, SC16-05 · Long trips, people, traffic | After the owner's go | `endless/`, `residents.ts`, `cityBus.ts` | Home and the bus work from anywhere, and people stay within budget |
| K7 | SC17-01 to SC17-03 · Buildings, light, people's activities | After the owner approves K3 | `kit/world3d` | Each piece shown on the test page, then used by the generator |
| K8 | SC18-04 · Test page for 0, 2, 8 and many friends | After K5 | `previews/` | Made-up friends walk, meet at a door and disappear cleanly |

**Buntha · learning side**

| Order | Task | Can start | Works in | Done alone when |
| --- | --- | --- | --- | --- |
| B0 | SC11-02 to SC11-04 · City speed (taken over from Kakada, 2026-12-23) | Now | `districtBlocks.ts`, `scripts/sc11/`, `docs/SC11-performance.md` | Three runs per version recorded, the slow opening explained or fixed, phone numbers written down. Closes SC11 |
| B1 | Phone checks: Shop, City sounds, Reading Room, SC12a, SC13 | When the Shop is live | none | Each one is passed or has a written problem |
| B2 | SC14-00 · Music server | Now | `server/` | Upload, licence check and owner-only publish pass their tests |
| B3 | SC14-01, SC14-02 · Music Studio and player | After B2 | `src/lib/music`, admin pages | The owner uploads a track and hears it on a phone, also offline |
| B4 | Answer D1 to D4 (D1 and D3 answered 2026-12-25; D2 and D4 open) | Now | this page | Four answers written in the table above |
| B5 | SC16-06 · A lesson in each neighbourhood | After K2 and D1 | `learning/`, `program/`, `server/` | Works with the three samples: opens once a day, right on two devices, no pay for walking |
| B6 | SC16-07 · My map | After B5 | `program/`, `en.json`, `km.json` | The map card works with the samples in both languages, offline |
| B7 | SC18-01 · Friends' neighbourhood on the server | After K2, D2 and D3 | `server/`, `src/lib/presence/` | Privacy tests pass, and older apps still work |
| B8 | SC18-03 · Wave and Hello | After B7 | `server/`, `src/components/friends/` | Two test accounts wave on the City as it is today |
| B9 | SC18-05 · Load test | After B7 | test copy only | 100 to 200 phones measured |

**Meeting points** (the only times one waits for the other)

| # | When | What you do together |
| --- | --- | --- |
| 1 | K2 ready | Buntha reviews the shape. After this both lists run alone |
| 2 | K3 and K5 ready | **The owner walks it on a phone: go or no-go** |
| 3 | K6, B5 and B6 ready | Replace the samples with real neighbourhoods. SC14-03, SC16-08 and SC17-04 checks |
| 4 | K8, B7 and B8 ready | SC18-02 and SC18-06: two phones, two test children |

**If someone is stuck:** Kakada moves to K3, which needs nobody. Buntha moves to B2 or B3, which need nobody. Launch work (Khmer, parents, grade 1–6 maths and reading) comes before K6 to K8 and B5 to B9 if one person has both.

### SC16 · A city without an end

| Ticket | Owner | Depends on | Scope and completion check |
| --- | --- | --- | --- |
| SC16-00 | Kakada, Buntha reviews | none | The contract and three sample neighbourhoods, in `src/world/city/endless/types.ts`: the neighbourhood number (`x:z`), its size (start with 64 m, two SC11 cells), seed, generator version, streets, building lots, walls, trees, a bus stop and one learning spot. No drawing code. Done when both agree and it is on main. |
| SC16-01 | Kakada | SC16-00 | The generator: plain data in, plain data out, no three.js, no clock and no `Math.random`. Tests over 1,000 neighbourhoods: the same seed gives the same result, shared edges match, every street connects, no building stands on a street or doorway, and names exist in English and Khmer. |
| SC16-02 | Kakada | SC16-01, SC11-04 | Join it to Classic as revision 4. The outer sidewalks continue into the first ring, the river continues with bridges where streets cross it, and the far skyline moves outwards. The existing 13 places and their routes stay the same. Revision 3 stays available for rollback. |
| SC16-03 | Kakada | SC16-02 | The loader. It extends SC11: build the next neighbourhood in small slices before Koda reaches it, and free the drawing, walls, routes and descriptions behind. Test: walk 100 neighbourhoods out and back, and the loaded counts return to where they started. |
| SC16-04 | Kakada | go from the owner | Travel far without getting lost. Long routes go neighbourhood by neighbourhood, then street by street. The camera limits follow Koda. **Home** always works, and the SC8 bus goes back to the centre from every bus stop. The selected task survives the trip. |
| SC16-05 | Kakada | SC16-04 | People and traffic around Koda anywhere, with the same 4, 8 and 14 budgets. They appear and leave out of sight. A shop street is busier than a village. |
| SC16-06 | Buntha | SC16-00, D1 | Built and tested with the samples. Learning in each neighbourhood: one spot that offers an existing lesson of two to five questions, or a City Studio card, for the child's age and language. If D1 is yes, a synced record of opened neighbourhoods. Tests: opened once per day at most, never closed, correct on two devices, and no pay for walking. |
| SC16-07 | Buntha | SC16-06 | Built and tested with the samples. My map: one kit glass card with the opened neighbourhoods, where Koda is, what opens next and a tap to walk or ride there. English and Khmer, 390px, offline. |
| SC16-08 | Both | SC16-05, SC16-07 | Tests, then real phones: long walks, fast camera, turning the phone, offline, reduced motion and the plain view. The owner's phone check closes SC16. |

### SC17 · It looks real

| Ticket | Owner | Depends on | Scope and completion check |
| --- | --- | --- | --- |
| SC17-00 | Kakada | none | One street in real 3D on its own test page, not a drawing (a market street unless D4 says otherwise): shophouses with balconies and signs, a market stall, a tuk-tuk, trees, kerbs and a street lamp. Screenshots by day and by night at 390px. **The owner approves this look before any more is built.** |
| SC17-01 | Kakada | SC17-00, owner's OK | The building kit in `kit/world3d`: fronts, roofs, balconies, doors, stalls and street furniture as data, combined by the generator. A building must not look the same as the one beside it. Shared materials and a few small textures kept offline. |
| SC17-02 | Kakada | SC17-01 | Light and ground. Follow SC10's time of day: warm windows and street lamps in the evening, soft shadows under things, and real-looking pavement, grass and water. No weather, which the owner skipped in SC10. |
| SC17-03 | Kakada | SC17-01, SC16-05 | People with something to do: buying, sweeping, chatting, waiting for the bus. More clothes and sizes. Residents still never look like a friend. |
| SC17-04 | Both | SC17-02, SC17-03 | Detail by distance: full near Koda, simple further away, flat shapes at the horizon, with no visible jump. Phone check closes SC17. |

### SC18 · Real friends in it

These take only the needed parts of M3.2, M4 and C7 from the [online friends plan](KODA_CITY_ONLINE_FRIENDS_BUILD_PLAN.md).

| Ticket | Owner | Depends on | Scope and completion check |
| --- | --- | --- | --- |
| SC18-01 | Buntha | D2, D3, SC16-00 | The server accepts a neighbourhood number and map version beside today's place names, and checks both. The same consent, buddy and block rules apply. Older apps still work and see the friend as online. Tests for strangers, blocked buddies, sharing off and invalid numbers. |
| SC18-02 | Both (meeting point 4) | SC18-01, SC16-04 | A friend walks in the same made-up streets on both phones. Joining halfway shows the friend partway along, not at the start. A friend on another map version shows as online only. |
| SC18-03 | Buntha | SC18-01 | Wave and a ready-made Hello, with a pause between waves, a parent switch and nothing while the friend is in a lesson. No free text. |
| SC18-04 | Kakada | SC16-03 | A test page, for developers only, with 0, 2, 8 and many friends: crossing paths, one doorway, reconnects and sharing turned off. |
| SC18-05 | Buntha | SC18-01 | Load test on a test copy, not on live children: 100 to 200 phones asking once a second. Record delay and memory. Keep one API process and today's one-second asking unless the numbers say otherwise. |
| SC18-06 | Both | SC18-02..05 | Two real phones, two test children: walk out together, wave, go to the same lesson spot, turn sharing off, and lose the internet. Closes SC18. |

**Meeting friends when D1 is yes.** A child may visit a neighbourhood a buddy has opened while that buddy is there. It does not open it on their own map.

### Speed limits

Use the SC11 benchmark on the same phones each time, three runs, median kept. These are starting targets. Set the final numbers from the SC11-04 phone results.

| Measure | Target |
| --- | --- |
| Smoothness | 30 frames a second on the low-cost Android phone, and no worse than SC11 by more than 10% |
| Walking into a new neighbourhood | No visible stop. Building work under 4 ms in any one frame |
| Memory | Flat: neighbourhood 100 uses about the same as neighbourhood 5 |
| Opening the City | No slower than SC11 by more than 10% |
| If a phone cannot keep up | Fewer details first, then fewer people. Never fewer lessons |

### Who changes which files

| Files | Owner |
| --- | --- |
| `src/world/city/endless/`, `cityScene.ts`, `districtBlocks.ts` (Buntha's until B0 is done), `townBlocks.ts`, `residents.ts`, `cityBus.ts`, building parts in `kit/world3d` | Kakada |
| `src/world/city/learning/`, `program/`, `studio/`, `KodaCityPage.tsx`, `src/lib/presence/`, `server/` | Buntha |
| `endless/types.ts`, `cityLayout.ts`, `cityRegistry.ts`, `en.json`, `km.json` | Tell the other first, then a small change on its own |

Kakada works on the `kakada` branch and merges main often. Pushing there runs the tests and deploys nothing. Buntha reviews, merges and deploys. New neighbourhoods stay behind a switch that is off until each phone check passes.

### Main risks

| Risk | What we do |
| --- | --- |
| Too slow on cheap phones | Stop after SC16-03 if the phone check fails. The centre still works as today |
| Big but empty | Each neighbourhood needs a learning spot and its own look, or it is not generated |
| Children walk instead of study | Opening through learning (D1), the daily limit, no pay for walking, and **Start here** always shown |
| Two phones build different streets | The generator version is part of the friend message. Any mismatch falls back to online only |
| Children's safety | Buddies only, no position, no chat. Any wider sharing needs its own review |

### First steps

- **Kakada:** merge main into `kakada` and read this section. SC11 is no longer yours. K1 (street sounds) is built. Start with K2 (the shape and three samples), which lets Buntha's B5 to B7 begin. Then K3 (one real-looking street) and K4 (make neighbourhoods).
- **Buntha:** finish B0, start B1 and B2, and answer D1 to D4.

## First playable milestone · SC1–SC3

**Pilot result** — The owner accepted the pilot on real phones at SC3-04 (2026-12-21). The boxes below were not ticked one by one. Recheck any of them still in doubt during SC11.

**Pilot** — Home → choose a due lesson or book → walk to School or Library → wait or redirect → start the exact activity → complete it → review progress → return Home. Compare with starting the same task directly.

- [ ] Check all eight plan kinds against the destination rules. Unsupported steps fall back to the existing plan launcher.
- [ ] Verify that arriving, selecting Later, changing destination, previewing and leaving early give no false credit.
- [ ] Verify completion from City, direct learning and a second device. Reconnect offline work and replay callbacks without duplicate credit or rewards.
- [ ] Test a missing book, a closed venue, a disconnected route, a busy door, no plan, a completed day, midnight, returning after a break and switching learners on one device.
- [ ] Check both languages, reduced motion, non-WebGL fallback, two approved buddies and an unrelated account. Confirm private learning details never appear in presence.
- [ ] Record study-start delay, phone performance, learning outcomes available for review, unresolved issues and the next phase before updating the checkpoint.

## Resume

**SC1-01 handoff · 2026-12-19** — [recommendActivity](../src/world/city/learning/plan.ts) returns no plan, a completed plan or the first unfinished step. It uses the supplied learner’s plan order, local and synced completions, platform step keys and estimated minutes. The caller supplies the active learner’s current snapshot. No progress or reward is written. Launch-time revalidation and wiring remain in SC1-05.

**Local checks** — The pilot suite passed 111 tests across 14 files, including 13 recommendation tests. Focused strict TypeScript passed. Vitest emitted two canvas warnings. No UI or VPS changes.

**SC1-04 handoff · 2026-12-19** — The [test harness](../src/world/city/learning/launcherHarness.ts) uses synthetic events and records launcher calls. The direct card, Home and City Hall pass the same step for all eight kinds with an open study window. Verified review evidence advances the selection to the book. The live provider and launch callback are simulated. Actual content opening, rapid taps and rewards remain integration checks.

**SC1-04 local checks** — 180 tests passed in 18 files, including 30 screen checks and seven evidence checks. Run the team pilot command with `--maxWorkers=2 src/world/home/kodaHomeActs.test.tsx src/world/home/kodaHomePage.test.tsx` appended. Focused strict TypeScript passed. Vitest reported two canvas warnings. No VPS or device checks ran.

**SC1-02 handoff · 2026-12-19** — [resolveDestinations](../src/world/city/learning/destinations.ts) maps lessons to School and books to Library. Valid tracing, coloring and puzzle activities start directly. A closed venue leaves direct start available. Invalid steps and unavailable content cannot start. The caller supplies eligible places and content availability. UI and launcher integration are pending.

**SC1-02 local checks** — The SC1-04 pilot command passed 213 tests in 19 files, including 33 resolver cases. Focused strict TypeScript passed. Vitest emitted two canvas warnings. Run `npm test -- src/world/city/learning/destinations.test.ts` for the resolver alone. No VPS or device checks ran.

**SC1-03 handoff · 2026-12-19** — [ActivityCard](../src/world/city/learning/ActivityCard.tsx) presents the localized task, reason, study estimate and eligible venues. Start here, Later and Choose another emit actions. An unavailable step hides Start, the estimate and venue and shows a neutral message. The card does not write progress or initiate travel.

**SC1-03 local checks** — All 111 tests in the learning and i18n suites passed across eight files, including 13 card tests. Focused strict TypeScript passed. A temporary headless Chrome preview checked mapped, direct and unavailable states in English and Khmer at 320, 390 and 768 CSS pixels. All 18 layouts fit. Tab, Enter and Space activated the expected actions on the English mapped card. Physical phone and integrated checks remain open.

**SC1-05 handoff · 2026-12-19** — The local `sc1/05-integration` branch builds on SC1-03 commit `225b3152`. Home and City Hall share the first unfinished activity. The School and Library doors have an optional Today’s Plan button for matching work. Go in keeps ordinary browsing. Choose another shows the plan list. Later closes the panel. Start here checks the active learner, plan identity, content, gate and local or synced progress before passing the exact step to the existing launcher. The platform remains responsible for completion and rewards.

**SC1-05 local checks** — 262 tests passed in 24 files, including six [live provider checks](../src/world/city/learning/livePlan.test.tsx). The [screen checks](../src/world/city/learning/launcher.test.tsx) cover all eight step kinds and non-WebGL doors. Tests exercise the shared lesson and book target resolver with the catalog and shelf. The actual signed-in lesson and reader screens still need device verification. Focused strict TypeScript passed for App and the learning modules. The Vite production web and service worker builds passed in a temporary directory. Vitest emitted two canvas warnings. Vite flagged mixed static and dynamic imports and chunks over 500 kB.

```sh
npm test -- --maxWorkers=2 src/lib/todayPlan.test.ts src/lib/todayPlanSync.test.ts src/lib/learning/learnerIsolation.test.ts src/lib/i18n src/components/learn/missionPlanCard.test.tsx src/components/learn/todayPlanCard.test.tsx src/world/home/kodaHomeActs.test.tsx src/world/home/kodaHomePage.test.tsx src/world/city
```

**SC1-06 manual checks**

1. Use a learner with an unfinished lesson and book. Compare Today’s Plan in My room and City Hall. Choose Later and reopen to confirm progress is unchanged.
2. Visit School and Library. Check Go in opens the usual catalog and Today’s Plan offers the matching work. Confirm Start here opens the correct lesson or book in both languages.
3. Compare completion with direct study. Check interrupted work, two rapid taps, a second-device completion, reconnect, rewards and learner isolation. Record timing and device details.

**SC2 check · 2026-12-21** — On a local copy of `84c0ec44` at phone width, City Hall showed the next step with Walk and Study times kept apart. Walk reached the Koda School door, Start here stayed available while walking, Choose another opened the plan list, and the coin count did not change. All 221 City tests passed and every travel label has Khmer. Open: the Run and zoom buttons cover the left edge of the plan card on phones. SC2 reached the VPS the same day.

**SC3-01 handoff · 2026-12-21** — [doorWaiting](../src/world/city/doorWaiting.ts) gives each walker their own spot beside the door, keeps it while they stay, and frees it when they are redirected, leave or go in. It never hands out the doorway: with no safe spot left it returns none. Koda then reports the trip as blocked, so Start here stays the way in, and a friend's avatar waits where it is instead of in the entrance. The scene already reserved and released spots for Koda and online friends; the doorway fallback was the gap.

**SC3-01 local checks** — Six new [door waiting tests](../src/world/city/doorWaiting.test.ts) cover two walkers at one door, a redirect, a departure, people already standing there, no safe spot and eight walkers at once. All 227 City tests passed in 22 files. `npm run lint` passed. A busy door with two real devices remains for SC3-04.

**SC3-02 handoff · 2026-12-21** — On arrival the plan card says where Koda is ("You're at Koda School.") and offers Start here, Later, Choose another and Go home. Go home appears only after arrival and returns to Home without starting or closing anything else. A busy door with no safe spot reports the trip blocked, so Start here remains. With reduced motion the walk time chip is hidden rather than showing 0 seconds. The Run and zoom buttons hide while a City panel is open, which fixes the overlap B's SC2 check found on phones.

**SC3-02 local checks** — New [live plan](../src/world/city/learning/livePlan.test.tsx) and [travel control](../src/world/city/learning/TravelControls.test.tsx) tests cover the four door choices, Go home, reduced motion and the Khmer arrival line. 324 tests passed across City, panel and Home suites in 34 files. `npm run lint` passed. In Chrome at phone width on a local copy, City Hall to Koda School showed the arrival line and four choices without overlap, and Go home returned to the room with coins unchanged.

**SC3-03 handoff · 2026-12-21** — A plan step started in the City now remembers the step as well as the door. Back from it, the City opens Today's Plan at that door, read live from the learning log, so work finished on another device counts. One line says what happened: "Not finished yet. You can carry on." keeps the same step ready, "Well done! That one counts." shows once per learner, day and step, and "All done for today. Time for a break!" leads with Go home. The City gives no coins or rewards itself; the platform's own rewards already pay once. An ordinary visit shows none of this.

**SC3-03 local checks** — Four new [live plan](../src/world/city/learning/livePlan.test.tsx) tests cover unfinished work, well done shown once across two returns, the break when the plan is done and an ordinary visit. 331 tests passed across City, panel and Home suites in 35 files. `npm run lint` passed. In Chrome at phone width on a local copy, School to Start here opened the exact lesson; leaving it early returned to the City with "Not finished yet", 0/6 done, the same step and Go home. A completed step was checked by tests only.

**SC3-04 finding · 2026-12-21** — In the two-phone test, a friend who went into City Hall stayed visible under their name as the plain stand-in figure. Two causes: an "entered" update never carries an outfit, and the scene took that as "undress"; and City Hall only opens the plan while Koda stays outside, yet it announced "entered". Fixed on `sc3/05-friend-avatar`: "entered" keeps the friend's avatar, and City Hall now reports waiting at its door. A scene test fails on the old code and passes now; 247 City, friends and presence tests passed and `npm run lint` passed. Shipped as fd6cc354; the owner confirmed on two phones the same day that the friend keeps their own avatar.

**SC4-00 and SC4-01 handoff · 2026-12-21** — A took SC4 over from B. [publicObjects](../src/skills/kit/world3d/objects/publicObjects.ts) makes City things kit data with a fixed credit rule: rest and play count for nothing, a sign leaves only a private discovered mark, and no object pays coins, XP, minutes or a plan step. [cityObjects](../src/world/city/cityObjects.ts) turns every bench on the map into a seat. Tapping a bench walks Koda over to sit, shows "Koda is having a rest." with Get up, and any other tap or walk takes over. Six benches on Classic.

**SC4-01 local checks** — New tests cover the credit rules, object pick ids, seat geometry, one seat per bench, and Koda ending on the seat while another tap takes over. 501 City and 3D kit tests passed in 68 files. `npm run lint` passed. In Chrome on a local copy, tapping a plaza bench sat Koda down facing away from the backrest, and Get up stood Koda beside it.

**SC4-02 handoff · 2026-12-21** — Four violet signposts stand in the City: two by the plaza benches and two in the east park, all at least 1.5 m from any path. Tapping one walks Koda over and turns Koda to face it; Koda reads from whichever side the path arrives, so the walk never cuts through the post. A glass card shows one short fact in the child's language with the other language beneath, then "New fact! You've found N of 20." [signCards](../src/world/city/signCards.ts) holds 20 starter facts in English and Khmer for the owner to review; each sign shows a different card and they change daily. The "discovered" mark is kept per learner on this device only: no coins, XP, minutes or plan step, and nothing goes to presence.

**SC4-02 local checks** — Tests cover the cards (both languages, Khmer digits, unique ids, daily rotation), the private marks, every sign kept off the paths, Koda reaching every sign, and Koda sitting on every bench. The first sign spots were on a footpath, and Koda got stuck walking into the post; the path test now blocks that. 519 City, 3D kit and i18n tests passed in 71 files, and `npm run lint` passed. In Chrome on a local copy, tapping a plaza sign showed "Wash your hands before you eat." with its Khmer line, "New fact! You've found 1 of 20." and Done. Koda reached the far park sign across the river in 21 seconds. Voice lines for the 20 cards are pending; the owner records them.

**SC4-03 handoff · 2026-12-21** — Both flower beds in the east park are practice spots. Tapping one walks Koda to its edge, then opens a glass "Garden practice" card with three quick questions, each a step harder: count one bed, add two beds, then rows of flowers (count them or multiply). A wrong answer greys out that number and says "Not quite. Count again."; the right one moves on. The finish says "Well done! Come back to practise any time." The questions come from kit data ([gardenPractice](../src/skills/kit/world3d/objects/gardenPractice.ts)). Practice only, per the owner's choice: no coins, XP or minutes, and never a plan step. Run, zoom and places buttons hide while the card is open, so nothing overlaps it on a phone.

**SC4-03 local checks** — Tests cover 200 seeded rounds (order, three distinct choices, correct answers), the card flow (wrong, right, finish, Done) with coins and XP unchanged, and Koda reaching both beds. 524 City, 3D kit and i18n tests passed in 73 files, and `npm run lint` passed. In Chrome at 606 px (Chrome's narrowest window), Koda walked to the bed in 22 seconds and a full round played through: 6 flowers, 5 + 5, then 4 × 4. A wrong answer showed the try-again line, and the buttons hid and came back.

**SC4-04 handoff · 2026-12-21** — A small playground stands beside City Hall at (−18, 10), 6 m from any path: a soft pad, four coloured stepping stones and a violet arch, all map data. Tapping it walks Koda to the edge. The shared ChoiceBubble asks "What shall Koda play?" with Hop the stones, Dance and Spin. Hop goes stone to stone from the nearer end, steps off the far side and ends in a cheer. Fun only: no coins, XP, minutes or plan step. With reduced motion, Koda is placed instead of hopping. On arrival at any sign, garden or playground, the camera now frames Koda and the object from behind Koda, as it does at a door, so a building no longer hides the object.

**SC4-04 local checks** — Tests cover four stones on the pad, the pad kept 3.5 m or more from paths, Koda reaching it, rising onto the stones and stepping off, Dance and Spin finishing, and play refused anywhere but a playground. 527 City, 3D kit and i18n tests passed in 73 files, and `npm run lint` passed. In Chrome at 500 px, the pad showed clearly after arrival; Hop, Dance and close all worked.

**SC4-05 checks · 2026-12-21** — A page test drives the real City page through a stand-in 3D view, so taps on a bench, sign, garden and playground run the same code a phone does. It would have caught the missing-import crash found in SC4-04.

**SC4 closed · 2026-12-21** — The owner checked benches, signs, gardens and the playground on a real phone and accepted SC4 at `8e23bd75` (VPS + GitHub). Follow-ups that do not block: the owner reviews the 20 facts (mainly the Khmer) and their pictures, and records voices for the facts, garden and playground lines.

**SC4-06 sign pictures + fixes · 2026-12-21** — Each of the 20 facts has its own picture, `sign-<fact>` in `src/assets/svg/city-signs`. It is shared art, so the Art page can retouch or replace any of them with no release, and it ships in the app for offline use. Every signboard shows today's fact picture on both faces, and the fact card shows it beside the words. Also fixed: the fact bubbles follow Koda's head; the post no longer flickers through the board; Koda edges past neighbours who stand in the way instead of waiting forever (the crowd now has patience). The fact card is the shared kit piece `GlassFactCard` (kit/world3d/ui): the picture in a glass frame, the fact, the other language, a "New fact!" badge and a found-count bar; any place in the world can show one. Idea for later, from the owner: facts and activities as content an admin builds in a Studio, chosen by what each child likes.
- **Credit:** none of the four changes coins or XP.
- **Friends:** they only ever hear `{state: "idle"}`. No object, card or practice result goes into presence. The sign's discovered mark stays on the device.
- **Khmer:** every object card shows Khmer, with no raw keys, and the catalogue test confirms every key has a Khmer translation.
- **No 3D:** if 3D stops mid-way, the bench and playground bubbles close, since there is no Koda left to use them. A sign card or a garden practice may stay open.
- **Reduced motion:** a scene test places Koda at every object in under two seconds of frames with no walking, and Hop, Dance and Spin finish.
- **Phone width:** checked in Chrome at 500–606 px during SC4-02..04; Chrome cannot go narrower here.

542 City, 3D kit, i18n, presence and friends tests passed in 76 files, and `npm run lint` passed. SC4 stays unticked until the owner tries it on a real phone.

**Next (SC4)** — The owner tries the bench, a sign, a garden and the playground on a phone, and reviews the 20 sign facts in `signCards.ts`. Then merge `sc4/01-bench` and tick SC4.

**SC3-04 pilot · 2026-12-21** — The owner and B ran the pilot on real phones. It found the City Hall friend-avatar bug, fixed and shipped as fd6cc354 and confirmed on two phones. On the owner's word, SC3 passes on real phones and is closed. C4 and M3.2 stay paused.
