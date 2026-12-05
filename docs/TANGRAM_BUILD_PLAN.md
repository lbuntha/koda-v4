# Tangram — levels, question counts and variety plan

> Status: **built 2026-12-05, v0.4.0, draft, uncommitted.** All four phases plus motion.
> Tests: `npx vitest run src/skills/tangram` (118 pass). Checked at 390px in the app.
> Changes from the plan: every lesson has **2–5 questions** (owner rule) — the tutorial
> and both design lessons now have 2; flip lessons use `flip: true` so the answer always
> needs a flip (the audit found "Mirror the Arrow" never did); area answers were spread
> (count 2/3/4/8, fractions 1/8·1/4·1/2) because "3" and "1" were never right; a resumed
> solo practice continues with fresh puzzles rather than storing its seed; lesson icons
> `shapes`/`target` were added to `lessonIcons.ts` (they showed "?"). Voice and
> worksheets are still to do.

## Why

A review on 2026-12-05 found:

- **24 of 32 lessons have one puzzle.** A two-piece square takes about 10 seconds, then
  the lesson is over (up to +40 XP).
- **Nothing is random.** Every play shows the same puzzles in the same order, the same
  way round, with the tray pieces all unturned. The race seed only rotates which puzzle
  comes first.
- **Practice repeats the lesson.** Practice replays the exact puzzles just taught, so it
  tests memory. (`pairSquare` is in lessons 5, 8 and 10; `band` in 17, 20 and 23.)
- **No grade steps.** Every lesson is ages 7–12. There is no Grade picker, and the
  hardest lesson is a 7-piece shape the child has already built with lines inside.
- **Order is wrong.** Lessons 1–4 (all 7 pieces, labelled Easy, Medium, Hard, Hard) come
  before "Learn the Controls" (lesson 5).

The difficulty dials themselves are good and stay: number of pieces (2 → 3 → 7),
pieces already placed for the child, lines inside versus outline only, and turning
before flipping.

## Scope

| Phase | What | Engine change? |
|---|---|---|
| 1 | Random puzzles, orientations and tray turns, seeded for races | no |
| 2 | New lesson table: Grade 1–6, question counts, order, a real Hard tier | no |
| 3 | Generated "mystery" outlines for Grade 6 and practice | small (draw outline from cells) |
| 4 | Small fixes: no yellow piece, kid-friendly status line | no |

**Not in this plan** (each needs its own plan): picking up and moving a placed piece,
45° turns, and picture puzzles (animals, people, Cambodian themes). The grid only
allows 90° turns, so most classic pictures can't be built. A solver check on
2026-12-05 confirmed that a 2×8 rectangle and a simple house shape have no tiling on
this grid. Voice (the owner records it in Voice Studio) and worksheets also come later.

## Phase 1 — Variety

Follows Tile Match (`src/skills/tile-match/activities/TileMatch.tsx`, `internal/rng.ts`).

**Seed**
- `seed = setup.seed ?? freshSeed()`. A race or preview passes a seed, so every device
  gets the same puzzles, orientations and tray turns. Solo play gets a new seed on each
  attempt.
- Question *i* uses `${seed}:${i}`, so a question stays the same while it's on screen
  (re-renders, a hint opening, StrictMode).
- Resumable solo practice must keep its seed so a resumed round shows the same puzzle.
  How to store it is checked against `PracticeProgressAPI` during the build.
- `raceOrder` is replaced by the seeded pick.

**New lesson params (in `params.question`)**

| Param | Meaning | Default |
|---|---|---|
| `pool` | Puzzle ids to draw from. Replaces `puzzles` (which stays readable, as a fixed list). | — |
| `questionsPerRound` | How many to draw. No repeats within a round. Never the same shape twice in a row. | — |
| `vary` | `"none"` (fixed, tutorial only), `"turn"` (4 turns), `"all"` (4 turns × mirror) | `"all"` |
| `trayTurns` | `"zero"` (all pieces start unturned) or `"random"` | `"zero"` |

