# Tile Match — build plan

> Status: **built 2026-12-04, draft, uncommitted.** All 66 lessons on one `board` activity in
> `src/skills/tile-match/`; skill tests cover every lesson's boards (solvable, layered, values
> checked independently). Checked in the app at 390px. Voice clips not recorded yet (owner,
> Voice Studio). Worksheets not built. Changes from the plan below: G6 lessons 59–60 are
> `fraction-decimal-percent` and `square-roots` (GCF/LCM and mean dropped as poor fits);
> Hint uses the shared hint ladder (no per-board hint count); the fruit theme has no mango
> (it read as a second apple).

## Release scope

- **ID / name / ages:** `tile-match` / **Koda Tile Match** / ages 6–12, Cambodian Grades 1–6
  (`curricula.KH: "G1"…"G6"`). Graded skill, so the Grade picker shows Grade 1–6.
- **Tagline:** "Same value, different look. Match 3!"
- **The game:** tiles are stacked in layers, and only uncovered tiles are bright. Tapping a
  bright tile flies it to a 7-slot tray. When the tray holds a full **group**, the group
  merges and clears. If the tray fills with 7 tiles and no group can clear, the board is
  lost. Clear every tile to win the board.
- **The maths twist:** a group is **not** three identical pictures. It is three tiles with
  the **same value shown in different forms**, for example `3 + 4`, `7` and seven dots in a
  ten-frame, or `½`, `2/4` and `50%`. To play well the child has to *work out* every tile.
  The game rewards planning and equivalence, which is the real skill being taught.
- **Learner outcome:** the child recognises one value across its forms (numeral, picture,
  expression, word, model) and computes it quickly enough to plan ahead. That covers
  + − × ÷, place value, money, time, fractions, decimals, percent, ratio, integers and
  simple algebra, Grades 1–6.
- **Random and flexible:** every lesson is a **spec** (value pool, allowed forms, board
  size, decoys), not a fixed board. Each play gets new numbers, new forms, a new layout
  and a new picture theme. Every board is **built to be solvable** (§Generator).
- **Prerequisites (manifest `requires`):** none for Grade 1, so a new six-year-old can
  start on day one. Within a grade, lessons only require earlier lessons of the same
  grade (the graded-gate rule from Reverse Math).
- **Deferred:** a timed "rush" mode, group play (it can be added later through the
  existing Rebus rooms), user-made boards, and speaking generated numbers aloud.
- **Closest reference engines:** `src/skills/kit/example/ExampleActivity.tsx` (contract),
  `src/skills/reverse-math/` (seeded generator, graded lessons, hints), `market-day/`
  (region money), `kit/motion.ts` (animation and reduced motion).

## The screen (one activity, `board`)

```
  ┌ SkillRound top bar: lesson title · board 2 / 3 · stars ┐
  │                                                        │
  │      [3+4] [ 7 ] [5+2]        ← bright = free          │
  │   [▒▒▒][▒▒▒][▒▒▒][▒▒▒]       ← dim = covered          │
  │                                                        │
  ├ tray: [3+4][●●●●●●●][ _ ][ _ ][ _ ][ _ ][ _ ]          ┤
  │  ↶ 2   💡 2   ⤨ 1      (Koda) "Find another 7!"        │
  └────────────────────────────────────────────────────────┘
```

- Same chrome as every skill (`SkillRound`, `SkillGuide` speech bubble, `RoundCompleteModal`).
- The tray **sorts by group** as tiles land (like the mock), so tiles of the same group sit
  side by side and the child can see what is still missing.
- Buttons: **Undo** (2 per board), **Hint** (2 per board), **Shuffle** (1 per board). In
  practice lessons Hint is hidden and Undo stays.
- Colours: the mock's amber buttons and badges become violet/indigo (no yellow anywhere).
  Tile faces use the six icon tones only. Art is SVG from the skill art sets (`market-*`,
  `farm-*`, `reef-*`…), never emoji.
- 390px: tiles are 48–56px, at most 6 columns, and the board scales to fit. The tray stays
  7 slots in one row.

### Modes (`params.question.mode`)

