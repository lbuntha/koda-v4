---
name: koda-learning-kit
description: Build or review Koda lessons and activities, including the counting kit, age, Together, practice, voice, worksheets, cross-grade progression, adaptive rounds, mistake recovery and mastery.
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

## Connect lessons across grades

Use paths relative to the repository root. Read the requested grade's plan and the actual lesson data first. For Grade 2 use `docs/grade2/lesson-map.csv`, `teaching-guide.md`, `build-guide.md` and the relevant subject guide in that folder. Check the live implementation before treating a planned feature as available.

1. Identify what the child must **do** to demonstrate the objective. Find the closest simpler task in the previous grade's `lessons.json`. Record the current lesson ID, earlier lesson ID, observable difficulty and a fresh check for the return. Leave unmatched skills unmapped.
2. Check the skill family and `EASIER` in `src/curriculum/ladder.ts`. Under the higher grade, each key is a lower-grade lesson ID and its value lists higher-grade IDs separated by spaces. Verify both ends in the course and avoid duplicate targets. Keep optional warm-ups out of mandatory `requires`. Preserve direct grade entry and existing progress keys.
3. Trace `nextCourseLesson` in `src/App.tsx` and `src/components/LearnPage.tsx`. It offers the next visible course after all teaching lessons are complete. Mixed practice is excluded. Check draft visibility before promising access.
4. Trace `needsEasier` and `easierLesson` through `src/skills/host/SkillHost.tsx`. Two consecutive eligible rounds on the same lesson below `STRUGGLING_ACCURACY` can offer the mapped warm-up. One wrong answer is insufficient. Keep the return tied to the active learner and original lesson. The current return map lasts for this visit only.

### Teach from observable work

Keep a wrong first attempt in the record. Preserve the child's work for a retry and give one useful cue when help is requested or due. A successful correction can finish the question. Check independent understanding on a fresh example.

For Grade 2 M07.03, inspect the work for 47 + 38 before interpreting a typed 75.

| Evidence | Teaching response |
|---|---|
| Ten loose ones are still unbundled | Invite the child to group ten. |
| A bundled rod is still in the tray | Ask where the new ten belongs. |
| Eight tens and five ones are placed correctly | Ask the child to compare the digits with the mat. |
| Only a typed total is available | Keep the cause unknown. Offer the mat. |

These cues guide lesson design. The shared ladder selects a refresher by lesson ID. Error-specific routing, automatic placement from prior-grade mastery and cross-session returns require separate engine support. When implementing those features, extend existing recommendation, tracker and review code in `src/lib/learning/`. Keep completion, first-try accuracy and later recall distinct. Preserve learner isolation, offline replay and existing grades.

### Grade 2 round decisions

- Give the child a meaningful action such as entering digits, marking evidence, running a trial or building a purchase. Keep directions short, voice on by default with mute and replay, and corrective help quiet. Protect assessed reading and spelling targets. Reuse global artwork where it helps. Keep diagrams accurate and answers hidden.
- Check `src/skills/kit/round/useSkillRound.ts` and the activity calling it. Enable `finishEarly` only for an approved repeat in slot 4. After three clean answers, serve case 5 as the fourth displayed question. Preserve essential steps such as a second prediction or finding every valid pair. Keep practice, seeded rounds and races full length. The current hook also excludes resumable rounds.
- Keep independent Grade 2 practice at eight items. Use fresh cases and preserve the final transfer. Check scoring in `src/lib/learning/mastery.ts` and scheduling in `review.ts` before claiming mastery. A plan or a completed round alone cannot establish delayed recall.
- Review a direct entrant, an existing learner, a struggling learner returning from a warm-up and a learner without access to the earlier course. Check that previews, group play and practice cannot trigger a cross-grade detour. Report which paths were actually exercised.

## Finish

Respect the owner's execution limits. When local suites are excluded, use permitted static checks and report any runtime checks left unverified.

Scoped vitest for the skill + kit, `tsc` (check the exit code: 134 means it
crashed — rerun with `NODE_OPTIONS=--max-old-space-size=4096`), check in the
app at phone width, then list the new voice lines for the owner to record.
