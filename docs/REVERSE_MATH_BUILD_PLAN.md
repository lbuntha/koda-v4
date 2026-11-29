# Reverse Math — build plan

> Status: **built 2026-11-29, draft.** All 51 lessons (Grades 1–6) on two activities,
> 143 skill tests, checked in the app at 390px light + dark. Voice clips not recorded yet
> (`npm run voice:plan -- --skill reverse-math`, then `voice:record -- --provider openai`).
> Worksheets not built.

## Release scope

- **ID / name / ages:** `reverse-math` / **Reverse Math** / ages 6–12, Cambodian
  Grades 1–6 (`curricula.KH: "G1"…"G6"`). It is a *graded* skill, so the Grade picker
  from 1dcc310 shows Grade 1–6 buttons and each grade is its own path.
- **Tagline:** "Start at the end and work back."
- **Learner outcome:** given the result of one to four operations, the child finds the
  starting number by undoing each step with its inverse, last step first, and checks
  the answer by running it forward again. By age 12 they solve `3x + 5 = 26` and
  `(x + 4) × 3 = 27` the same way and see that solving an equation is just running
  the machine backwards.
- **How it differs from Cross Math:** Cross Math is grid logic, where several sums share
  cells. Reverse Math is about **order and inverse**: a chain of steps, undone one at a
  time. It never shows a grid.
- **Prerequisites (manifest `requires`):** `missing-addend` (addition/subtraction),
  `missing-factor-finder` (division). Only Grade 3+ lessons depend on the second one.
  Grade 1 lessons require nothing outside the skill, so a new six-year-old can start
  on day one.
- **Random and comprehensive:** every lesson is a **spec**, not a fixed list. Each play
  generates fresh numbers from a seeded chain generator (§Generator). No two plays of
  the same lesson match, and every lesson's range and operation mix is pinned so the
  whole Grade 1–6 path is covered with no gaps.
- **Deferred (not in this release):** negative numbers, inequalities, equations with the
  unknown on both sides, and per-story voice recordings (generated stories can't be
  pre-recorded; see §Voice).
- **Closest reference engines:** `src/skills/kit/example/ExampleActivity.tsx` (contract),
  `src/skills/cross-math/activities/CrossMath.tsx` (seeded generator + `buildQuestion`
  pattern), `addition/internal/data/additionNumbers.ts` (`withoutRepeat`).

## The two screens (activities)

### 1. `machine` — the number machine

```
   ?  ──▶ [ × 2 ] ──▶ [ + 3 ] ──▶  17          forward, as given
   7  ◀── [ ÷ 2 ] ◀── [ − 3 ] ◀──  17          after tapping "Reverse"
         14 ◀───────── fills right to left
```

The child taps **Reverse**. The arrows turn round and every box shows its inverse.
The child types the value after each undo, **right to left**, and the last value is
the start. Then **Check** runs their start forward through the original machine,
animated, and it lands on the output. Every round ends with that check, so the
"check your answer" habit is built into every question.

Modes (lessons choose one, or a list for practice):

| Mode | Shows | Child answers | `expected` |
|---|---|---|---|
| `forward` | start + chain | the output | output |
| `undo` | chain + output | each undo value, then the start | `[v_n-1 … v_0]` |
| `pick-undo` | one box, e.g. `+ 7` | taps the inverse card from 4 (`− 7`, `+ 7`, `× 7`, `− 1`) | inverse op |
| `undo-order` | 2–3 step chain + output | taps the undo cards in order | card order |
| `find-rule` | three in → out pairs | picks the hidden rule from 4 cards | rule |
| `check` | a chain, an output and "Mia says the start is 9" | Yes / No, then the right start if No | bool (+ start) |
| `think` | "I think of a number. I double it and add 3. I get 17." | builds the machine from step cards, then undoes it | chain, then start |
| `equation` | the same chain written as `3x + 5 = 26` or `(x + 4) × 3 = 27` | each undo value, then `x` | `[…, x]` |

`equation` reuses `undo`'s logic. The only difference is how it's displayed: the
machine row sits under the equation and the matching terms light up together, so
the link is visible.

### 2. `story` — work-backwards stories with a timeline bar

```
  start ?  ──(got 5 more)──▶  ──(gave away 8)──▶  end 14
```