| Mode | A group is… | Example | Used in |
|---|---|---|---|
| `picture` | 3 identical pictures | three apples | the Grade 1 warm-up and theme boards |
| `equal` | 3 tiles with the same value in different forms | `3+4` · `7` · seven dots | most lessons |
| `pair` | 2 tiles that make a target, or 2 equal forms | `3` + `7` → 10, `6×4` · `24` | number bonds, fact pairs |
| `property` | any 3 tiles that share a property | `12`, `8`, `30` → all even | odd/even, multiples, primes, rounding |

`pair` uses the same tray, but a group clears at 2. `property` tells the child the rule
for each colour band, e.g. "Even" and "Odd", shown as two badge rows above the tray.

### Tile faces (`forms`)

A face draws one value. Each lesson lists the forms it allows, and the generator mixes
them, so a group is always shown in **different** forms (no two identical faces in one
`equal` group unless the lesson says `allowSameForm`).

| Face | Draws | First grade |
|---|---|---|
| `numeral` | `7`, `345`, `0.25`, `−3` | G1 |
| `dots` | dice / scattered dots ≤ 10 | G1 |
| `tenframe` | one or two ten-frames ≤ 20 | G1 |
| `objects` | N theme pictures (e.g. 4 mangoes) ≤ 10 | G1 |
| `word` | "seven" / "ប្រាំពីរ" (from i18n, number words only) | G1 |
| `expr` | `3 + 4`, `12 − 5`, `6 × 4`, `(2+3)×4`, `2x+1 (x=3)` | G1 |
| `blocks` | base-ten rods and flats | G2 |
| `money` | region coins and notes (riel for KH) | G2 |
| `clock` | analogue clock face; pairs with `9:30` and "half past 9" | G2 |
| `array` | rows × columns of dots | G2 |
| `fraction` | `3/4`, `1¼` | G3 |
| `pie` / `bar` | a shaded circle or bar | G3 |
| `grid` | a shaded 10×10 grid (decimals, percent) | G4 |
| `numberline` | a point on a short number line (fractions, integers) | G4 |
| `area` | a rectangle split into unit squares | G4 |
| `cubes` | an isometric cube stack (volume) | G5 |
| `ratio` | `2 : 3` or two coloured bars | G6 |

## Generator (`internal/board.ts`) — always solvable, always fresh

```ts
export interface BoardSpec {
  mode: "picture" | "equal" | "pair" | "property";
  groups: [number, number];     // how many groups on the board
  groupSize?: 2 | 3;            // default 3, pair = 2
  values: ValueSpec;            // which values and how to make them (per topic)
  forms: Face[];                // allowed faces
  layers: [number, number];     // stack depth
  layout?: LayoutName[];        // pyramid, bridge, heart, turtle, rows… (random if omitted)
  decoys?: number;              // look-alike groups, e.g. 3+4 next to 3×4 (0 = none)
  theme?: ThemeName[];          // art set for picture/objects faces (random if omitted)
}
export function buildBoard(spec: BoardSpec, rand: () => number): Board;
export function freeTiles(board: Board): TileId[];
export function hintGroup(board: Board, tray: Tile[]): TileId[] | null;
export function reshuffle(board: Board, rand: () => number): Board; // stays solvable
```

Rules (each one gets a test):

1. **Built backwards, so it is solvable.** Pick a layout, then "remove" slots in an order
   where each slot is free at the moment it is removed. Assign values to that removal
   order one group at a time. Playing the removal order clears the board with the tray
   never above 3, so a solution always exists.
2. **Values first, then forms.** A `ValueSpec` names a topic (`add`, `sub`, `mul`, `div`,
   `frac-equiv`, `percent`…) with ranges. It returns a value plus several *ways to show*
   it. For example, value 7 gives `3+4`, `5+2`, `9−2`, `7`, seven dots and "seven".
3. **Groups never overlap.** No tile could belong to two groups. Values on one board are
   distinct, and in `property` mode each tile has exactly one of the listed properties.
4. **Decoys are deliberate.** With `decoys > 0` the board includes look-alike groups:
   `3+4` (7) next to `3×4` (12), `1/2` next to `2/1`, `0.5` next to `0.05`, and
   `6` next to `9`. They teach the child to read carefully, and the hints name them.
