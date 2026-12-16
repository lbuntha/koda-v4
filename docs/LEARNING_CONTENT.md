# Learning content contract

Use this contract for bundled skills. Books, tracing collections and other
independently published content keep their own authoring formats. Use the
[learning log](LEARNING_LOG.md) for evidence shared across activities.

## Where each decision belongs

| Decision | Source of truth |
| --- | --- |
| Skill identity, audience and topics | `src/skills/<skillId>/manifest.json` |
| Lesson identity, concept, prerequisites, activity and age range | `src/skills/<skillId>/lessons.json` and the `Lesson` interface in `src/skills/types.ts` |
| Reusable game behavior | Skill activity exported via `index.ts` and loaded through `src/skills/registry.ts` |
| Course sequence | Unit references in `src/curriculum/course.json` |
| Placement and unlocking | `src/curriculum/index.ts` |
| Evidence, mastery, review and selection | `src/lib/learning/` |
| Parent preferences and daily plan | `src/lib/childSettings.ts`, `src/components/learn/useTodayPlan.ts` and `src/lib/todayPlan.ts` |

## Adding a lesson

1. Reuse an existing activity with new parameters when the interaction stays
   the same. Give each lesson a stable `skillId/lessonId` reference. Keep display
   titles and translations independent of identifiers.
2. Choose the specific ability measured by `conceptKey`. Reuse a key only when
   success should count toward the same mastery. For example, the two versions
   of `count-in-a-row` teach `corresponder`. A 3D twin keeps the lesson ID and
   concept key, with its own skill ID.
3. Set `requires` to an array of concept keys. Use `[]` for an entry point.
   Introduce each prerequisite earlier in the course. Practice may require its
   own concept if an earlier lesson teaches it. Check the intended grade and
   region separately because visibility and unlock rules vary.
4. Set an inclusive `ageBand`. For ages 5–12, use age to choose suitable
   instructions and presentation. Use the child's attempts and use of help
   to judge readiness. Keep school name and gender out of mastery decisions.
   Include standards and curriculum mappings only when verified. Set
   `difficulty` using the scale below. Practice is a separate mode.
5. Add the reference to a unit when the lesson should enter the course.
   Check existing progress before inserting or reordering lessons because
   some completion records use numeric levels. Preserve saved references and
   concept keys or provide a migration when changing identity.
6. Emit events through the shared learning SDK. Test independent success,
   retries and supported answers. Keep parent time limits in the planner
   and access controls, including any longer weekend allowance.

## Verify before release

From the project root run

```sh
npm test -- src/curriculum src/skills/ages.test.ts src/skills/registry.test.ts src/lib/learning --maxWorkers=2
```

The catalogue checks cover registration, lesson references, activities,
age ranges, concept keys, prerequisite order and 3D concept consistency.
The full course check runs before viewer filters. Also play the lesson as
an eligible child and check a returning child's saved progress.

At this review, 21 registered skills contain 923 lesson definitions covering
523 concept keys. All 921 course references resolve. The draft Counting
Adventure variants of `count-scattered-objects` and `comparing-two-groups`
are outside the course. The course-based 3D lookup cannot offer them until
they are included and visible. These counts describe the bundle and can grow.

## Difficulty scale

Use the exact labels defined in `src/skills/difficulty.ts`. The shared
`difficultyLevel` helper returns the ordered level or `undefined` for an
unrated external lesson. Store only the label in the lesson JSON.

| Level | Label | Authoring guide |
| --- | --- | --- |
| 1 | Easy | Recognize or perform one familiar action with a clear model |
| 2 | Medium | Apply a familiar method independently with some variation |
| 3 | Hard | Combine steps or choose between methods |
| 4 | Advanced | Coordinate several constraints or representations |
| 5 | Expert | Justify a strategy or solve a complex transfer problem |

These are initial editorial ratings. Compare variants of the same concept
and check the child’s actual performance before changing the challenge.
Retain the normal course path when suitable variants or evidence are missing.
Age, course placement, completion and mastery remain independent signals.

## Adaptive offers after a teaching round

`src/curriculum/challenge.ts` uses the shortest run of recent completed
teaching rounds for this learner, skill and concept that covers at least
two rounds and eight first attempts. Each round must point in the same
direction. A correct answer after help or a retry does not count as
independent success. Practice, previews and races are excluded.

- At 80% or higher in each round, offer the immediate next lesson if it is
  unlocked, unfinished and exactly one difficulty level higher.
- Below 50% in each round, offer the nearest completed earlier lesson one
  level lower. The usual next action remains available.
- Otherwise, keep the existing results screen and course recommendations.

Both options require the same concept, skill and grade path, with the
learner’s age inside the target range. To make new content eligible, place
related teaching lessons next to each other and rate them using the scale
above. Leave practice rounds in their own section.

`SkillHost` passes the optional action through the SDK completion receipt to
`useSkillRound` and `SkillRound`. Custom results screens can use the same
receipt. The action rechecks the learner, time limit and target identity,
then uses the normal lesson start flow. It never awards stars, marks a
lesson complete or changes Today's Plan on its own.

## Personalized daily plan

Home and Koda’s room share the same daily plan. When creating a plan,
`src/curriculum/dailyLessons.ts` checks the latest teaching results per
skill and concept using the rules above. A challenge can promote a
subject’s first available unfinished lesson within parent priorities.
An interrupted round retains the forward slot. A familiar warm-up can
fill an empty review slot when reviews are enabled and time permits.
Scheduled review has priority. With unknown age or insufficient evidence,
the usual recommendation order applies.

The plan keeps the same step types, time estimates and completion keys.
Additional practice changes future choices when a plan is next built.
Opening another screen does not reorder today's saved steps.

## Age-aware teaching

Use the shared `SkillRound` and pass the host's `lesson` through unchanged.
The host derives an optional teaching band from the active learner’s birth
year. `src/skills/kit/teaching.ts` supplies the retry and tutor guidance.
Keep the actual question, feedback and hint ladder in the activity.

| Approximate age | Presentation |
| --- | --- |
| 5–6 | Larger question text and controls, visible Listen label when available, one concrete action at a time |
| 7–9 | One clue followed by a question about the next step, reflection on helpful steps |
| 10–12 | Self-check before a fallback hint, reflection on alternatives |

A specific correction from the activity always takes priority. Worked
examples remain optional. Practice, previews, races, unknown ages and ages
outside 5–12 keep the standard presentation. Both English and Khmer use
`round.teaching` for interface copy. The tutor receives guidance about
how to explain the question without adding birth year to the prompt.

## Parent report

The parent overview uses two distinct sources. The learner profile supplies
cumulative mastery and a weekly action. A strength must have reached mastery.
The practice card follows the weekly action so both point to the same concept.
A recurring classified mistake can supply a concrete activity to try at home.
For sparse evidence, the overview shows how much more practice is needed.

The comparison uses completed rounds from the selected child's journal.
It includes scored rounds in bundled skills, with separate views for
reading, tracing and other work. The 7-day and 14-day windows include today
and compare with the immediately preceding equal number of calendar days.
Accuracy divides the sum of unaided first-try successes by the total number
of questions. Each period needs eight answers to show a percentage. The
difference is in percentage points. Changes in lesson mix, difficulty and
amount of practice can all affect these figures. Offline results cannot
establish a full comparison across devices.
