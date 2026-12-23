# Endless Koda City · plan for Buntha and Kakada

**Status · 2026-12-23** — Plan only, nothing built. The owner asked for a city without an end that looks real and has real users in it, led by Kakada. This plan adds SC16, SC17 and SC18 after SC11. It changes no earlier step. Tickets already open stay on the [ticket board](KODA_SMART_CITY_TEAM_PLAN.md#ticket-board).

## What the child gets

1. **The city has no edge.** Walk past the last street and there is another neighbourhood: a market street, a riverside, a pagoda quarter, a village with rice fields.
2. **It looks like a real place in Cambodia.** Shophouses, market stalls, tuk-tuks, trees, evening lights and people with something to do.
3. **Real friends are in it.** Approved buddies walk the same streets and can wave.
4. **It still leads to learning.** Each neighbourhood has one small thing to learn. The day's plan and **Start here** are always one tap away.

## Where the code is today

| Part | Today | What endless needs |
| --- | --- | --- |
| Map | One hand-made map, Classic revision 3, about 13 places, with fixed `bounds` and `cameraBounds` | Classic stays the centre. Neighbourhoods around it are made from a number (a seed) |
| Area loading (SC11) | [districtBlocks.ts](../src/world/city/districtBlocks.ts) attaches 32 m cells near Koda and frees the far ones | The descriptions, walls and routes of the whole map stay in memory. An endless map must free those too |
| Walking | One street network, checked in full when the map opens | Routes made per neighbourhood and joined together |
| People | 4, 8 or 14 residents by phone type ([residentBudget.ts](../src/world/city/residentBudget.ts)) | The same number, always near Koda |
| Friends | The server shares one of 13 place names. It never shares a position | Friends outside the centre need a neighbourhood name, still no position |
| Look | Mostly coloured boxes, drawn together for speed | More detailed pieces at the same speed |

## How "endless" works

- **Made, not stored.** The same seed and the same neighbourhood number always give the same streets. Every phone builds the same city by itself, with no download, so it works offline and friends see the same place.
- **Hand-made centre, made-up surroundings.** Home, School, the Library and the other places stay where they are. Nobody has to find them again.
- **Only what is near exists.** The phone keeps the neighbourhoods around Koda and frees the rest. The cost must stay the same after one street or a hundred.
- **Streets always meet.** Two neighbours work out their shared edge from the same number, so a street never stops at a border.
- **A practical limit.** Drawing gets less exact very far from the centre, so the city stops growing about 4 km out. That is far more than a child walks in a day.

## Rules that do not change

- Walking, exploring, meeting and waving pay no coins and no XP. Only lessons pay.
- City time counts in the parent's daily limit. There are no prompts to keep walking. More time in the City is not success; more practice is.
- The plan's lessons never wait behind a long walk or a closed street.
- Only approved buddies are shown as real people, with sharing on for both. Simulated people never carry a name or a friend badge.
- No free chat, no stranger list, no real-world location, no position stream.
- Offline first, English and Khmer, 390px phone, reduced motion, and the plain view without 3D.
- No yellow in the interface and no emoji. The kit stays general and the pages bring data.

## Owner decisions

| # | Question | Suggestion | Needed before |
| --- | --- | --- | --- |
| D1 | Is the whole city open at once, or does it open as the child learns? | **It opens with learning.** Each day with a finished plan step opens one new neighbourhood the next morning, like SC13. It never closes again. The centre is always open. | SC16-06 |
| D2 | Can M3.2 (friends at larger scale) start again? It is on hold. | Yes, but only the parts listed in SC18. | SC18-01 |
| D3 | Who counts as a real user on the street? | **Approved buddies only.** Showing other children, even without names, needs a separate safety review and parents' agreement. | SC18-01 |
| D4 | Which neighbourhoods come first? | Market street, riverside and village. | SC17-00 |

## Order of work

| Wave | Kakada | Buntha |
| --- | --- | --- |
| 1 · Now | SC11-02 to SC11-04 (speed on real phones), then SC8-05 street sounds | Phone checks: Shop, City sounds, Reading Room, SC12a and SC13. Then SC14-00 and SC14-01 (Music Studio) |
| 2 · Prove it | SC16-00 to SC16-03, a plain-looking endless city. SC17-00, one real-looking street | SC14-02 and SC14-03. Answer D1 to D4. Review SC16-00 |
| **Stop and check** | **The owner walks it on a real phone and says go or no-go** | |
| 3 · Make it useful | SC16-04, SC16-05, SC17-01 to SC17-03 | SC16-06 and SC16-07 (learning and the map) |
| 4 · Friends | SC18-02 and SC18-04 | SC18-01, SC18-03 and SC18-05 |
| 5 · Finish | SC16-08, SC17-04, SC18-06, with Buntha | The same checks, then rollout |
| Later | SC12b map authoring, together | SC7 when M3.2 allows it, SC12b |

Launch work (Khmer, parents, grade 1–6 maths and reading) comes before waves 3 to 5 if both need the same person.

## SC16 · A city without an end

| Ticket | Owner | Depends on | Scope and completion check |
| --- | --- | --- | --- |
| SC16-00 | Kakada, Buntha reviews | SC11-04 | The contract, in `src/world/city/endless/types.ts`: the neighbourhood number (`x:z`), its size (start with 64 m, two SC11 cells), seed, generator version, streets, building lots, walls, trees, a bus stop and one learning spot. No drawing code. Done when both agree and it is on main. |
| SC16-01 | Kakada | SC16-00 | The generator: plain data in, plain data out, no three.js, no clock and no `Math.random`. Tests over 1,000 neighbourhoods: the same seed gives the same result, shared edges match, every street connects, no building stands on a street or doorway, and names exist in English and Khmer. |
| SC16-02 | Kakada | SC16-01 | Join it to Classic as revision 4. The outer sidewalks continue into the first ring, the river continues with bridges where streets cross it, and the far skyline moves outwards. The existing 13 places and their routes stay the same. Revision 3 stays available for rollback. |
| SC16-03 | Kakada | SC16-02 | The loader. It extends SC11: build the next neighbourhood in small slices before Koda reaches it, and free the drawing, walls, routes and descriptions behind. Test: walk 100 neighbourhoods out and back, and the loaded counts return to where they started. |
| SC16-04 | Kakada | go from the owner | Travel far without getting lost. Long routes go neighbourhood by neighbourhood, then street by street. The camera limits follow Koda. **Home** always works, and the SC8 bus goes back to the centre from every bus stop. The selected task survives the trip. |
| SC16-05 | Kakada | SC16-04 | People and traffic around Koda anywhere, with the same 4, 8 and 14 budgets. They appear and leave out of sight. A shop street is busier than a village. |
| SC16-06 | Buntha | SC16-01, D1 | Learning in each neighbourhood: one spot that offers an existing lesson of two to five questions, or a City Studio card, for the child's age and language. If D1 is yes, a synced record of opened neighbourhoods. Tests: opened once per day at most, never closed, correct on two devices, and no pay for walking. |
| SC16-07 | Buntha | SC16-04, SC16-06 | My map: one kit glass card with the opened neighbourhoods, where Koda is, what opens next and a tap to walk or ride there. English and Khmer, 390px, offline. |
| SC16-08 | Both | SC16-05, SC16-07 | Tests, then real phones: long walks, fast camera, turning the phone, offline, reduced motion and the plain view. The owner's phone check closes SC16. |

## SC17 · It looks real

| Ticket | Owner | Depends on | Scope and completion check |
| --- | --- | --- | --- |
| SC17-00 | Kakada | SC11-04, D4 | One street in the real 3D City, not a drawing: shophouses with balconies and signs, a market stall, a tuk-tuk, trees, kerbs and a street lamp. Screenshots by day and by night at 390px. **The owner approves this look before any more is built.** |
| SC17-01 | Kakada | SC17-00 | The building kit in `kit/world3d`: fronts, roofs, balconies, doors, stalls and street furniture as data, combined by the generator. A building must not look the same as the one beside it. Shared materials and a few small textures kept offline. |
| SC17-02 | Kakada | SC17-01 | Light and ground. Follow SC10's time of day: warm windows and street lamps in the evening, soft shadows under things, and real-looking pavement, grass and water. No weather, which the owner skipped in SC10. |
| SC17-03 | Kakada | SC17-01, SC16-05 | People with something to do: buying, sweeping, chatting, waiting for the bus. More clothes and sizes. Residents still never look like a friend. |
| SC17-04 | Both | SC17-02, SC17-03 | Detail by distance: full near Koda, simple further away, flat shapes at the horizon, with no visible jump. Phone check closes SC17. |

## SC18 · Real friends in it

These take only the needed parts of M3.2, M4 and C7 from the [online friends plan](KODA_CITY_ONLINE_FRIENDS_BUILD_PLAN.md).

| Ticket | Owner | Depends on | Scope and completion check |
| --- | --- | --- | --- |
| SC18-01 | Buntha | D2, D3, SC16-00 | The server accepts a neighbourhood number and map version beside today's place names, and checks both. The same consent, buddy and block rules apply. Older apps still work and see the friend as online. Tests for strangers, blocked buddies, sharing off and invalid numbers. |
| SC18-02 | Kakada | SC18-01, SC16-04 | A friend walks in the same made-up streets on both phones. Joining halfway shows the friend partway along, not at the start. A friend on another map version shows as online only. |
| SC18-03 | Buntha | SC18-01 | Wave and a ready-made Hello, with a pause between waves, a parent switch and nothing while the friend is in a lesson. No free text. |
| SC18-04 | Kakada | SC18-02 | A test page, for developers only, with 0, 2, 8 and many friends: crossing paths, one doorway, reconnects and sharing turned off. |
| SC18-05 | Buntha | SC18-01 | Load test on a test copy, not on live children: 100 to 200 phones asking once a second. Record delay and memory. Keep one API process and today's one-second asking unless the numbers say otherwise. |
| SC18-06 | Both | SC18-02..05 | Two real phones, two test children: walk out together, wave, go to the same lesson spot, turn sharing off, and lose the internet. Closes SC18. |

**Meeting friends when D1 is yes.** A child may visit a neighbourhood a buddy has opened while that buddy is there. It does not open it on their own map.

## Speed limits

Use the SC11 benchmark on the same phones each time, three runs, median kept. These are starting targets. Set the final numbers from the SC11-04 phone results.

| Measure | Target |
| --- | --- |
| Smoothness | 30 frames a second on the low-cost Android phone, and no worse than SC11 by more than 10% |
| Walking into a new neighbourhood | No visible stop. Building work under 4 ms in any one frame |
| Memory | Flat: neighbourhood 100 uses about the same as neighbourhood 5 |
| Opening the City | No slower than SC11 by more than 10% |
| If a phone cannot keep up | Fewer details first, then fewer people. Never fewer lessons |

## Who changes which files

| Files | Owner |
| --- | --- |
| `src/world/city/endless/`, `cityScene.ts`, `districtBlocks.ts`, `townBlocks.ts`, `residents.ts`, `plazaBus.ts`, building parts in `kit/world3d` | Kakada |
| `src/world/city/learning/`, `program/`, `studio/`, `KodaCityPage.tsx`, `src/lib/presence/`, `server/` | Buntha |
| `endless/types.ts`, `cityLayout.ts`, `cityRegistry.ts`, `en.json`, `km.json` | Tell the other first, then a small change on its own |

Kakada works on the `kakada` branch and merges main often. Pushing there runs the tests and deploys nothing. Buntha reviews, merges and deploys. New neighbourhoods stay behind a switch that is off until each phone check passes.

## Main risks

| Risk | What we do |
| --- | --- |
| Too slow on cheap phones | Stop after SC16-03 if the phone check fails. The centre still works as today |
| Big but empty | Each neighbourhood needs a learning spot and its own look, or it is not generated |
| Children walk instead of study | Opening through learning (D1), the daily limit, no pay for walking, and **Start here** always shown |
| Two phones build different streets | The generator version is part of the friend message. Any mismatch falls back to online only |
| Children's safety | Buddies only, no position, no chat. Any wider sharing needs its own review |

## Kakada's first steps

1. Merge main into `kakada` and read this page and [SC11 results](SC11-performance.md).
2. Finish SC11-02, SC11-03 and SC11-04. The endless city depends on those phone numbers.
3. Do SC8-05 street sounds.
4. Write the SC16-00 contract and ask Buntha to review it.
5. Build SC16-01 to SC16-03 and SC17-00, then stop for the owner's phone check.