5. **Shuffle stays solvable.** It reassigns the remaining tiles' values with the
   rule 1 method on the slots that are left.
6. **No hang.** If 200 tries fail, use a fixed fallback layout. An impossible spec
   **throws** at build time, and a test builds every lesson spec 200 times.
7. **Seeded.** `seededRandom(lessonId + roundNonce)`: a replay gets a new board, and a
   test can fix the seed. A `seen` set stops the same value group repeating across
   the boards of one round, where the value space allows.
8. **Grade 1 boards are gentle.** Two layers, few covered tiles, and the first group is
   always fully visible, so a six-year-old cannot lose the first board by accident.

## Judging, mistakes and hints

A round is **3 boards** (teaching) or **5 boards** (practice). Each board is one
"question" for `useSkillRound`: it counts as correct when it is cleared without the tray
filling up. A full tray shows "Tray full! Undo or try again" with a free Undo. The retry
counts as a miss, but the child is never stuck.

Mistakes Koda recognises (`classifyPick`), each with a hint:

| `errorKind` | What happened | Koda says (contextual) |
|---|---|---|
| `look_alike` | took a decoy that looks like a tray group (`3×4` while collecting 7s) | "Careful: 3 × 4 is times, not plus. What is it?" |
| `near_value` | took a value ±1 from a tray group | "That one is 8. You are looking for 7." |
| `spread` | 4 or more different groups in the tray | "Too many kinds in your tray. Finish one group first." |
| `tray_full` | 7 tiles in the tray and no group can clear | "Tray full. Undo and try a different tile." |

The Hint button steps up each time it is pressed. The ladder is the same as
`kit/round/hints.ts`, and every hint is rule-based and works offline:

1. **Nudge:** "Look for tiles that are worth the same."
2. **Contextual:** names a tray group's value and makes its tray tiles pulse: "You have 3 + 4. That's 7. Find another 7."
3. **Worked:** a free complete group glows, and Koda reads each tile: "5 + 2 is 7. Seven dots is 7. They match!"

## Animation and script

All motion uses `kit/motion.ts` presets, and `prefers-reduced-motion` turns everything
into fades.

| Moment | Motion | Koda line (en / km in locales) |
|---|---|---|
| Board deals in | tiles drop layer by layer, top layer last, a soft bounce | "Tap a bright tile. Match 3 that are worth the same!" |
| Tile uncovered | dim → bright fade + small lift | — |
| Tap | tile lifts, arcs to its tray slot (spring), tray tiles slide to keep groups together | — |
| Group clears | the tiles squash together, a short sparkle, then **the equation flashes**: `3+4 = 7 = ●●●●●●●` | "3 plus 4 is 7!" (only fixed lines are voiced, see §Voice) |
| Decoy caught | the tile wobbles once in the tray, outlined in rose | look_alike hint |
| Tray nearly full (6) | tray border pulses rose | "Only one space left!" |
| Undo | the tile flies back to its exact spot | — |
| Shuffle | the board swirls and tiles flip to their new faces | "All mixed up! New places." |
| Board cleared | confetti + stars count up, then the next board deals | "Board clear!" |

The **equation flash** is the teaching beat. Every clear shows *why* the tiles matched,
so the child sees `½ = 2/4 = 50%` about ten times a board, without a lecture.

**How to play** (the existing `HowToPlay` demo): a 3-step animated demo plays on the
first visit and can be replayed. It shows a tap, the tile flying to the tray, and the
3-of-a-kind merge with its equation.

**Lesson copy** in each lesson's `play`: `targetObjective`, `stepByStep` (3 lines),
`kidTip`, `audioPrompt`. For example, the Grade 3 fractions lesson: tip "Halves, quarters and
eighths can be the same amount. Shade them in your head."

## Lesson map — 60 teaching + 6 practice = 66 lessons

conceptKeys use the `tm-` prefix. Teaching rounds have 3 boards and practice rounds 5.
"Grp" is the number of groups on a board, and "L" is the number of layers.

### Grade 1 (ages 6–7) — numbers to 20, + and −

