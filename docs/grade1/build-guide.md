# Grade 1 implementation and design handoff

[Curriculum](../GRADE_1_SKILL_PLAN.md) · [435 planning rows](lesson-map.csv) · [Teaching guide](teaching-guide.md) · [Try the input sketch](input-preview.html) · [M1](math-step-1.md) · [M2](math-step-2.md)

**Scope** — These files specify a proposed build. The four screens in the HTML file are disposable, silent interaction sketches. Open the file locally in the checked-out repository so its relative artwork paths resolve. No install, login or network is needed. The sketch does not use Koda scoring, speech, storage or navigation.

## First pull request

Build one vertical slice in draft, **Math Builders · Grade 1 · m01-03 and m01-04**. Show two path directions, child-entered numbers, editable attempts, a worked example, feedback, a fresh example and a recording list. Open it through Learn and Studio. Verify both grades with the same display name. Then finish M1 and its practice. Next prototype one example in each other subject before multiplying the content. Follow the [curriculum build order](../GRADE_1_SKILL_PLAN.md#build-order) for full units.

1. Filter the sheet by unit. Inspect the suggested reference and any other existing activity. Mark each row reuse, adapt or new. Keep the final reference blank until it resolves to a real lesson. Record the actual concept key, dependencies and driver cases in the unit’s build notes using the [project template](../SKILL_BUILD_TEMPLATE.md).
2. Preserve an equivalent existing concept key and learner progress when reusing. Keep a single owner for a lesson. If the old lesson fits another age, extract a shared pure helper or board and configure a Grade 1 activity. Do not import another skill’s private entry point, renumber existing lessons or create duplicate proof of mastery.
3. The sheet’s ID and order are planning references. Assign contiguous local levels to the actual new entries. A reused entry keeps its persistent ID. Never derive save keys from a translated label, array position, random seed or display name. Keep practice in a separate course unit and use existing taught concepts.
4. Check the entry independently from the previous grade. Avoid hard prerequisites across subjects. An optional review, disabled microphone, unsupported handwriting, missing Book, or an unscored writing activity must never become a lock.

## Registration and data

Use these **exact** display names and numeric grade in the planned manifest fragments. The proposed IDs distinguish the same names in Kindergarten. They are new IDs, subject to a collision check at implementation.

```json
[
  {"id":"grade1-math","name":"Math Builders","grade":1,"status":"draft"},
  {"id":"grade1-english","name":"English Builders","grade":1,"status":"draft"},
  {"id":"grade1-science","name":"Science Explorers","grade":1,"status":"draft"},
  {"id":"grade1-community","name":"World Explorers","grade":1,"status":"draft"}
]
```

Use [SkillManifest and Lesson](../../src/skills/types.ts) for required fields. The main plan lists subject and audience categories. Keep English content and `audience.ages: [6,7]`. Include lesson-level placement because the [browsing code](../../src/curriculum/index.ts) also reads curriculum tags. Example authoring fragment for M1 after the first two entries exist:

```json
{
  "id":"m01-03", "title":"Count on across a ten",
  "concept":"Count forward one step", "conceptKey":"g1-next-number",
  "ageBand":[6,7], "curricula":{"KH":"G1"}, "requires":[],
  "activity":"grade1-math/path",
  "params":{
    "level":3,
    "question":{"mode":"next","min":0,"max":99,"questionsPerRound":3},
    "play":{"audioPrompt":"What number comes next?","targetObjective":"Enter the next number across a ten."}
  }
}
```

The sample key and activity are proposals. Complete the lesson with the project’s teaching metadata, feedback, icon, difficulty and validated example bank. Use `grade1-math/path` only after registering the local `path` activity. Check that crossing 99 gives 100 when max refers to a start. Keep targets within the lesson’s declared range.

| Location | Implementation decision |
|---|---|
| `src/skills/<id>/` | Start with manifest.json, lessons.json, index.ts, locales/en.json, questions.ts, an activity component and a scoped stylesheet. Use [Math Builders registration](../../src/skills/kindergarten-math/index.ts) as the shape. Keep generators and judges pure. |
| [Registry](../../src/skills/registry.ts) and [course](../../src/curriculum/course.json) | Register each new ID once. Keep descriptions eager and code lazy. Allocate free unit numbers from the current checkout. Resolve every lesson ref and dependency before release. |
| [Subject defaults](../../src/lib/subjects.ts) and [server defaults](../../server/app/system_defaults.py) | Assign math, english, science and social-studies by ID. Preserve custom assignments. Regenerate defaults using [the seed script](../../scripts/generate-skill-seed.mjs) and review the diff. |
| [Offline configuration](../../vite.config.ts) | Add cover paths where required. Verify new artwork and lazy modules offline with other grades disabled. |
| Voice and art | Follow [English registration](../../src/skills/kindergarten-english/index.ts). Use default English speech and export exact unique lines including generated prompts, controls and help. Classify shared lines separately. No generated audio. |

## Screen specification

Use the existing Koda round chrome. One question, one working area, one answer surface. The following dimensions are design targets in CSS pixels. Match the host text scale and theme when possible.

| Area | Phone portrait | Tablet and wider screens |
|---|---|---|
| Header | Existing back, progress, sound and exit. Keep the skill name and grade distinguishable. | Same controls, no duplicate header. |
| Prompt | 22–26 px, short sentence, Listen visible. Allow wrapping and zoom. | 28–34 px, left aligned with the board. |
| Scene | About 150–220 px high. Keep all relevant objects visible. | Give the model about half the space and put input beside it. |
| Child response | At least 48×48 px touch targets, 8 px separation. Large numerals or letters. | Same reading order and focus order. Avoid giant stretched keys. |
| Footer | Undo, Clear and Check above the safe area. Check disabled until a meaningful input exists. | Keep action positions stable during feedback. |

Use deep ink `#1B2851`, white cards, pale blue `#D9F3FF`, mint `#DCF8EA`, lavender `#EEE9FF`, purple action `#5E40BC`. No yellow panels. Use text, shape and icons together. Use the shared [Picture](../../src/skills/kit/early/Picture.tsx) with frog, seedling, gate, tree-small, sponge and cloth. Use the global art catalog next. Render new objects with the shared 3D workflow. Keep map edges, editable digits and graph axes as live controls.

Move a piece only in response to the child or during a demonstration. Use a short 180–300 ms transition for placement. Slow science outcomes enough to compare both results and provide a replay. With reduced motion show labeled before and after states. Avoid idle bouncing, prefilled solutions, correct-option glows, answer-length slots and labels that read the solution aloud. At 320×568 allow vertical scrolling if needed. Check portrait 390×844, landscape 844×390, tablet 768×1024 and text zoom. The keyboard must never cover the current answer.

## Child input and grading

The response column describes what the child produces. A number in the scored-items column means independent questions per round. A zero identifies a human-observed task.

| Sheet response | Build | Judge |
|---|---|---|
| number | Full 0–9 keypad, backspace, hardware digits and visible draft. Allow a typed zero. | Compare an explicit number on Check. Do not score each digit. |
| equation-or-claim | Move operands and signs or assemble a claim with evidence tiles. | Evaluate both sides with permitted operators or match authored claim/evidence pairs. Never execute entered text. |
| build | Compose, exchange, order or group objects and letters. Offer tap piece then tap destination. | Validate the stated constraint, including equivalent answers. For M2.02 require fewer than ten singles. For M2.08 accept alternate decompositions. |
| evidence | Mark a diagram, word, sentence or spoken choice supporting a prompt. | Use stable evidence IDs independent of shuffled order. Verify that all defensible responses count. |
| record | Mark an observation, measure, tally or arrange dated events. | Compare with the actual visible data, including ties and legitimate equivalent orders. |
| predict-test | Commit a prediction, run the model, record the result and predict on a new setup. | The first prediction and test are unscored. Submit only the fresh prediction before revealing its result. |
| draw | Trace adjacent map cells, mark a direction or make a free sketch. Provide tap waypoints. | Validate graph edges and destination or snap to allowed directions. Free drawings receive human feedback only. |
| write, read-aloud, retell | Pencil, editable tiles, optional text or a spoken response to a person. No required recording or upload. | Use the rubric below. For a closed spelling task, a separate verified letter-tile challenge can produce objective evidence. |
| mixed | Five different taught objectives. Rotate omitted ones first on return. | Practice without demonstrations or solution hints. Substitute checkable companion tasks for open prompts. Keep mixed totals separate from individual mastery. |

**Observation rubric** — Record as an adult observation only when available. Can the child communicate the idea, support it with an appropriate detail, and revise or reread independently? Distinguish independently, with support and not observed. Keep these tasks outside the automatically scored loop. If the host requires a scored activity for completion, pair the invitation with a closed companion such as ordering two events, selecting a relevant reason or correcting a capital. Label the evidence by that narrow skill. Never award writing or reading fluency mastery for pressing Done.

## Code contracts for the first four examples

Use [useSkillRound](../../src/skills/kit/round/useSkillRound.ts) for deliberate submissions. [useEarlyRound](../../src/skills/kit/early/useEarlyRound.ts) already supports demonstrations and investigation but includes automatic coaching. Reuse it only when those behaviors suit the objective. Prevent idle reveals during composing, predicting or assessment. Keep changes opt-in for earlier grades.

```ts
// Proposed pure helpers for the Grade 1 adapters. Inputs come from validated items.
type PathItem = { id: string; start: number; step: -1 | 1 }
function judgePath(q: PathItem, draft: string) {
  if (!/^[0-9]{1,3}$/.test(draft)) return null
  const expected = q.start + q.step
  if (expected < 0 || expected > 120) throw new RangeError("Invalid path")
  return { correct: Number(draft) === expected, expected: String(expected) }
}

function reaches(path: number[], start: number, goal: number,
                 edges: ReadonlyMap<number, ReadonlySet<number>>) {
  return path[0] === start && path.at(-1) === goal &&
    path.slice(1).every((cell, i) => edges.get(path[i])?.has(cell) === true)
}

function matchesTiles(tiles: readonly string[], accepted: readonly string[]) {
  const word = tiles.join("").normalize("NFC").toLowerCase()
  return accepted.includes(word)
}

type Trial = { phase: "guess" | "try" | "observe" | "transfer"; itemId: string }
function isScored(t: Trial, originalId: string) {
  return t.phase === "transfer" && t.itemId !== originalId
}
```

- **Math Builders** — Keep the draft local to the question. Cap the keypad at three digits throughout M1. Backspace and Undo never call submit. On explicit Check, guard against duplicate clicks and pending feedback, then call `round.submit({ ...result, title: result.correct ? "You did it!" : "Try again." })` only for a non-null result. Advance once after correct feedback. Preserve the target after a mistake. Clear the draft when question ID changes.
- **English Builders** — Start with E2.02. Speak “Build the word hat.” Offer reusable letters including plausible alternatives. Keep the illustration hidden until after the answer. Compare constructed letters, not tile IDs. Contrast this with E3.03, where sh is one sound tile. A printed word can be read aloud in listening mode only. Never store raw typed sentences in telemetry.
- **Science Explorers** — Start with S3.04. Hold the cart, level surface, initial position and push duration constant. Change only push strength. Store prediction separately from outcome. Play the chosen trial, let the child compare distances and change the starting example for transfer. Bind the diagram, spoken explanation and judge to the same result data. The preview’s bar movement illustrates the controls only. Validate production outcomes before shipping.
- **World Explorers** — Start with C1.06. Build a graph from the same map used for rendering. Exclude closed edges in both directions, validate reachability at authoring time and start the path at the child’s current square. Allow backtracking. Accept all valid routes unless the spoken goal explicitly asks for the shortest path. Never render a suggested route before the attempt.

Use [the mixer](../../src/skills/kit/early/mixer.ts) with stable item IDs. Memoize a selected question by round and index so rerenders, repeated speech and dragging do not consume more examples. Use the existing support reporting for hints. A replay of directions is different from revealing a target. Keep first-attempt evidence separate. Teaching normally restarts on reopening. Practice resumes by position. Do not promise restoration of free text, a map path or the exact unfinished prompt.

## Release checks for the builder

Run suites away from the Mac. Use [the project validation matrix](../SKILL_DEVELOPMENT.md#11-validation-matrix), [fake Koda and activity drivers](../../src/skills/kit/testing) and subject-specific tests. The checks below are planned, not executed.

| Case | Expected result |
|---|---|
| Same display name across grades | Grade 1 opens the correct ID, age and progress. Kindergarten remains independently playable. |
| 29 → 30 | Typing 3 creates no attempt. Undo and re-entry work. Two rapid Check taps create one result. Blank is distinct from zero. |
| New spellings | Letter order matters. A shuffled tray still accepts the same spelling. Missing speech cannot count as a miss. |
| Failed first prediction | No penalty. Trial reflects the actual choice. Only a different independent prediction scores. |
| Two paths and a closure | Both legal routes succeed. Diagonal jumps, blocked edges and an unreachable authored destination fail validation. |
| Review and assisted work | A hint retains its support flag. A fresh item appears after assistance. No individual mastery is inferred from a mixed score. |
| Phone, offline and accessibility | Test tap-only, physical keyboard, voice replay, reduced motion, text zoom, no missing art and no clipped Check button. |
| Human review | Confirm sample facts, source permissions, local examples, spoken phonemes and graphic accuracy. Observe a child using the screen with no adult cue and repeat with a changed example on another day. |

Before enabling a unit, record the actual lesson IDs, sample screenshots, recording inventory, unresolved issues and which checks passed. Keep the release in draft until review.
