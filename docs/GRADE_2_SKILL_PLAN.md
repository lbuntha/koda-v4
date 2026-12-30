# Grade 2 in Koda

**Development proposal · ages 7–8 · English and Khmer · 30 December 2026**

A child answers **47 + 38 = 75**. Instead of asking for ten more sums, Koda asks the child to bundle the 15 ones, then watches where the new ten goes. The next problem uses different digits. Tomorrow the child finds a missing total in a market order with no drawing supplied. Success means the child can retrieve the idea, explain it and use it somewhere new.

**Start here for the first pull request** — [M07.03 worked pilot and three companion pilots](grade2/pilots.md). Use the [teaching decisions](grade2/teaching-guide.md), [code and screen guide](grade2/build-guide.md) and [filterable lesson sheet](grade2/lesson-map.csv) together. This handoff changes no learner data, curriculum registration, publishing state or audio.

## Scope

| Open the sequence | Proposed skill ID | Subject · audience | Units | Core lessons | Extra lessons | Practices |
|---|---|---|---:|---:|---:|---:|
| [Math Builders](grade2/math.md) | `grade2-math` | math · number-sense | 23 | 92 | 46 | 23 |
| [English Builders](grade2/english.md) | `grade2-english` | english · language | 18 | 72 | 36 | 18 |
| [Science Explorers](grade2/science.md) | `grade2-science` | science · science | 13 | 53 | 25 | 13 |
| [World Explorers](grade2/community.md) | `grade2-community` | social-studies · social-studies | 12 | 48 | 24 | 12 |
| **Total** | | | **66** | **265** | **131** | **66** |

**462 planning rows · 330 on the core path.** Each unit has six small lessons and a mixed practice. A **core** lesson is on every child’s path. An **extra** lesson is offered to a child who is ready or wants more. It never blocks the next unit and is never shown as unfinished work. A Math lesson is core when it is in the [Cambodian Grade 2 curriculum](grade2/cambodia.md) or carries the unit’s main idea. In the other subjects core is a teaching judgement until their curricula are checked.