| # | id | Mode | Values · forms | Grp · L | conceptKey |
|---|---|---|---|---|---|
| 1 | `fruit-warm-up` | picture | fruit theme | 4–5 · 2 | tm-tile-match |
| 2 | `count-to-five` | equal | 1–5 · numeral, dots, objects | 4 · 2 | tm-count-forms |
| 3 | `count-to-ten` | equal | 1–10 · numeral, dots, tenframe, objects | 5 · 2 | tm-count-forms |
| 4 | `number-words` | equal | 1–10 · numeral, word, dots | 5 · 2 | tm-number-words |
| 5 | `make-ten-pairs` | pair | bonds to 10 · numeral, tenframe | 6 · 2 | tm-bonds-ten |
| 6 | `add-within-ten` | equal | sums ≤ 10 · expr(+), numeral, dots | 5 · 2 | tm-add-ten |
| 7 | `take-away-ten` | equal | differences ≤ 10 · expr(−), numeral, objects | 5 · 2 | tm-sub-ten |
| 8 | `fact-family` | equal | ≤ 10 · `3+4`, `7−3`, `4+3`… (same family) | 5 · 2 | tm-fact-family |
| 9 | `teen-numbers` | equal | 11–19 · `10+4`, numeral, tenframe | 5 · 2 | tm-teens |
| 10 | `add-sub-twenty` | equal | ≤ 20 · expr(+/−), numeral, tenframe, decoys 1 | 6 · 2 | tm-add-sub-twenty |
| P1 | `practice-grade-1` | mixed 2–10 | | 6 · 2 | |

### Grade 2 (ages 7–8) — to 1,000, money, time, equal groups

| # | id | Mode | Values · forms | Grp · L | conceptKey |
|---|---|---|---|---|---|
| 11 | `tens-and-ones` | equal | 10–99 · `40+7`, numeral, blocks | 6 · 2 | tm-place-value |
| 12 | `ten-more-ten-less` | equal | ≤ 100 · `36+10`, `56−10`, numeral | 6 · 2 | tm-place-value |
| 13 | `add-two-digit` | equal | ≤ 100, no regroup then regroup · expr, numeral | 6 · 2 | tm-add-100 |
| 14 | `subtract-two-digit` | equal | ≤ 100 · expr(−), numeral, blocks | 6 · 2 | tm-sub-100 |
| 15 | `odd-or-even` | property | 1–50 · even / odd | 6 · 2 | tm-odd-even |
| 16 | `money-match` | equal | region notes/coins (KH riel ≤ 10,000) · money, numeral, expr | 6 · 2 | tm-money |
| 17 | `clock-match` | equal | o'clock, half, quarter · clock, `9:30`, words | 6 · 2 | tm-time |
| 18 | `equal-groups` | equal | ≤ 30 · `4+4+4`, array, objects, numeral | 6 · 2 | tm-equal-groups |
| 19 | `hundreds-tens-ones` | equal | 100–999 · `300+40+5`, numeral, blocks | 6 · 3 | tm-place-value |
| 20 | `add-sub-thousand` | equal | ≤ 1,000 · expr, numeral, decoys 1 | 7 · 3 | tm-add-sub-1000 |
| P2 | `practice-grade-2` | mixed 11–20 | | 7 · 3 | |

### Grade 3 (ages 8–9) — × and ÷, first fractions

| # | id | Mode | Values · forms | Grp · L | conceptKey |
|---|---|---|---|---|---|
| 21 | `times-two-five-ten` | equal | 2,5,10 tables · `5×3`, `3×5`, array, numeral | 6 · 3 | tm-times-easy |
| 22 | `times-three-four-six` | equal | 3,4,6 tables · expr, array, numeral | 7 · 3 | tm-times-mid |
| 23 | `times-seven-eight-nine` | equal | 7,8,9 tables · expr, numeral, decoys 1 | 7 · 3 | tm-times-hard |
| 24 | `fair-share` | equal | ÷ exact ≤ 100 · `12÷3`, objects shared, numeral | 7 · 3 | tm-divide |
| 25 | `times-divide-family` | equal | `3×4`, `12÷3`, `12÷4`→ grouped by family | 7 · 3 | tm-mul-div-family |
| 26 | `factor-pairs-make` | pair | products ≤ 50 · `6×4` ↔ `24` | 8 · 3 | tm-times-mid |
| 27 | `halves-quarters` | equal | ½ ⅓ ¼ · pie, bar, fraction, word | 6 · 3 | tm-unit-fraction |
| 28 | `same-fraction` | equal | ½ = 2/4 = 4/8 · fraction, pie, bar | 7 · 3 | tm-equiv-fraction |
| 29 | `measure-match` | equal | `1 m`, `100 cm`; `1 kg`, `1000 g`; `1 h`, `60 min` | 7 · 3 | tm-units |
| 30 | `multiples-of` | property | multiples of 3 / 4 / 5 (one property per tile) | 7 · 3 | tm-multiples |
| P3 | `practice-grade-3` | mixed 21–30 | | 8 · 3 | |

