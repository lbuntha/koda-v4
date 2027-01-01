# Grade 3 engineering and design guide

[Year plan](../GRADE_3_SKILL_PLAN.md) · [Pilot cases](pilots.md) · [Art list](art.md) · [Learning kit](../../.agents/skills/koda-learning-kit/SKILL.md)

## Visual design

Start every unit with the question “What should the child be able to see that is hard to imagine from the words?” Build that relationship into the scene. Use consistent soft 3D materials, older-child proportions, metric scales, calm backgrounds, high contrast and no yellow panels. Reuse [global renders](../../src/skills/kit/early/Picture.tsx) where their shape, orientation and count fit. Each unit gets a recognizable object as its icon. Avoid generic stars.

- Use a single 3D render for identification, matched angles for inspection and a live 3D scene only when continuous movement changes what can be learned. Examples include unfolding a net, changing a light angle and opening a rock section. Keep a flat, labelled alternative for every action. A missing model must never block an answer.
- Prototype at 360 × 740 and 390 × 844. Show a short prompt, scene, then the active response and reachable Check. Provide an expandable full view, reset camera, step rotation, undo and 48 px targets. Avoid pinch-only controls. At desktop width keep the model and work area adjacent. Preserve focus and camera when switching views.
- One case supplies object counts, units, labels, lighting, motion, answer key and print geometry. Test an empty, typical and maximum case in both languages. Freeze moving objects during counting. Use orthographic views for measurement and north-up maps. Preserve perspective only in the inspection view. Show occluded objects through layers or a cutaway.
- Do a blind review with the prompt hidden. Remove answer-only highlights, prefilled results, suggestive animation, signed scale errors and unique styling of correct choices. When decoding or inference is assessed, keep revealing props behind a post-response reveal. Never conceal information required to solve the task. Accessible descriptions convey the same evidence.
- Proposed performance targets for pilots are under 400 KB for the first scene preview and under 2 MB of optional assets per active scene. Load on demand, cache the still, release resources on exit and respect reduced motion. Measure on an inexpensive Android phone before committing to live rendering. Reuse existing rendering tools before adding dependencies.

## New features to implement

These are proposals. Check the existing kit first. Keep lesson logic out of the global player.

|Feature|Child interaction|Acceptance condition|
|---|---|---|
|Linked representations|Tap a visible group to locate it in a diagram or column|Changing view preserves selections and leaves unsolved entries blank|
|Math working space|Write intermediate values, regroup or sketch, undo a move|A valid alternate method can pass. Freehand marks stay ungraded|
|Evidence pins|Select a sentence, map point or row and attach it to a claim|Evaluate stable evidence IDs and all accepted combinations, independent of display order|
|Draft comparison|Keep version one, edit a copy, compare one revision|Restoring the original never destroys the newer draft. Do not mark prose correct by length|
|Experiment notebook|Save prediction, controls, run, measurements and revised prediction|Reject a confounded comparison while retaining records. A wrong forecast carries no penalty|
|Map layers|Compare dates or water levels at a common scale|Route validity uses the selected layer, legal edges and stated cost|
|Budget tray|Move notes into purchases, change and protected savings|Accept every legal combination. Prevent spending a note twice|
|Reflection and portfolio|Choose a work sample and explain a change|Private per learner, optional, deletable, offline capable. Never send free text to analytics|

## Response contract for the developer sheet

|Input|Evidence and retry|
|---|---|
|build|Validate the model’s relationships or totals. Compare semantic groups rather than drag coordinates. Retain partial work|
|entry|Use an editable number, word or sentence. Normalize Khmer digits ០–៩, separators and equivalent units where permitted. Preserve leading zeros for codes and spelling distinctions for English|
|order|Check the required precedence relationships. Accept all permitted orders. Offer move up and down|
|evidence|Select a claim and cite the supporting details. Distractors must be plausible. Give separate feedback for claim and support|
|compose|Plan and draft, then revise a specific criterion. End with the three self-checks in the sheet, for the child alone or with a parent. Never mark them. Track submission separately from demonstrated quality|
|trial|Record the changed variable, matched controls, observations and fresh prediction. Grade fair testing and evidence use|
|mixed|Eight fresh independent items. Cover four core goals once each, revisit two in a changed form, integrate two goals, then serve the listed challenge. Never require an extension|