**Rules**
- An orientation is made by `transformed()` in `internal/geometry.ts`, which already
  builds turned and mirrored copies. The inside lines and the hint solution turn with it.
- **Mirror rule:** a mirrored puzzle only needs a flip if it uses the parallelogram.
  Before the flip lessons, mirror is allowed only when the parallelogram isn't in the
  puzzle. (A mirrored triangle or square is just a turn.)
- Orientations that give the same picture (a square has several) count once.
- `trayTurns: "random"` from Grade 3. Grades 1–2 keep unturned pieces so the turn
  lessons stay clear.
- **Area questions:** a "compare" question randomly swaps left and right, and the answer
  swaps with it. Count and fraction lessons draw from a pool. The answer button order
  stays fixed (2·3·4, left·same·right, ¼·½·1) because that order is natural.

## Phase 2 — Lesson table

Grade bands follow Koda's other graded skills: `curricula.KH: "G1"…"G6"`, which turns on
the Grade picker. Within a grade, lessons only require earlier lessons of that grade.
Manifest ages change from 7–12 to **6–12**.

**Question count rule:** 2–3 pieces → 3 puzzles; 7 pieces → 2; area → 4; practice →
3–4; tutorial and free design → 1. Goal: about 3–5 minutes per lesson.

**Difficulty label:** Grade 1–2 Easy, 3–4 Medium, 5–6 Hard. Free design is Medium,
because it's open-ended, not hard.

Every shape marked ✓ was solved by the engine's own solver (`solveFrom`) on 2026-12-05.

| # | Lesson | Grade | Pieces | Help | Pool (each in random orientations) | Qs |
|---|---|---|---|---|---|---|
| 1 | Learn the Controls | G1 | 2 small | tutorial, fixed | `pairSquare` | 1 |
| 2 | Two Make a Triangle | G1 | 2 small | lines | `pairTriangle`, `pairSquare`, `doubleSlant` ✓ | 3 |
| 3 | Big and Big *(new)* | G1 | 2 large | lines | `duoLarge`, large diamond ✓, large parallelogram ✓ | 3 |
| 4 | A Quarter Turn | G1 | 2 | 1 placed | lessons 2–3 pool | 3 |
| 5 | Practice: Grade 1 | G1 | 2 | lines, no hints | lessons 2–3 pool | 4 |
| 6 | Three Make a Square | G2 | medium + 2 small | lines | `trioSquare`, triangle ✓, parallelogram ✓ | 3 |
| 7 | Turn to Fit | G2 | 3 | 1 placed | lesson 6 pool | 3 |
| 8 | Flip the Slant | G2 | parallelogram | lines | `slant` (mirror on: the point of the lesson) | 3 |
| 9 | Flip, Then Turn | G2 | parallelogram + 2 small | lines | parallelogram-and-triangles ✓ | 3 |
| 10 | Practice: Grade 2 | G2 | 2–3 | lines, no hints | lessons 6–9 pool | 4 |
| 11 | Build a Square | G3 | 7 | lines | `square` | 2 |
| 12 | Turn and Flip | G3 | 7 | lines | `arrow` | 2 |
| 13 | Mirror the Arrow | G3 | 7 | lines, 2 placed | `arrow` (mirror on) | 2 |
| 14 | Build a Banner | G3 | 7 | lines, 2 placed | `band` | 2 |
| 15 | Practice: Grade 3 | G3 | 7 | lines, no hints | lessons 11–14 pool | 3 |
| 16 | Start at a Corner | G4 | 2 large | outline only | lesson 3 pool | 3 |
| 17 | Small Silhouettes *(new)* | G4 | 3 | outline only | lessons 6–9 pool | 3 |
| 18 | Triangle Silhouette | G4 | 7 | outline, 2 placed | `triangle` | 2 |
| 19 | Measure in Triangles | G4 | — | area | all count tasks | 4 |
| 20 | Practice: Grade 4 | G4 | 3–7 | outline, no hints | lessons 16–18 pool | 3 |
| 21 | Sideways Silhouette | G5 | 7 | outline | `triangle`, `square` | 2 |
| 22 | Rethink the Banner | G5 | 7 | outline | `band`, `arrow` | 2 |
| 23 | New Shapes *(new)* | G5 | 7 | outline | hexagon ✓, right trapezoid ✓ | 2 |
| 24 | Same Area, Different Shape | G5 | — | area | all compare tasks | 4 |
| 25 | Halves and Quarters | G5 | — | area | all fraction tasks | 4 |
| 26 | Practice: Grade 5 | G5 | 7 | outline, no hints | lessons 21–23 pool | 3 |
| 27 | Mystery Shapes *(new)* | G6 | 4–5 | outline | generated (Phase 3) | 3 |
| 28 | Mystery Seven *(new)* | G6 | 7 | outline | generated (Phase 3) | 2 |
| 29 | Design with Three | G6 | 3 | free design | — | 1 |
| 30 | Design with Seven | G6 | 7 | free design | — | 1 |
| 31 | Practice: Final Mix | G6 | 7 | outline, no hints | lessons 21–23 + generated | 4 |