### Grade 4 (ages 9–10) — bigger ×, factors, decimals

| # | id | Mode | Values · forms | Grp · L | conceptKey |
|---|---|---|---|---|---|
| 31 | `split-to-multiply` | equal | 2-digit × 1-digit · `23×4`, `80+12`, numeral | 8 · 3 | tm-multiply-big |
| 32 | `divide-remainder` | equal | `17÷5`, `3 r 2`, `5×3+2` | 8 · 3 | tm-remainder |
| 33 | `all-the-factors` | equal | 12–60 · `2×12`, `3×8`, `4×6` (factor pairs of one number) | 8 · 3 | tm-factors |
| 34 | `prime-or-not` | property | 2–50 · prime / composite | 8 · 3 | tm-primes |
| 35 | `fraction-families` | equal | denominators ≤ 12 · fraction, bar, numberline, decoys 1 | 8 · 3 | tm-equiv-fraction |
| 36 | `mixed-numbers` | equal | `5/4`, `1¼`, numberline, pie | 8 · 3 | tm-mixed-number |
| 37 | `tenths` | equal | `0.3`, `3/10`, grid, "three tenths" | 8 · 3 | tm-decimal-tenths |
| 38 | `round-it` | property | round to nearest 10 / 100: tiles group by result | 8 · 3 | tm-rounding |
| 39 | `area-match` | equal | `3×4`, area picture, `12 squares` | 8 · 3 | tm-area |
| 40 | `times-before-plus` | equal | `2+3×4`, `14`, `3×4+2`, decoy `(2+3)×4` | 8 · 3 | tm-order-ops |
| P4 | `practice-grade-4` | mixed 31–40 | | 9 · 3 | |

### Grade 5 (ages 10–11) — decimals, percent, fraction operations

| # | id | Mode | Values · forms | Grp · L | conceptKey |
|---|---|---|---|---|---|
| 41 | `hundredths` | equal | `0.25`, `25/100`, `1/4`, grid | 9 · 3 | tm-decimal-hundredths |
| 42 | `decimal-add-sub` | equal | `1.2 + 0.5`, `2.4 − 0.7`, numeral, decoy `0.05` | 9 · 3 | tm-decimal-ops |
| 43 | `whole-times-fraction` | equal | `3 × ¼`, `¾`, bar | 9 · 3 | tm-fraction-times |
| 44 | `add-unlike-fractions` | equal | `½ + ¼`, `¾`, `3/4`, numberline | 9 · 3 | tm-fraction-add |
| 45 | `percent-match` | equal | `50%`, `½`, `0.5`, grid | 9 · 3 | tm-percent |
| 46 | `squares-and-cubes` | equal | `4²`, `4×4`, `16`; `2³`, `8` | 9 · 3 | tm-powers |
| 47 | `count-the-cubes` | equal | volume ≤ 60 · cubes, `3×4×2`, numeral | 9 · 3 | tm-volume |
| 48 | `brackets-first` | equal | `(2+3)×4`, `20`, decoy `2+3×4` | 9 · 4 | tm-order-ops |
| 49 | `long-multiply-divide` | equal | `24×15`, `360`, `720÷2` | 9 · 4 | tm-multiply-big |
| 50 | `metric-decimals` | equal | `1.5 kg`, `1500 g`, `1 kg 500 g` | 9 · 4 | tm-units |
| P5 | `practice-grade-5` | mixed 41–50 | | 10 · 4 | |

