# Counting Journey — Part 1 (map, trail, gates, stops 1–3)

**Spec:** `docs/superpowers/specs/2026-12-11-math-visual-kit-3d-counting-design.md` §6, §6b. Owner approved 2026-12-12.

**Goal:** Counting Adventure plays as a learning path: journey map → trail (tap to jump) → gate puzzle → instruction card → the lesson's counting at the place. Stops 1–3: Duck Pond, Orchard, Seesaw Park.

## Global constraints
- Same rules as Phase 0 (child counts, game confirms; en+km; voice via koda.speech + voice.json; no yellow; 2–5 questions; tests for every feature; lessons copy Counting's ids/conceptKeys/requires/ranges).
- Trail + gate once per round; no trail in practice, reduced motion, or flat fallback (gate still plays flat); Skip after first time (localStorage per learner+lesson); feature `adventure_trail` (default on) turns trail+gate off.
- New shared pieces live in `kit/world3d` (journey map, trail, gate shell); stop-specific gates and places live in the skill.

## Tasks (commit each)
1. **Lesson stars to skills:** `LearnerSnapshot.lessonStars?: Record<"skill/lesson", number>`; App fills it from completed levels; fake koda option. Test.
2. **Journey phases** `kit/world3d/journey.ts` (pure): `journeyPhases({practice, motion, flat, trailOn, seenBefore})` → ordered phases `map|trail|gate|intro|play`; skip rules. Test.
3. **Trail place** `kit/world3d/places/trail.ts` + pure `trailCourse(seed)` (obstacle positions, length ≈ 15 s) and `collides(jumpHeight, obstacle)`. Koda auto-runs, tap = jump, bump = wobble. Tests for the pure parts.
4. **Journey map place** `kit/world3d/places/journeyMap.ts` + pure `mapStops(n)` (winding path positions). Stops show done (stars) / current (glow) / locked. Koda hops from previous stop to current.
5. **Gate shell** `AdventureIntro.tsx` in the skill: runs the phases, shows Skip, then the instruction card; gates are components `{ onSolved }`.
6. **Gates 1–3** (3D + flat): stepping stones (tap each stone once, Koda hops, says numbers), lanterns (light every lantern; none missed), two bridges (tap planks to number them; cross the bridge with more). Behaviour tests on flat.
7. **Orchard place** (lesson 2, scatter 5–8 mangoes on trees/grass, tap every one) via `CountPlace` with `place: "orchard"`.
8. **Seesaw Park** (lesson 3, compare): `ComparePlace` — count each seat's group (tap to number), answer Left more / Same / Right more; seesaw tips after the answer; pairs line up one-to-one.
9. Lessons 2–3 in lessons.json + course unit, locales en/km, voice.json; skill tests; browser check (desktop + 390px frame); commit.
