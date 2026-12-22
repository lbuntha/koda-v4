---
name: koda-learning-kit
description: Use when building a new Koda skill (src/skills/<id>), adding lessons or activities to one, or when the owner asks to review an existing skill against the counting kit (age per lesson, together, practice, voice, worksheets).
---

# Koda learning kit

Counting (`src/skills/counting`) is the reference skill. Every skill for
pre-K to grade 6 gets the same teaching tools from `src/skills/kit`, so a new
skill only draws its own pictures. Koda is after-school practice that
complements school: teach the school method, then let the child practise.

Plan before building (share the plan, wait for OK). Full background:
`docs/LEARN_TOGETHER_PLAN.md`.

## Checklist for a new skill or a review

| # | Check | Where / how |
|---|---|---|
| 1 | **Age per lesson.** Each lesson's `ageBand` matches when schools teach it (Cambodia, UK, US). Write a table: lesson, age, fits?, reason. Change a band only after the owner agrees. | lesson data |
| 2 | **Screen fits the age.** 4–6: one big thing at a time, 48px+ targets, voice first. 6–8: one short written step plus voice. Grades 3–6: short written steps, clear maths words. | activity |
| 3 | **Wording.** Short, plain, teacher-like. One idea per line. No "Great job!!!" walls. Khmer natural, not literal. Every new string in en + km. | `locales/en.json`, `km.json` |
| 3b | **Standard features and settings.** `manifest.json` lists the shared ones under `"standard": { "features": [...], "settings": [...] }` and keeps only its own in `features` / `settingsSchema`. One definition: `kit/standard/standard.json`. List only switches the skill really honours (e.g. `learn_together` only if it draws together steps). After editing, run `npm run skills:seed`. | `manifest.json` |
| 4 | **Uses SkillRound + useSkillRound.** 2–5 questions per lesson. Wrong answer stays on the question. | `kit/chrome/SkillRound` |
| 5 | **Practice skips teaching.** `isPractice(lesson)` → no guide, no together, no examples. | `kit/practice` |
| 6 | **Together** wherever an answer can be wrong (see below). | `kit/round/useTogether` |
| 7 | **Adapts.** `buildQuestion(setup & { pace?: Pace }, index)`; `nextQuestion: (i, pace) => buildQuestion({ ...setup, pace }, i)`; narrow ranges with `adaptRange(range, setup.pace, Boolean(setup.seed))`. Never use buildQuestion's 3rd arg — worksheets own it. | `kit/round/pace` |
| 8 | **Interests.** Objects carry `interests?: Interest[]`; pick with `preferInterests(items, a => a.interests)`. | `kit/round/interests` |
| 9 | **Mastery meter** comes free from SkillRound when the lesson has a `conceptKey`. | — |
| 10 | **Voice script.** Every spoken sentence is a fixed line listed in the skill's `internal/voiceLines.ts`. Numbers and shared words come from common voices (`src/voice/common`). The owner records every clip by hand in Voice Studio — never generate audio, never call Gemini/TTS. | `voiceLines.ts` |
| 11 | **Worksheet.** Activity exports `printedFor`, `methodFor`, `figureFor` and registers `worksheet: { build, prompt, printed, method, figure }`. The worked example prints as "Do this one together" automatically. | skill `index.ts` |
| 12 | **Art, not emoji.** SVG art ids; no yellow; shared UI + theme tokens. | — |
| 13 | **Placement** works with no extra code: the skill page offers "Find your start" when the path has 4+ teaching lessons. | `components/learn/PlacementCheck` |
| 14 | **Help stays quiet, like counting.** Koda speaks only when the child is stuck (the idle clock) or taps Hint. At most one `guide.stumbled()` per activity, for its main mistake. A move that isn't allowed gets `playChrome(koda, "error")` and nothing else: no "Not yet" message box, no `useNudge`. | activity |

## Adding "together" to an activity

```tsx
const together = useTogether({
  questionId: question.id,
  order: question.items.map((_, i) => i),          // what the child taps, in order
  useSupport: round.useSupport,
  sayStart: () => koda.speech.say(tc("x.together.start")),
  sayStep: (n) => koda.speech.say(numberWord(n)),   // common-voice words
  sayDone: () => koda.speech.say(tc("x.together.done", { total })),
});
// draw: item i glows when together.glowing === i (TOGETHER_RING), others TOGETHER_WAITING,
// tapped ones keep their number; show <TogetherCue /> while together.active.
// Disable Check / choices while together.active && !together.done.
<SkillRound ... together={practising ? undefined : { label: tc("together.label"), start: together.start }} />
```

Rules: Koda walks the method, the child does the taps, and Koda **never says
the answer** for a choice the child must still make. Each step's spoken line
must be recordable (fixed sentence + common number word). Counted as teaching
method `together`, so the parent report's "After Koda's help" includes it and
the question returns in review.

## Finish

Scoped vitest for the skill + kit, `tsc` (check the exit code: 134 means it
crashed — rerun with `NODE_OPTIONS=--max-old-space-size=4096`), check in the
app at phone width, then list the new voice lines for the owner to record.