A short story is drawn as a timeline: an unknown start, one chip per event, a known end.
The child flips the timeline and undoes the events from the end. It's the same undo
interaction as `machine`, so the internal chain and judging code is shared, and only
the picture and the story text change.

| Mode | Story shape | Numbers |
|---|---|---|
| `start` | one change, start unknown | Grade 1–2 |
| `two-changes` | two or three + / − events | Grade 2–4 |
| `share` | "shared equally… each got 6" / "packed in boxes of 4" | Grade 3–4 |
| `money` | spent, earned, bought N at a price | region currency (§Money) |
| `time` | "walked 25 min, waited 15 min, arrived 9:10. When did she leave?" | Grade 4–5 |
| `fraction` | "spent half, then a third of the rest, 12 left" | Grade 5 |
| `write-equation` | story → pick the equation from 3 → solve | Grade 6 |

Story text comes from templates in `locales/en.json` + `locales/km.json`, with names,
items and numbers filled in. Names and items are local to the region (Cambodian names
for KH, world-wide for others, as in the English books' style rule).

## Generator (`internal/chain.ts`) — the core of "random"

A chain is `{ start: number; steps: Step[]; output: number }`, where
`Step = { op: "+" | "-" | "*" | "/"; n: number }`. Numbers are kept as integers;
decimal lessons store **tenths** (so `2.5` is `25`) and only the display adds the point.

```ts
export interface ChainSpec {
  ops: Op[];              // allowed operations
  steps: [number, number];// min/max chain length
  start: [number, number];// start range
  max: number;            // every intermediate value stays in 0..max
  operand?: [number, number]; // range for n on + and −
  factors?: number[];     // allowed n for × and ÷ (default 2–10)
  mustUse?: Op[];         // at least one of each
  brackets?: "never" | "require"; // equation display (see below)
  decimals?: 0 | 1;       // 1 = tenths
}
export function generateChain(spec: ChainSpec, rand: () => number): Chain;
export function undoValues(chain: Chain): number[];   // right-to-left values, ends at start
export function inverse(step: Step): Step;
export function runForward(start: number, steps: Step[]): number;
export function classifyUndo(chain: Chain, stepIndex: number, typed: number): ErrorKind;
```

Rules (each one gets a test):

1. Pick `start` first, then pick each step **forward**, so every value is whole by
   construction. `÷` is only picked when the current value divides exactly.
2. Every intermediate value is in `0..max`. There are no trivial steps (`+0`, `−0`,
   `×1`, `÷1`), and the output is never equal to the start.
3. `mustUse` operations all appear. Two steps in a row never cancel out (`+5` then `−5`).
4. If 200 random tries don't produce a valid chain, fall back to a deterministic
   chain. An impossible spec **throws** at build time, and a test runs every lesson
   spec to catch this.
5. Within a round, a `seen` set keyed on `start|steps` avoids repeats. When the space
   runs out, a repeat is allowed rather than a hang (`withoutRepeat` behaviour).
6. Seeded with `seededRandom(lessonId + roundNonce)`, so a replay gets new numbers but
   a test can fix a seed.
7. Equation display: `×`/`÷` after `+`/`−` needs brackets. Lessons with
   `brackets: "never"` reject those chains, and `"require"` lessons need at least one.
   So the written equation always follows the real order of operations.

### Mistakes Koda recognises (`classifyUndo`) → hint

| `errorKind` | The child typed… | Hint (contextual level) |
|---|---|---|
| `same_op` | the step applied again: `17 + 3` instead of `17 − 3` | "This box **added** 3. What takes adding 3 away?" |
| `wrong_order` | the value you get by undoing the first step first | "Start from the end. Which box did the number go through **last**?" |
| `kept_output` | the output unchanged | "The number has to go back through this box." |
| `off_by_one` | ±1 from the right value | "So close. Count again." |
| `unknown` | anything else | nudge, then the worked step |

Hints go nudge → contextual (above) → worked (shows the inverse box filled in, the child
types the value). They're built on `kit/round/hints.ts`. All rule-based and offline.

## Lesson map — 45 teaching + 6 practice = 51 lessons

conceptKeys (new, prefix `rm-`): `rm-machine-reader`, `rm-undo-add-subtract`,
`rm-inverse-picker`, `rm-undo-two-steps`, `rm-undo-order`, `rm-rule-finder`,
`rm-undo-multiply-divide`, `rm-forward-checker`, `rm-story-backwards`,
`rm-think-of-a-number`, `rm-time-backwards`, `rm-fraction-undo`, `rm-equation-solver`,
`rm-bracket-equation`, `rm-decimal-undo`.

"≤ N" means every value in the chain stays ≤ N. Teaching rounds have 6 questions;
practice rounds have 10.

### Grade 1 (ages 6–7) — undo one + or −

| # | id | Activity · mode | Numbers / ops | conceptKey |
|---|---|---|---|---|
| 1 | `what-comes-out` | machine · forward | +, start 1–9, ≤ 10 | rm-machine-reader |
| 2 | `undo-a-plus` | machine · undo | +, 1 step, ≤ 10 | rm-undo-add-subtract |
| 3 | `undo-a-minus` | machine · undo | −, 1 step, ≤ 10 | rm-undo-add-subtract |
| 4 | `which-undoes-it` | machine · pick-undo | + / −, n 1–9 | rm-inverse-picker |
| 5 | `undo-to-twenty` | machine · undo | + / −, 1 step, ≤ 20 | rm-undo-add-subtract |
| 6 | `first-backwards-story` | story · start | + / −, ≤ 20, counters drawn | rm-story-backwards |
| 7 | `is-it-right` | machine · check | + / −, ≤ 20 | rm-forward-checker |
| P1 | `practice-grade-1` | machine + story, mixed modes 2,3,5,6,7 | ≤ 20 | (as practised) |

### Grade 2 (ages 7–8) — two steps, to 100

| # | id | Activity · mode | Numbers / ops | conceptKey |
|---|---|---|---|---|
| 8 | `undo-tens` | machine · undo | + / −, 1 step, n multiples of 10, ≤ 100 | rm-undo-add-subtract |
| 9 | `undo-to-hundred` | machine · undo | + / −, 1 step, any n, ≤ 100 | rm-undo-add-subtract |
| 10 | `two-boxes` | machine · undo | + / −, 2 steps, ≤ 50 | rm-undo-two-steps |
| 11 | `last-box-first` | machine · undo-order | + / −, 2 steps, ≤ 50 | rm-undo-order |
| 12 | `find-the-rule` | machine · find-rule | + / −, n 1–20 | rm-rule-finder |
| 13 | `two-changes-story` | story · two-changes | 2 events, ≤ 100 | rm-story-backwards |
| 14 | `pocket-money` | story · money | spent / got, ≤ 100 (KH: riel ×100) | rm-story-backwards |
| P2 | `practice-grade-2` | mixed modes from 9–14 | ≤ 100 | |

### Grade 3 (ages 8–9) — × and ÷ join in

| # | id | Activity · mode | Numbers / ops | conceptKey |
|---|---|---|---|---|
| 15 | `times-machine` | machine · forward | × / ÷, factors 2–10 | rm-machine-reader |
| 16 | `undo-times` | machine · undo | ×, 1 step, factors 2,5,10 then 2–10, ≤ 100 | rm-undo-multiply-divide |
| 17 | `undo-share` | machine · undo | ÷, 1 step, exact, ≤ 100 | rm-undo-multiply-divide |
| 18 | `which-undoes-all-four` | machine · pick-undo | + − × ÷ | rm-inverse-picker |
| 19 | `times-then-plus` | machine · undo | 2 steps, must use × and + / −, ≤ 100 | rm-undo-two-steps |
| 20 | `find-the-times-rule` | machine · find-rule | × / ÷, factors 2–10 | rm-rule-finder |
| 21 | `sharing-story` | story · share | ÷ / × stories, ≤ 100 | rm-story-backwards |
| 22 | `check-with-times` | machine · check | 2 steps, × ÷ + −, ≤ 100 | rm-forward-checker |
| P3 | `practice-grade-3` | mixed modes from 16–22 | ≤ 100 | |

### Grade 4 (ages 9–10) — three steps and "I think of a number"

| # | id | Activity · mode | Numbers / ops | conceptKey |
|---|---|---|---|---|
| 23 | `three-boxes` | machine · undo | 3 steps, all four, ≤ 200 | rm-undo-two-steps |
| 24 | `three-cards-in-order` | machine · undo-order | 3 steps, all four | rm-undo-order |
| 25 | `think-of-a-number` | machine · think | 2 steps, ≤ 100 | rm-think-of-a-number |
| 26 | `think-harder` | machine · think | 3 steps, ≤ 200 | rm-think-of-a-number |
| 27 | `two-step-rule` | machine · find-rule | rule of 2 steps (e.g. ×2 then +1), 4 cards | rm-rule-finder |
| 28 | `shopping-backwards` | story · money | buy N at price + change, ≤ 1,000 (KH ≤ 100,000 riel) | rm-story-backwards |
| 29 | `when-did-she-leave` | story · time | 2 events, 5-min steps, may cross the hour, 6:00–20:00 | rm-time-backwards |
| 30 | `big-number-machine` | machine · undo | 2–3 steps, ≤ 1,000 | rm-undo-two-steps |
| P4 | `practice-grade-4` | mixed modes from 23–30 | ≤ 1,000 | |

### Grade 5 (ages 10–11) — longer chains, halves, fractions, time

| # | id | Activity · mode | Numbers / ops | conceptKey |
|---|---|---|---|---|
| 31 | `four-boxes` | machine · undo | 4 steps, all four, ≤ 1,000 | rm-undo-two-steps |
| 32 | `undo-halving` | machine · undo | "half of", "a quarter of" boxes, ≤ 1,000 | rm-fraction-undo |
| 33 | `doubling-days` | story · two-changes | "doubles each day, day 4 = 96, day 1?" (repeated ×2 / ×3) | rm-story-backwards |
| 34 | `fraction-left` | story · fraction | "spent ⅓, then ¼ of the rest, 18 left" (d ∈ 2–5) | rm-fraction-undo |
| 35 | `think-four-steps` | machine · think | 3–4 steps, ≤ 1,000 | rm-think-of-a-number |
| 36 | `hours-and-minutes` | story · time | 3 events, h + min, may cross noon (12-h display) | rm-time-backwards |
| 37 | `mixed-backwards-stories` | story · mixed | modes money/share/fraction/time | rm-story-backwards |
| P5 | `practice-grade-5` | mixed modes from 31–37 | | |

### Grade 6 (ages 11–12) — from machine to equation

| # | id | Activity · mode | Numbers / ops | conceptKey | Standard |
|---|---|---|---|---|---|
| 38 | `machine-to-x` | machine · equation | 1 step: `x + 7 = 15`, `4x = 28`, ≤ 100 | rm-equation-solver | 6.EE.B.7 |
| 39 | `two-step-x` | machine · equation | `3x + 5 = 26`, `x/4 − 3 = 5`, brackets never | rm-equation-solver | 7.EE.B.4a |
| 40 | `brackets-first` | machine · equation | `(x + 4) × 3 = 27`, brackets require | rm-bracket-equation | 5.OA.A.1 |
| 41 | `check-by-putting-back` | machine · check | equation form, "is x = 6 right?" | rm-forward-checker | 6.EE.B.5 |
| 42 | `decimal-money` | story · money | one decimal place, + − × by 2–10, ÷ exact | rm-decimal-undo | |
| 43 | `decimal-machine` | machine · undo | tenths, 2 steps, ≤ 100.0 | rm-decimal-undo | |
| 44 | `story-to-equation` | story · write-equation | pick the equation from 3, then solve | rm-equation-solver | 7.EE.B.4a |
| 45 | `three-step-equations` | machine · equation | 3 steps with brackets, ≤ 500 | rm-bracket-equation | |
| P6 | `practice-grade-6` | mixed modes from 38–45 | | |

The table gives standards codes for the Grade 6 rows only. When writing them into the
lessons, copy the exact published wording (PLUGINS.md §7), primary standard first.
Grades 1–5 use 1.OA.D.8, 2.OA.A.1, 3.OA.A.4, 3.OA.D.8, 4.OA.A.3 and 4.MD.A.2 where each
is actually assessed.

**Course:** 12 new units after unit 171. Each grade gets one teaching unit and one
practice unit; practice units come after all teaching units (rule §8).

## Money (`internal/money.ts`)

Currency follows `Region` from `src/skills/region.ts`. KH uses riel: amounts are whole
multiples of 100 (and of 500 in Grade 4+). US uses $, GB uses £: whole amounts until
Grade 6, then one decimal place. INTL uses $. Numbers are generated in each region's
units, so a KH child never sees a $ sign.

## Voice

The audience starts at 6, so lesson `audioPrompt`s are spoken (`speaksPrompts` stays
true). Each mode gets one fixed audioPrompt (about 15 clips), recorded with
`voice:record -- --provider openai`. Generated story text is **not** read aloud. It
can't be pre-recorded, and the read-aloud button only covers the fixed lines. Grade 1
stories stay to one line, with counters drawn to support a child who can't read it yet.

## Shared code (as built)

- **Number pad:** a small pad lives inside the skill (`ReverseMath.tsx`), with a decimal
  point for tenths lessons and an OK key that moves to the next row. Lifting a shared pad
  into `kit/` was left out; multiplication and division keep their own.
- **Hints:** `kit/round/hints.ts`. **Practice:** `isPractice` + a `mix` list cycled per
  question. **Round:** `useSkillRound` + `SkillRound`.
- **Grades:** lessons carry `curricula.KH: "G1"…"G6"`, so the skill page shows the Grade
  picker. A lesson only `requires` concepts its own grade teaches *earlier* — otherwise the
  graded gate locks it for good (a test guards this).

## Files

```text
src/skills/reverse-math/
  manifest.json  lessons.json  index.ts  voice.json  audio/manifest.json
  locales/en.json  locales/km.json        app labels + story templates
  internal/chain.ts                       generator, inverse, runForward, classifyUndo
  internal/stories.ts                     story templates → Chain + text
  internal/money.ts  internal/time.ts     region currency, minutes ↔ h:mm
  activities/ReverseMath.tsx              one screen; `machine` and `story` activities both use it
  reverse-math.test.ts                    contract + smoke
  reverse-math.chain.test.ts              generator rules 1–7, every lesson spec
  reverse-math.activities.test.tsx        drivers for every mode, wrong→right
  reverse-math.hints.test.ts  reverse-math.practice.test.tsx  reverse-math.course.test.ts
src/skills/registry.ts                    + "reverse-math"
src/curriculum/course.json                + units 172–183
```

## Phases — each ends with an in-app check (Chrome, 390px, light + dark, one offline round)

| Phase | Builds | Owner checks |
|---|---|---|
| **0** | `chain.ts` + tests (rules 1–7, `classifyUndo`, every lesson spec generates 200 chains with no throw), `kit/ui/NumberPad` | nothing on screen, reviewed in Phase 1 |
| **1** | `machine` engine: `forward`, `undo`, `pick-undo`, `check` + Reverse/Check animations; Grade 1 machine lessons 1–5, 7; register as draft; course units | Grade 1 machine rounds play end to end |
| **2** | `story` engine: `start`, `two-changes`, `money` + `money.ts`; lessons 6, 8–14 | Grade 1–2 complete |
| **3** | `undo-order`, `find-rule`; × ÷ specs; lessons 15–20, 22–24, 27, 30 | Grade 3 complete, Grade 4 machine lessons |
| **4** | `think` mode, `share`, `time`, `fraction` stories; lessons 21, 25–26, 28–29, 31–37 | Grades 4–5 complete |
| **5** | `equation` mode + brackets, decimals, `write-equation`; lessons 38–45 | Grade 6 complete |
| **6** | 6 practice lessons, Khmer locale for every label + story template, voice plan → 0 missing, worksheets for `undo` / `equation` / `story` (printed chain + blank answer line), full lint/test/build | whole skill, Grade picker, a Khmer pass |

Scoped vitest while building; full `npm run lint`, `npm test`, `npm run build` at each phase gate.
Stays `draft`. Deploying is a separate step, done only when the owner asks.

## Review focus (things no lesson test pins, but a child will hit)

1. **Repeated wrong answers** on the same undo box: hints step up and never loop, and
   after the worked hint the box accepts the answer.
2. **Leading zeros / empty entry** (`07`, blank Check): refused as a move, not filed as a
   wrong answer.
3. **390px with a 4-step chain:** the machine wraps to two rows and stays in reading
   order. The arrows never point the wrong way after the flip.
4. **Khmer:** story templates with Khmer numerals/word order still put the numbers the
   generator chose in the text (a test compares the rendered numbers with the chain).
5. **Replay:** a new round gets new numbers, and nothing from the last round's `seen`
   set or flipped state carries over.