### Grade 6 (ages 11–12) — ratio, integers, algebra

| # | id | Mode | Values · forms | Grp · L | conceptKey |
|---|---|---|---|---|---|
| 51 | `equal-ratios` | equal | `2:3`, `4:6`, ratio bars | 10 · 4 | tm-ratio |
| 52 | `percent-of` | equal | `25% of 80`, `¼ of 80`, `20` | 10 · 4 | tm-percent-of |
| 53 | `below-zero` | equal | `−3`, numberline, `2 − 5` | 10 · 4 | tm-integers |
| 54 | `add-sub-integers` | equal | `−4 + 7`, `3`, `5 − (−2)`… decoys 1 | 10 · 4 | tm-integers |
| 55 | `put-x-in` | equal | `2x + 1 (x=3)`, `7`, `3x − 2 (x=3)` | 10 · 4 | tm-substitute |
| 56 | `like-terms` | equal | `3x + 2x`, `5x`, `x + 4x` | 10 · 4 | tm-like-terms |
| 57 | `solve-for-x` | equal | `x + 5 = 12`, `x = 7`, `2x = 14` | 10 · 4 | tm-one-step-eq |
| 58 | `divide-fractions` | equal | `½ ÷ ¼`, `2`, `1 ÷ ½` | 10 · 4 | tm-fraction-divide |
| 59 | `fraction-decimal-percent` | equal | `⅗`, `0.6`, `60%` | 10 · 4 | tm-percent |
| 60 | `square-roots` | equal | `√49`, `49 ÷ 7`, `7` | 10 · 4 | tm-powers |
| P6 | `practice-grade-6` | mixed 51–60 | | 12 · 4 | |

Coverage across Grades 1–6: + − × ÷, place value, money, time, measurement units,
odd/even, multiples, primes, factors, rounding, fractions (equivalent, mixed, +, ×, ÷),
decimals, percent, area, volume, powers, order of operations, ratio, integers,
expressions, equations and square roots.

**Course:** 12 new units at the end of `course.json`, one teaching and one practice unit per
grade. Practice units come after all teaching units.

## Voice

Ages 6+, so `audioPrompt`s are spoken. About 20 fixed clips: one per mode, plus the How to
play lines, "Board clear!", "Only one space left!", "Tray full…", the shuffle line and the
three hint steps. Generated values ("3 plus 4 is 7") are **not** voiced: they can't be
pre-recorded. The equation flash shows them as text and pictures instead. The owner
records clips in Voice Studio. Claude writes `voice.json` and both locales.

## Added 2026-12-05 (v0.2.0): stars, adaptive boards, daily board, Match 4, new topics

- **Stars per board:** 3 for a clean clear; one off for a full tray, one off for opening the
  worked hint (minimum 1). Live stars sit in the game header. Board clear says "N stars in m:ss".
- **Best score per lesson:** stars across the round, then time; kept on the device
  (`internal/records.ts`, localStorage `koda.tile-match.best.v1`). "Best: 8 of 9 stars in 1:42"
  shows under the header; "New best!" when beaten.
- **Boards that adapt (teaching lessons only):** a 3-star board grows the next by one group
  (up to +2), a 1-star board shrinks it by one (down to −1). If a topic has no room, it steps
  back down. The white pill says "A bigger board" / "a smaller board" only when the size really changed.
- **Today's Board (lessons 77–82, one per grade):** one seed per local date, so every child gets
  the same board that day; the grade's equal-value topics rotate by day.
- **Match 4:** `match: 4` deals groups of 4 (topics with 4+ forms only). Lessons 70, 72–74, 76.
- **New topics:** `shapes` (L67), `tally` (L68), `clock-5` (L69), `elapsed` (L71), `solve2` (L75).
- **Hints look ahead:** the worked hint solves the board from the current state
  (`solveFrom`, 4,000-position budget) and names the next tile or the next whole group, so
  following the hints never fills the tray. Tested on two boards of every lesson.
- Lessons are appended (67–82), never inserted, so existing lesson numbers and progress stay.

## Script (Koda's lines, en / km) — 29 fixed voice clips

