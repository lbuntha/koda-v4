---
name: koda-tangram
description: Author or extend Tangram puzzles, lessons, and play modes in the Koda learning app. Use for new silhouettes, guided geometry lessons, independent practice, or changes to Tangram placement and hints.
---

# Build Tangram for Koda

Read [Koda’s skill development guide](../../docs/SKILL_DEVELOPMENT.md) for App Skill registration and release checks. Start with [the Tangram engine](../../src/skills/tangram/internal/geometry.ts) and [lesson definitions](../../src/skills/tangram/lessons.json).

## Choose the learning interaction

- **Guided matching** shows the seven slots. Use it to teach piece sizes, turns, and flipping the parallelogram.
- **Quick start** sets `params.question.tutorial: true` on fixed two-triangle puzzles (`puzzles`, played in order). The board highlights a piece, then the turn control or matching slot. Keep this walkthrough on one screen and verify it by touch.
- **Silhouette** shows the outside edge. Learners can test arrangements, undo moves, and solve with any valid tiling. The worked hint previews a piece on the board and searches for a completion when the current placement differs from the authored tiling.
- **Area and fractions** use `tangram/area` and the authored tasks in [area.ts](../../src/skills/tangram/internal/area.ts). Compare the space a shape covers and use small triangles as units.
- **Mystery shapes** are pool entries `mystery4`…`mystery7`: [mystery.ts](../../src/skills/tangram/internal/mystery.ts) joins that many pieces edge to edge from the seed, so each one is new and solvable. Use them for Grade 6 and late practice.
- **Free build** uses an empty solution array and a set of available pieces. The learner completes the build when its pieces join along shared edges.
- **Independent practice** reuses the board without hints or narration. Set `params.question.practice: true` and keep practice in its own course unit.
- For requested expansions, consider themed silhouette collections, a shared daily silhouette, or printable cutouts.

## Lesson rules

- Grades 1–6: `curricula.KH: "G1"…"G6"`, `ageBand` `[5+g, 6+g]`. A lesson only `requires` earlier lessons of its own grade. Difficulty: G1–2 Easy, G3–4 Medium, G5–6 Hard.
- **2–5 questions in every lesson** (`questionsPerRound`), tutorials and free builds included.
- Draw from a `pool`, not a fixed list ([variety.ts](../../src/skills/tangram/internal/variety.ts)). The round is seeded: a race seed gives every device the same puzzles; solo play gets a new seed each attempt. No repeats until the pool runs out, never the same entry twice in a row, and a repeated entry comes back another way round.
- `vary`: `"all"` (default, 4 turns × mirror), `"turn"`, or `"none"`. `flip: true` keeps only ways round whose answer turns the parallelogram over — use it in flip lessons. Before the flip lessons, pools may not contain the parallelogram (a test checks this).
- `trayTurns: "random"` from Grade 3, so tray pieces start turned. `starterPieces` places the first pieces of the answer for the child.
- Area tasks spread their answers (counts 2/3/4/8, left/same/right, 1/8, 1/4, 1/2). Compare tasks swap sides at random.

## Author a puzzle

1. Define a connected silhouette and one complete tiling. Check it with the solver (`solveFrom` in `internal/solve.ts`) — many tidy shapes (a 2×8 rectangle, a simple house) have no tiling on this grid. Use integer coordinates with horizontal, vertical, or 45° edges. The current engine rotates pieces in quarter turns and reflects the parallelogram. A puzzle that needs other angles requires an engine and validation update first.
2. Encode the poses in tray order, using the optional piece-index list for a subset of the seven pieces. Each pose is `[x, y, quarterTurns, flipped?]` with the origin at the top-left of its transformed bounding box. The outline and poses share an origin. The engine centers them on a 10×10 board and crops the display to fit the puzzle.
3. Verify that the pieces cover the outline exactly, that their interiors never overlap, and that matching equal-size triangles can be swapped. Keep acceptance based on occupied area. The authored tiling guides the slot display and the first choice of hint.
4. Add a lesson only when the puzzle has a new teaching goal or practice purpose. Add English and Khmer learner-facing copy. Test touch and mouse dragging, tap and keyboard placement, rotation, and any new hint or setting. The `drag_place` switch leaves tap and keyboard placement available.
5. Preserve race fairness. Every random choice (pool order, way round, tray turns, mystery shapes, area sides) comes from the round seed, and races start fresh without changing saved solo practice. Keep a new release in draft until it is ready for the Skill Manager publication workflow.

Motion lives in `activities/tangram.css`, all behind `prefers-reduced-motion: no-preference`: the held piece turns, flips and shakes on a bad spot; placed pieces drop in; a solved shape glows and its pieces cheer in turn; area units pop in after an answer.

Run `npx vitest run src/skills/tangram` while authoring. If lesson metadata changes, run `npm run skills:seed` and `docker compose restart api`. Lessons come from [`docs/TANGRAM_BUILD_PLAN.md`](../../docs/TANGRAM_BUILD_PLAN.md); once the skill is published, append lessons, never insert.
