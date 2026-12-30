# Grade 2 developer handoff

[Year plan](../GRADE_2_SKILL_PLAN.md) · [CSV](lesson-map.csv) · [Teaching rules](teaching-guide.md) · [Fixtures](pilots.md) · [Koda build template](../SKILL_BUILD_TEMPLATE.md)

## First pull request

**Goal** — One child can learn to exchange ten ones, correct a missing ten and apply the method tomorrow. Start with `grade2-math/m07-03` in a draft. The first deliverable is one fully playable objective with an observation sheet. Do not scaffold hundreds of empty lessons.

1. Inspect [Grade 1 tens](../../src/skills/grade1-math/activities/Tens.tsx), [guided rounds](../../src/skills/grade1-math/activities/useGuided.tsx), [question shapes](../../src/skills/grade1-math/internal/question.ts) and `tile-match/add-two-digit`. Reuse a concept key only when the evidence is equivalent. Matching a total alone does not demonstrate a physical exchange.
2. Implement a pure generator, judge and state transitions for [M07.03](pilots.md#m0703-exchange-ten-ones). Drive the model, question, printed diagram and answer key from one case. Build the independent route and the coached route. No timed gate. A printable or downloaded copy of this plan includes the planning files. Open code and earlier curriculum links in the Koda checkout.
3. Put the activity in the shared round chrome. Exercise both languages, a muted device, undo, keyboard input and a failed attempt followed by a repair. Include the default-voice line inventory and printable version. No new recordings.
4. In preview, reach the draft without playing earlier units and verify no learning events affect a child. Use an isolated learner fixture for actual progress and review. Demonstrate that a replay that day cannot promote the review interval.
5. Attach small-screen initial, correction and transfer screenshots, example question IDs, first-attempt events, printed output and open issues. Obtain child observations before committing to the same interaction for every unit.

## Registration

| Proposed folder under `src/skills` | Exact manifest name | Subject | Audience category |
|---|---|---|---|
| grade2-math | Math Builders | math | number-sense |
| grade2-english | English Builders | english | language |
| grade2-science | Science Explorers | science | science |
| grade2-community | World Explorers | social-studies | social-studies |

Set numeric `grade: 2`, `status: "draft"`, `audience.ages: [7,8]`, lesson `ageBand: [7,8]` and `curricula: {"KH":"G2"}`. Match [skill types](../../src/skills/types.ts) and [a current registration](../../src/skills/grade1-community/index.ts). Keep lesson IDs stable. The CSV's order is the planned sequence, never a database ID. Issue contiguous local levels as entries are built. Preserve previously assigned levels and existing progress when arranging the final course.

**Authoring excerpt for the isolated pilot** — merge with [the complete template](../SKILL_BUILD_TEMPLATE.md) including metadata, difficulty, steps, icon and translations. These names are proposed. Register the local activity before use.

```json
{
  "id": "m07-03",
  "title": "Exchange ten ones for one ten",
  "conceptKey": "g2-m07-03",
  "requires": [],
  "ageBand": [7, 8],
  "curricula": {"KH": "G2"},
  "activity": "grade2-math/model",
  "params": {
    "level": 1,
    "question": {"mode": "exchange", "sumMax": 99, "questionsPerRound": 5, "finishEarly": true, "slot4Role": "repeat"},
    "play": {
      "targetObjective": "Trade ten ones and account for the new ten.",
      "audioPrompt": "Build the sum. Show where the new ten goes."
    }
  }
}
```

The pilot has no dependency on an unbuilt predecessor. When M07 is complete, resolve `g2-m07-02` against the actual catalog and review any proposed lock before enabling it. First entries in other units also open without unrelated prerequisites. Never require Grade 1 completion. The prerequisite column names suggested concept keys, not lesson references.

- Each skill owns `manifest.json`, `lessons.json`, `index.ts`, `locales/en.json`, `locales/km.json`, activity components, case generators, judges, worksheets, scoped styles, tests and voice inventory. Keep descriptions eager and game code lazy. Extract a shared helper into the kit with parity tests before importing it across skills. Avoid imports of another skill’s private entry point.
- Integrate [registry](../../src/skills/registry.ts), [course](../../src/curriculum/course.json), [grade resolution](../../src/curriculum/index.ts), [client subjects](../../src/lib/subjects.ts), [server defaults](../../server/app/system_defaults.py), [seed generator](../../scripts/generate-skill-seed.mjs) and [offline config](../../vite.config.ts). Allocate free course numbers at implementation. Register teaching and practice in separate course units. Keep admin custom assignments intact. Check collisions by ID and the same display name across grades.
- For independent review use `params.question.practice: true`, `questionsPerRound: 8`, the finished lessons in the [eligible unit pool](teaching-guide.md#practice-that-transfers) and a separate practice ID. Follow [practice detection](../../src/skills/kit/practice.ts). The CSV repeats an existing key as a proposed compatibility anchor. **Do not ship if mixed results grant mastery or move the anchor's review date.** Verify or add explicit practice filtering for Grade 2 in the event pipeline first.
- Grade 2 readers already have [working sources](../library-preview/english-grade2/) and a [draft importer](../../scripts/seed-english-grade2-drafts.py). Reader file numbers in the map describe collections, not published book IDs. Verify the actual Studio passage, available language, rights and sentence anchors. Offer an original local excerpt if a Book is unavailable. Do not run the importer as part of this plan.

## Response types

These names are design proposals for shared interactions. Map them to existing components where the judge fits. Support tap and keyboard alternatives to drag. Each row defines the evidence to score and what a printable version must retain.

| CSV value | Input and judge | Paper equivalent |
|---|---|---|
| number | Editable keypad or hardware digits. Accept Khmer and Latin digits. Distinguish zero from blank. Validate bounds before scoring. | Blank number box and unit |
| model | Add, trade, draw, move or link objects. Check quantities, conserved totals, legal adjacency or specified constraints. Accept alternate constructions. | Base-ten grids, blank map or connection lines |
| equation | Fill operands, signs and unknowns. Parse typed tokens into a restricted expression tree, compare values and required operations. Never execute input. | Equation with a blank and space for work |
| scale | Move handles on a ruler, line, clock or calendar. Use ticks and units in the data. Include a nonzero start and month boundaries. | Labeled ticks, handless clock or dated calendar |
| sort | Move cards to one or more named groups. Check complete membership by stable ID. Handle overlaps explicitly. | Group columns or matching marks |
| order | Insert, reorder and undo. Check required precedence constraints and allow independent steps in either order. | Numbered steps |
| evidence | Mark one or more spans, records, map features or source IDs. Accept every authored supporting set. Include “not enough information” where warranted. | Underline evidence and identify the source |
| record | Make tallies, table entries, graph marks or counts. Judge against observations, with units, key, baseline and scale checked separately. | Blank axes or table beside the data |
| sound | Replay an approved stimulus. Compare phoneme or syllable IDs under the reviewed pronunciation policy. No microphone. | Adult script on a separate sheet or defer |
| edit | Assemble, type or revise a constrained response. Normalize whitespace and Unicode. Only ignore case or punctuation when outside the target. | Writable line, token bank or proof marks |
| express | Let the child compose or explain. Score a separate finite companion task only. Observe idea, evidence and revision as independent, supported or unseen. | Free response with an adult rubric |
| trial | Unscored prediction, child-controlled change, observation, revised prediction on a new case. Judge the recorded evidence and transfer. | Prediction box, supplied results on a fold-over page, new prediction |
| mixed | Eight items from lessons the child has finished. Preserve the actual response used on each item. No solution hints. | Eight fresh prompts with the same evidence rules |

## Round contract

Use [useSkillRound](../../src/skills/kit/round/useSkillRound.ts), [pace](../../src/skills/kit/round/pace.ts), [practice](../../src/skills/kit/practice.ts) and [mixer](../../src/skills/kit/early/mixer.ts). Inspect the existing voice timing before reusing an early-years wrapper. Pass the intro only on the intended encounter. Keep the skippable demonstration outside scored questions. Replaying it from a live question counts as a walkthrough and preserves the child's work.

```ts
// Proposed authoring boundary. Keep the private judge out of the view.
type Phase = 'model' | 'try' | 'explain' | 'repair' | 'apply' | 'transfer'
type Case<View, Work> = {
  id: string
  conceptKey: string
  phase: Phase
  fingerprint: string
  view: View
  initial: Work
  judge(work: Work): {
    correct: boolean
    reasonKey?: string
    evidenceIds: string[]
  }
}
```

1. Select the phase from the slot, prior success and practice flag. Model is unscored. Choose a valid case using concept, seed, pace and the recent fingerprints of this learner only. Cache by round and question index. A fingerprint includes canonical operands, source, tested relationship and goal. Exclude language and shuffled option order. Use distinct pools for model, teaching, rescue, practice, delayed probes and paper.
2. Render only the observation and authorized starting work. A repair contains one intentional error. Disable Check for blank or impossible input. Invalid gestures have no academic penalty. Keep focus and undo history. Do not reset work on re-render, speech replay or language change.
3. On Check, take one immutable work snapshot and accept one submission. Block duplicate taps until feedback settles. Use a safe categorical error or `unknown`. A retry retains the question ID, records the next attempt and cannot erase the first. Release only after success, explicit exit or supported skip. Never manufacture a success to get past a difficult item.
4. Keep unscored predictions and arbitrary writing out of answer telemetry. For a multi-part explanation judge the whole required response once. Show rationale after the decision. Move the next item within the objective’s range according to pace. Seeded challenges stay fixed.
5. Preserve practice resume by position using the host. Store sequence seed and slot IDs only if required and approved by the existing persistence contract. Do not promise exact draft restoration. Reopening teaching starts a fresh example. On exit stop timers, motion and speech.

### Finishing early needs a small change to the shared round

`finishEarly` is a proposed setting. Today [useSkillRound](../../src/skills/kit/round/useSkillRound.ts) plays a fixed number of questions and scores against that number. Add the rule from [Finish early](teaching-guide.md#finish-early) there once, for every skill to use.

- Read the CSV column `Slot 4`. Only `repeat` permits author opt-in. Require both `finishEarly === true` and `slot4Role === "repeat"` on the reviewed bank variant. Require the fourth action to be covered by clean evidence in 1–3. Missing metadata, a protected step or a changed variant defaults to five.
- After case 3 settles, persist the selected IDs and sequence [1,2,3,5] or [1,2,3,4,5] atomically with the next position. On the short path show 4/4 for case 5. Use the actual length for rewards and accuracy. Never log a submission, success or review for an omitted case.
- Use the clean-answer record that already drives `pace`. A hint, in-question walkthrough or wrong first try means the full five. Neutral instruction replay and the unscored introduction are exempt.
- Never shorten a practice, a group race or a seeded round.
- Resuming a round keeps the length already decided.
- Leave it off for every existing skill. Test 3 clean, 2 clean, a hint on question 2, resume at question 4, and a miss on the last question.

### Core and extra

Give each lesson a core or extra mark. The next lesson Koda suggests is always the next core one. Extras appear in the unit as a choice, without a lock and without counting against finishing the unit. No core activity may require an extra lesson. M19 practice alone draws from its six optional lessons.

Offer the [three pace settings](../GRADE_2_SKILL_PLAN.md#pick-a-pace) in family settings. Default to Standard. Store the preference per learner. Today fills available slots with due returns first, then core work across chosen subjects. Count each distinct activity once, including reviews. Resume unfinished work before adding anything. Check a midweek pace change, a missed day and a week full of reviews. Preserve progress and allow manual study beyond suggestions.

## Scoring issues to settle before release

**Listening access.** The [round hook](../../src/skills/kit/round/useSkillRound.ts) excludes `audio_replay` from its assisted flag, while [the tracker](../../src/lib/learning/tracker.ts) increments supports on a support call and [learning totals](../../src/lib/learning/learningLog.ts) use zero supports for first-try credit. For Grade 2, route neutral playback through a dedicated access action using the speech SDK without calling instructional support. Preserve actual hints, walkthroughs and reveals as support. Reading the protected passage changes the activity to listening. Verify that the UI, event, local fold and [server rollup](../../server/app/services/rollup.py) agree before release. Avoid changing legacy event semantics globally.

### Grade 2 mastery

This is a proposed Grade 2 rule. Keep [masteryFrom](../../src/lib/learning/mastery.ts) as the baseline (at least eight first attempts, 85% unaided accuracy, one completion and two distinct practice days). For each Grade 2 concept show **Mastered** only if the baseline passes, the latest eligible delayed application passed independently and no critical error remains open. Otherwise show **Keep practicing** after completion. Preserve completion, rewards, access, older grades and human observations.

1. Store the concept, stable attempt ID, learner day, case fingerprint, application flag, support, first result and optional observed error code in the existing event flow. A delayed application must be unseen and attempted on a later calendar day than the first lesson. A later failed or assisted application invalidates a prior pass until a fresh independent pass on a subsequent day. Retries, previews, recycled cases and mixed practice cannot establish this evidence. Missing history means pending.
2. Authors specify observable critical errors and their matching checks. For M07.03, leaving the new rod unplaced on two distinct submitted sums opens an exchange error. A typed total alone cannot diagnose it. Clear it after two fresh independent correct exchanges on distinct later days, including a successful delayed application. A recurrence restarts the clearing count.
3. Use [review](../../src/lib/learning/review.ts) and [Today](../../src/curriculum/dailyLessons.ts). Prioritize a missed application through the existing mistake return on the next study day, respecting review settings. Request fresh evidence at the next due visit for missing or assisted checks. Keep the normal interval calculation and separate practice totals. No second scheduler.
4. Verify the browser and server compute identical results after deduplication and chronological replay, including offline events arriving out of order. Monday 4/4 and Tuesday 3/4 with a missed final gives 7/8 (87.5%) but stays pending. A fresh independent pass Wednesday gives 8/9 and qualifies if no critical error remains. Never treat a same-day retry as delayed evidence.

**Privacy.** Respect [event fields](../../src/lib/learning/events.ts). Use only safe tokens, counts and authored IDs for `given` and `expected`. No names, child-written sentences, microphone data or unreviewed text in logs, feedback telemetry or exception messages. Keep preview traffic isolated.

## Screen and art brief

| Area | Phone | Wider screen |
|---|---|---|
| Navigation | Existing header, progress such as 2/5, sound, exit | Show subject and grade without duplicate bars |
| Prompt | One short task at 22–26 CSS px. Listen stays visible. | 28–34 px, aligned to the work area |
| Evidence | Show only the model, passage or controls needed now | Keep evidence on the left and the editable work on the right |
| Answer | Touch targets at least 48 px with 8 px gaps. For dense calendars open a focused week. | Same focus order, keyboard navigation and Undo |
| Footer | Stable Help, Undo and Check above safe area. Preserve space for feedback. | Keep controls near the active work |

Use ink `#1B2851`, white, pale blue `#D9F3FF`, mint `#DCF8EA`, lavender `#EEE9FF` and purple `#5E40BC`. No yellow panels. Keep [Koda’s 3D pictures](../../src/skills/kit/early/Picture.tsx) for familiar objects. Keep rulers, paths, letter tiles, graph axes and input live. Never bake labels into pictures. Use matching size and visual weight for alternatives. No answer glows, solved ghost positions, suggestive filenames or preselected correct answers. Use a brief 180–300 ms transition for an exchange or placement. Provide static before/after views with reduced motion.

Use [skill localization](../../src/skills/kit/i18n.ts), including lesson copy, category, steps, units, controls, explanations, aria labels, worksheets and both voice inventories. Format full phrases in each language. Test Khmer line height at 1.6 or greater and avoid clipping combining marks. Include shared recordings by reference only. Check visibility at 320×568, 390×844, 844×390, 768×1024 and enlarged text, with a virtual keyboard and no network.

## Acceptance checklist for CI and review

- [ ] Every confirmed lesson reference resolves once. Local levels, ages, bilingual keys, practice flags, course order, subject defaults and grade picker agree. Existing same-name skills still resolve correctly.
- [ ] Exhaust small domains and sample larger generators with reproducible seeds. Check every model and answer, all valid alternatives, repair solvability, exhausted banks and boundary inputs. No demonstration repeats as a scored question.
- [ ] Exercise clean, wrong, edited, hinted, interrupted and resumed work. Confirm replay alone remains independent. No stale timers advance questions. A first miss followed by success stays a first miss.
- [ ] Run [kit contract and activity smoke coverage](../../src/skills/kit/testing/), subject behavior drivers, curriculum resolution, review ladder, learner isolation, server parity and offline checks in CI. Include evidence for each pilot below. These checks have not been run as part of this plan.
- [ ] Print a fresh page with one worked example, independent work, a repair and a changed application. Answer key is separate. No required color or internet. A paper return is not automatic mastery.
- [ ] Review source accuracy, cultural framing, narration and on-device layout with the relevant educators. Observe a delayed attempt before expanding the design. Keep publication scope explicit.