## Code boundaries

Create skill folders under `src/skills/grade3-{math,english,science,community}`. Mirror the matching Grade 2 index, manifest, lesson catalog, locale and voice inventory conventions. Keep each generator deterministic when seeded. The following interface illustrates new local state, not an installed API.

```ts
type Phase = 'inspect' | 'predict' | 'work' | 'check' | 'revise' | 'transfer'
type Attempt = {
  caseId: string
  phase: Phase
  answerIds: string[]
  evidenceIds: string[]
  assisted: boolean
}
type Judgement =
  | { status: 'retry', cue: string }
  | { status: 'verified' }
  | { status: 'submitted', rubricId: string }
```

1. Implement pure generate, transition and judge functions. Separate the answer key from the view model. Use one seeded case for model, print and scorer. Build at least five distinct cases per objective plus a disjoint practice pool. Reject repeats by content signature across model, lesson and practice. Test alternative solutions and ambiguous records.
2. Reuse [SkillRound](../../src/skills/kit/round/useSkillRound.ts), `useTogether`, `adaptRange`, `preferInterests` and `isPractice`. Wire pacing in `nextQuestion`. Keep seeds fixed. Offer teaching help on request or idle. For a wrong answer stay on the item, preserve the first attempt and offer one cue. An invalid move receives only standard error feedback. Never infer a specific misconception from a bare wrong number.
3. Five-item lessons use entry, supported variation, independent variation, repair or repeat, then a fresh application. Default to full length. Allow `finishEarly` only on explicitly reviewed repeat slots after three clean responses. Protect the application. Exclude practice, races, seeded and resumable paths. Two-item writing or investigation rounds each contain a complete task and a fresh shorter application. Never skip a second prediction or revision.
4. For practice disable demonstrations, hints, Together and corrective leading cues. Preserve accessibility options. A self-rated submission cannot produce an automatic mastery success. If the current scoring model only accepts binary outcomes, score a separate verifiable evidence task and store the writing separately until rubric support exists.
5. Inspect [ladder](../../src/curriculum/ladder.ts) and [learning state](../../src/lib/learning/). The CSV contains entry candidates only. Observe the specific difficulty in the unit pilot. Verify the earlier objective before adding a lower-ID → higher-ID mapping. No mandatory `requires`. Follow the existing two eligible struggling rounds rule. Check direct entry, unavailable Grade 2, active learner isolation and same-visit return. Keep previews, group play and practice out of detours.
6. Store local drafts under learner, skill, lesson, case and schema version. Persist minimal structured work. Confirm before discarding, clear on learner deletion, isolate guest profiles and keep drafts out of completion events. Treat cross-device sync and cross-session warm-up returns as separate work.
7. Use plain written directions with optional Listen, mute and replay. Respect saved voice preferences. Localize UI, coaching, hints, instructions and worksheets in natural English and Khmer for Math, Science and World. English Builders has no Khmer at all. Never speak or translate the assessed answer. Inventory fixed lines in `internal/voiceLines.ts`, reuse common number clips and route missing recordings to owner review. Generate no audio.
8. Register only honored standard switches, print via `worksheet: { build, prompt, printed, method, figure }`, and supply still frames and blank tables. Add draft registration, course entries, subject discovery and approved links. Regenerate the seed with `npm run skills:seed` during implementation. Confirm the visible next-course path with existing progress.
9. In CI cover locale completeness, generated cases, missing assets, incorrect retries, fresh transfer, practice isolation, offline resume, data deletion and progress parity. Review printed pages, keyboard and touch, Khmer wrapping, muted play and 3D fallback manually. Keep runtime work and suites off the Mac unless authorized.