Khmer is a first draft; the owner checks the wording before recording. Lines marked
"text" carry generated numbers, so they show on screen with a fixed voice line.

| id | When | English | Khmer |
|---|---|---|---|
| howto-1 | How to play | Tap a bright tile. It goes to your tray. | ចុចក្រឡាភ្លឺ។ វានឹងទៅក្នុងថាសរបស់អ្នក។ |
| howto-2 | How to play | Find 3 tiles that are worth the same. | រកក្រឡា ៣ ដែលមានតម្លៃស្មើគ្នា។ |
| howto-3 | How to play | Three the same? They clear! Clear the whole board to win. | បីដូចគ្នា? វាបាត់! សម្អាតក្ដារទាំងមូលដើម្បីឈ្នះ។ |
| start-picture | board start | Match 3 pictures that are the same! | ផ្គូផ្គងរូបភាព ៣ ដែលដូចគ្នា! |
| start-equal | board start | Work out each tile. Match 3 that are worth the same! | គណនាក្រឡានីមួយៗ។ ផ្គូផ្គង ៣ ដែលមានតម្លៃស្មើគ្នា! |
| start-pair | board start | Find 2 tiles that go together! | រកក្រឡា ២ ដែលទៅជាមួយគ្នា! |
| start-property | board start | Read the rule. Match 3 that follow the same rule! | អានច្បាប់។ ផ្គូផ្គង ៣ ដែលតាមច្បាប់ដូចគ្នា! |
| start-practice | practice start | Practice time. No hints. You can do it! | ពេលហាត់។ គ្មានជំនួយទេ។ អ្នកធ្វើបាន! |
| hint-1 | Hint, step 1 | Look for tiles that are worth the same. | រកមើលក្រឡាដែលមានតម្លៃស្មើគ្នា។ |
| hint-2 | Hint, step 2 | Look at your tray. Find one more that matches. | មើលថាសរបស់អ្នក។ រកមួយទៀតដែលត្រូវគ្នា។ |
| | text | You have {expr}. That's {value}. Find another {value}. | អ្នកមាន {expr}។ នោះគឺ {value}។ រក {value} មួយទៀត។ |
| hint-3 | Hint, step 3 | These three match. Tap them! | បីនេះត្រូវគ្នា។ ចុចវាទៅ! |
| oops-look-alike | decoy taken | Careful! Look at the sign again. | ប្រយ័ត្ន! មើលសញ្ញាម្ដងទៀត។ |
| | text | {expr} is {value}, not {other}. | {expr} គឺ {value} មិនមែន {other} ទេ។ |
| oops-near | ±1 tile | So close! Count again. | ជិតហើយ! រាប់ម្ដងទៀត។ |
| oops-spread | 4+ kinds in tray | Too many kinds in your tray. Finish one group first. | ក្នុងថាសមានច្រើនប្រភេទពេក។ បញ្ចប់មួយក្រុមសិន។ |
| tray-one-left | 6 in tray | Only one space left! | នៅសល់កន្លែងតែមួយទៀតទេ! |
| tray-full | 7, no match | Tray full! Undo, or try again. | ថាសពេញហើយ! ត្រឡប់ក្រោយ ឬសាកម្ដងទៀត។ |
| shuffle | Shuffle | All mixed up! New places. | លាយឡំហើយ! កន្លែងថ្មី។ |
| match-1…4 | merge (rotates) | Match! · Nice thinking! · You worked it out! · Great eyes! | ត្រូវគ្នា! · គិតបានល្អ! · អ្នករកឃើញហើយ! · ភ្នែកមុតណាស់! |
| board-clear | board cleared | Board clear! | ក្ដារស្អាតហើយ! |
| next-board | next deal | Here comes the next board! | ក្ដារបន្ទាប់មកហើយ! |
| tip-1 | strategy | Work out every bright tile before you tap. | គណនាក្រឡាភ្លឺទាំងអស់ មុនពេលចុច។ |
| tip-2 | strategy | Finish one group before you start another. | បញ្ចប់មួយក្រុម មុនចាប់ផ្ដើមក្រុមថ្មី។ |
| tip-3 | strategy | Take the tile that opens up the most tiles underneath. | យកក្រឡាដែលបើកក្រឡាខាងក្រោមបានច្រើនជាងគេ។ |
| tip-4 | strategy | Is the third one hidden? Wait before you take two. | តើទីបីលាក់នៅខាងក្រោមឬ? ចាំសិន មុនពេលយកពីរ។ |
| tip-5 | strategy | Plus or times? Read the sign carefully. | បូក ឬគុណ? អានសញ្ញាឲ្យច្បាស់។ |
| tip-6 | strategy | Stuck? Undo or Shuffle can save you. | ជាប់គាំង? ត្រឡប់ក្រោយ ឬច្របល់ អាចជួយអ្នកបាន។ |