A teaching round has five questions at most. [Three independent successes can shorten an approved repetition round to four](grade2/teaching-guide.md#finish-early). A practice has eight. A single item can involve several moves. A long experiment, story or writing project can span a round. Count decisions, never clicks. Keep the grade separate from the exact display names. Use numeric grade 2 and KH placement G2. The [Cambodian crosswalk](grade2/cambodia.md) covers published math outcomes. Current textbook alignment and local teacher review remain open.

The [pilot cases](grade2/pilots.md) are the starting point for implementation. The remaining rows are curriculum specifications. Author and verify the case banks as each unit is built.

Open the CSV in a spreadsheet, freeze the header and filter **Stage** to **pilot**. Assign a developer. Treat the proposed IDs as stable planning references. Inspect the named candidate before deciding to reuse, adapt or build. Add a confirmed app reference only when it resolves. Track evidence and issues in the final column. Adjacent lesson dependencies are proposals for sequencing, subject to the entry rules in the build guide. The **Lesson hint** column holds one draft hint for each lesson in English. A fluent speaker writes the Khmer hint with the lesson. Unit coaching and transfer columns describe the whole unit.

## What changes from Grade 1

Keep [Koda’s existing teaching approach](TEACHING_METHOD.md) for younger grades. In Grade 2 children take more responsibility for deciding what to do.

| Stage | Child action | What Koda does |
|---|---|---|
| Discover | Try a familiar idea or watch a short example | Show one new move and its reason. Skip a familiar demonstration. |
| Try | Build, type, measure, test or mark evidence | Give two small independent attempts. Change only one feature at first. |
| Explain | Show why a step works or repair one plausible mistake | Require a reason that can be seen in the work. Wait for prior success before showing an error. |
| Apply | Use the idea with a changed format and in a new situation | Remove one support at a time. Offer a blank workspace. |
| Master | Retrieve it on later days alongside older skills | Require the existing thresholds, a successful fresh application on a later day and no unresolved critical error. See [Grade 2 mastery](grade2/build-guide.md#grade-2-mastery). Keep completion, independent accuracy and later recall separate. |

**Voice starts on.** Koda reads each instruction aloud until the child or parent turns it off, because some seven-year-olds cannot yet read instructions alone. A visible Listen button always stays. Koda never reads out the words or passage that an English reading lesson is checking. English speech remains available where listening is the task. Khmer can explain how to respond. [Voice decisions and examples](grade2/teaching-guide.md#voice-by-learning-goal).

## Suggested path through the year

Run four independent subject paths. These ranges are planning windows, flexible for a child already ahead in one strand. Introduce reading, writing, measures and investigations in week one through brief applications, even if their dedicated units come later.

| Window | Math | English | Science | World | Shared investigation |
|---|---|---|---|---|---|
| 1 · Build confidence | M01–05, M16 | E01–05 | S01–03 | C01–03 | Map a garden. Label a bed, count seeds and test a cover. |
| 2 · Show reasoning | M06–09, M13, M21 | E06–09 | S04–06 | C04–06 | Plan a class stall. Read a request, track materials and calculate stock. |
| 3 · Choose a method | M12, M10, M11, M22, M18, M14 | E10–14 | S07–10 | C07–09 | Compare two gardens. Measure, read a chart, write a caption and plan purchases. |
| 4 · Use evidence | M23, M15, M17, M20, M19 | E15–18 | S11–13 | C10–12 | Design a better route to school using model maps, weather records, costs and a short proposal. |

Math broadly follows the Ministry’s order. Riel (M16) comes in the first window, so a child can use it before the class stall in window 2 and the World budget lessons in C07. Times tables come before three-digit sums, and division follows.

### Pick a pace

| Family choice | Minutes per study day | Activities per five-day week, including reviews | Weeks for 330 core activities before reviews |
|---|---:|---:|---:|
| Light | 5–10 | 5 | 66 |
| Standard | 10–15 | 7–9 | 37–48 |
| Accelerated | 15–25 | 10–14 | 24–33 |

A 36-week year needs 9.17 **new** activities a week on average before any reviews. For example, 30 weeks of nine and six weeks of ten reach 330. Reviews take a slot, so the end date can move. A family can focus on one or two subjects, pause a long project or change pace anytime. Stop at fatigue. No timers, catch-up debt or automatic extras. Keep every subject accessible.

### One project with four different checks

A school has **48 seedlings** and receives **27 more**. Math models the exchange and finds 75. English reads two supplier notes and identifies the line about delivery. Science compares water loss under two covers using a provided fair trial. World uses a diagram to plan a route to the garden after a path closes. Use the same visual setting to reduce setup time. Give each subject its own evidence, with the necessary starting information supplied. A missed sum must never stop a child doing the experiment.

## Why use repetition this way?

- [Kumon describes independent study at a suitable level](https://www.kumon.com/about-kumon/kumon-method). Borrow manageable increments, regular short practice and self-correction. Koda authors its own tasks. Within a set, keep the method stable long enough to learn it. Across days, change the format so the child must choose the method.
- The [IES practice guide on organizing instruction](https://ies.ed.gov/ncee/wwc/PracticeGuide/1) supports spacing study, mixing worked examples with solving, retrieval and explanation. Use those principles to decide when to bring a skill back. The exact sizes, schedule and thresholds here are product choices.
- [IXL’s audio guidance](https://www.ixl.com/help-center/article/1273803/is_there_audio_available_for_additional_support) describes on-demand audio through second grade. Koda should preserve access while distinguishing listening comprehension from independent print reading.

Our hypothesis is that fewer unnecessary repetitions and more targeted returns will reduce the time to durable learning. Measure it with [fresh items after a delay](grade2/teaching-guide.md#how-to-find-out-if-it-works). Avoid promises about speed before a child trial.

## IXL crosswalk and local decisions

The subject files use the U.S. Grade 2 topic letters as navigation aids. Catalogs can change. The sequence, examples, activities and targets are Koda proposals. A letter indicates a related topic, not a claim of complete coverage or endorsement.

| Source | Focus in Koda | Deliberate adaptation |
|---|---|---|
| [IXL Math](https://www.ixl.com/math/grade-2) | Number patterns, facts, place value, strategies, measurement, geometry, data and finance | Prioritize metric length and riel. Defer U.S. coin and customary-unit drills to optional regional packs. Teach multiplication through equal groups, then the 2, 3, 4, 5 and 10 times tables and division, as the Ministry does. Keep subtraction with two trades, five-minute times, area and perimeter as extra lessons. |
| [IXL Language Arts](https://www.ixl.com/ela/grade-2) | Sound and spelling patterns, independent reading, evidence, vocabulary, grammar and writing | Connect short skill sets to actual Koda readers. Teach English in both interface languages. A separate Khmer literacy sequence would need its own orthography and progression. |
| [IXL Science](https://www.ixl.com/science/grade-2) | Materials, change, forces, living things, Earth, sky and engineering | Use small simulations, local weather and evidence tables. Identify models and invented datasets. Check facts against sources before release. |
| [IXL Social Studies](https://www.ixl.com/social-studies/grade-2) | Maps, communities, public decisions, economics, symbols, history and sources | Use Cambodian and international examples in place of U.S.-specific memorization. Review factual and cultural claims locally. Keep opinions and family experiences ungraded. |

## Delivery order

1. **Prove the method.** Build M07.03 behind draft access. Show a child-created exchange, a plausible repair, optional voice, paper counterpart, fresh transfer and delayed recall. See the [first PR checklist](grade2/build-guide.md#first-pull-request).
2. **Test the differences.** Prototype E09.03, S02.03 and C07.06. Check protected text, an unscored prediction, a fair comparison and several defensible answers. Keep each pilot reachable directly in Studio.
3. **Finish one complete unit in each subject.** Add the five sibling lessons and mixed practice. Confirm first entry, replay, correction, review, offline use and a later fresh check with children before expanding.
4. **Fill the paths in order.** Start each subject’s early units, preserve stable references, review a unit at a time and check the scope exposed by publication. Reuse existing lessons where they already provide the evidence.
5. **Release separately.** Review English and Khmer, observe child use, check curriculum and source accuracy, and run the agreed validation in CI. Keep drafts separate from learner visibility until an explicit release decision.