31 lessons. Existing ids are kept where a lesson carries over (`learn-the-controls`,
`build-a-square`, …), so translations carry over. Dropped: `practice-tangram`,
`one-quarter-turn` / `two-quarter-turns` (merged into lesson 4), `practice-turns`,
`practice-reflections`, `practice-seven-pieces`, `practice-silhouettes`, `practice-area`,
`same-square-new-layout`, `upside-down-triangle`, `arrow-to-the-sky` (their shapes live
on as orientations). Reordering is safe because the skill was never published. Once it
is, lessons are only appended.

New English + Khmer strings are needed for the new lessons (titles, concepts, prompts),
in both `locales/*.json`, plus the 3 new outline names.

## Phase 3 — Generated mystery outlines

- Build a shape by placing N pieces one at a time, each joining the shape along a full
  shared edge, at a random spot and turn (seeded). The placement is the solution, so
  every shape is solvable by construction.
- Reject a shape that has a hole, is wider or taller than the board, is a curated shape
  in any orientation, or is too dull (for example a plain rectangle, checked by how much
  of its bounding box it fills).
- The silhouette is drawn from its covered cells: an SVG path of the boundary edges,
  instead of the hand-written `outline` polygon. Hints and the "any valid tiling" check
  already work from cells, so they need no change.
- Same seed → same shape, so races stay fair.

## Phase 4 — Small fixes

- **No yellow:** small triangle 1 (`#ffe27a` / `#d59323`) and the `tangram-quest`
  thumbnail's yellow piece get a non-yellow colour (a coral red, checked next to the
  pink piece). Shown in the app before it's final.
- **Status line:** visible text becomes kid wording ("Turn it to fit", "Tap where it
  goes"). The row/column/degrees sentence stays for screen readers only.
- Restart the API (`docker compose restart api`) so the Studio stops showing
  "offline manifest" and the "?" icons.

## Tests

- Every pool entry × every allowed orientation: covers its outline exactly, pieces don't
  overlap, and `solveFrom` finds a tiling.
- Same seed → same puzzles, orientations and tray turns. Different seeds → different
  rounds. No repeats within a round. Never the same shape twice in a row.
- Mirror rule: no lesson before Flip the Slant ever needs a flip.
- Generated shapes: 500 seeds each — solvable, no holes, fit the board, none equal a
  curated shape.
- Area: the answer swaps when left and right swap.
- Lesson table: grades, ages, `requires` only within a grade, question counts, en + km
  keys present.
- Check in the running app at 390px (localhost:3001): one lesson per grade, a race
  preview with a fixed seed, and a resumed practice.

Scoped while building: `npx vitest run src/skills/tangram`. Full suite and lint at the
end. After lesson changes: `npm run skills:seed` + `docker compose restart api`.