Each lesson also gets its own `play` copy (objective, 3 steps, kid tip, audioPrompt),
written as its phase is built. Example, lesson 28 `same-fraction`:
objective "Find fractions that are the same amount." · steps "Look at how much is
shaded." / "Halves, quarters and eighths can be equal." / "Match 3 that show the same
amount." · tip "2/4 is the same as 1/2. Imagine the pieces joined." · audioPrompt
"Match 3 fractions that show the same amount!"

## Worksheets

Paper can't stack tiles, so the printed version is **"Match the same value"**: 4 columns of
cards, and the child joins (or colours) the cards that are worth the same. It is offered
for `equal` and `pair` lessons in Phase 5.

## Files

```text
src/skills/tile-match/
  manifest.json  lessons.json  index.ts  voice.json  audio/manifest.json
  locales/en.json  locales/km.json         labels, number words, Koda lines
  internal/board.ts                        layout, solvable deal, freeTiles, reshuffle, hintGroup
  internal/values.ts                       topic ValueSpecs → value + ways to show it, decoys
  internal/layouts.ts                      pyramid, bridge, heart, turtle, rows (grid coords + layer)
  internal/classify.ts                     classifyPick → errorKind
  activities/TileMatch.tsx                 board, tray, buttons, animations
  activities/faces/*.tsx                   one small SVG component per face
  tile-match.test.ts  tile-match.board.test.ts  tile-match.values.test.ts
  tile-match.activities.test.tsx  tile-match.i18n.test.ts
src/skills/registry.ts                     + "tile-match"
src/curriculum/course.json                 + 12 units
```

## Phases — each ends with an in-app check (Chrome, 390px, light + dark, one offline round)

| Phase | Builds | Owner checks |
|---|---|---|
| **0** | `board.ts` + `layouts.ts` + `values.ts` (G1 topics) + tests (rules 1–8, every spec × 200) | nothing on screen, reviewed in Phase 1 |
| **1** | `TileMatch` engine: `picture` + `equal`, tray, undo/hint/shuffle, all animations, How to play; faces numeral, dots, tenframe, objects, word, expr; lessons 1–4, 6–10; register draft | Grade 1 plays end to end |
| **2** | `pair` + `property` modes; faces blocks, money, clock, array; lessons 5, 11–20 | Grades 1–2 complete |
| **3** | faces fraction, pie, bar, numberline, area; lessons 21–40 | Grades 3–4 complete |
| **4** | faces grid, cubes, ratio; lessons 41–60 | Grades 5–6 complete |
| **5** | 6 practice lessons, Khmer pass on every label and number word, voice plan → 0 missing, worksheets, full lint/test/build | whole skill, Grade picker, Khmer |

Scoped vitest while building, and full `npm run lint`, `npm test` and `npm run build` at
each phase gate. The skill stays `draft`. Deploying is a separate step, done only when
the owner asks.

## Review focus (things a child will hit that no lesson test pins)

1. **Tray full on the first board** for a six-year-old: rule 8 plus a free Undo means they
   can always recover.
2. **Fast double taps** while a tile is still flying: the second tap queues, and it never
   puts two tiles in one slot or takes a covered tile.
3. **390px with 4 layers and 12 groups:** tiles stay at least 44px tall, and the board
   never scrolls sideways.
4. **Khmer:** number words and Khmer digits on faces (`៧`), and `expr` tiles stay
   left-to-right.
5. **Replay:** new boards, a new theme, and no tray or undo state carried over.
