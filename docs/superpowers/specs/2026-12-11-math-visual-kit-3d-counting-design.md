# Math Visual Kit (3D) + Counting Adventure — design

Date: 2026-12-11 · Status: draft for owner approval · Mocks: https://claude.ai/artifact/KSZAzyN9srNQTQ5dpGKKi8

## 1. Intent

The owner wants children to **learn math by seeing it in 3D**, a new way to learn for Koda.
Counting comes first, then it grows to **all of grade 1–6 math**. The child plays a happy game,
but each step makes the math visible. The idea is "digital manipulatives with clear
visualisation", the way good tutoring apps (e.g. Synthesis) work, built Koda's own way: offline,
Khmer and English, on cheap phones.

Two products, built in this order:

1. **Math Visual Kit**: a shared 3D kit that any math skill uses. It holds the 3D world, the
   child's own Koda avatar with physics, the teaching flow and a growing set of **math pictures**
   (row, ten-frame, tens/ones blocks, number line, then bar model, arrays, fraction strips,
   hundred grid). It has to be easy to grow: a later skill adds places and pictures, never a new engine.
2. **Counting Adventure**: a new draft skill built on the kit, with the **same content as
   Counting**: the same 20 lessons, conceptKeys, prerequisites, standards, ranges, features and
   settings. Counting itself stays as it is.

## 2. Goals, non-goals, anti-goals

**Goals**
- Every stop follows one teaching pattern: **real things → math picture → number** (§4).
- A full teaching flow per lesson: how-to-play demo → Watch Koda (worked example) → your turn
  with help → play → correct/wrong flash → hint ladder → stop cleared (§5).
- 15 places, one per Counting technique, plus 5 Challenge nights (the practice lessons) (§6).
- The child's own Koda (bear, bunny, fox, penguin, owl GLB models) with physics (§7).
- Challenge nights can be raced with friends on the existing group-play rooms (§8).
- Learning records identical to Counting, so parent progress reports stay correct.

**Non-goals (this release)**
- Printed worksheets: they stay with the normal Counting skill.
- Any AI or network dependency in play. Koda's guide stays rule-based and offline.
- New server features. Group play reuses `/group/rooms`.
- An open world to wander. The journey is a map of stops.
- Replacing or changing Counting's lessons.

**Anti-goals (failure even if it "works")**
- **The game counts for the child.** No running totals, auto-numbering or tipping/filling
  animations before the child answers.
- Movement or 3D view adds work that isn't counting: getting lost, hidden items, unclear perspective.
- Speed beats accuracy for young children.
- It stutters or fails on a cheap Android phone, or needs the internet.

## 3. Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| A. 3D as one more activity inside Counting | Cheapest. No room for the teaching flow; nothing reusable for grades 2–6 | Rejected |
| **B. Shared Math Visual Kit + new Counting Adventure skill** | More work up front. Each later skill only adds places and pictures | **Chosen**: the owner confirmed "it must be a math visual kit and easy to grow" |
| C. One open world, walk between lessons | Most magical. Heavy on cheap phones, slow to reach a question, rewards wandering | Rejected |

## 4. The teaching pattern: real things → math picture → number

Every question has three beats:

1. **Real things.** Objects in the place (ducks, eggs, crates). The child acts on each one:
   taps to count, places, hops. Each tap gives *that* object the next number. That is the
   child's count, not the game's.
2. **Math picture.** After the child answers (or as the worked example), the objects move
   into a clean model with physics: ducks swim into a **row**, eggs drop into a **ten-frame**,
   ten crates snap into **one pallet of 100**, hops land on a **number line**.
3. **The number.** The number appears and is spoken in Khmer or English ("5 ducks").

Rules that keep counting honest:
- **Child counts, game confirms.** Totals are hidden until the answer. Pictures form after the
  answer, except in Watch Koda, where Koda does it as the model.
- **A calm counting moment.** While counting, the camera is still, motion pauses and every
  object is fully visible with no overlap. Physics and celebration happen only after.
- **One new thing per stop:** a new place with a familiar action, or a new action in a familiar place.
- **Guessing is controlled.** In early lessons (ages 4–6), the tapped count is the answer.
  Choices come later, and a stop clears only on right-first-time across the round, using
  Counting's existing scoring.

Mock: board "Real things → math picture → number" (Duck Pond, Hen House, Rice Warehouse).

## 5. Teaching flow per lesson (reuse the kit, don't rebuild)

| Moment | Existing piece | 3D treatment |
|---|---|---|
| How to play (once per activity, replay with ?) | `kit/chrome/HowToPlay` | Short animated demo in the real scene: hand swipe/tap, Koda acts |
| Watch Koda (learn with an example) | `kit/chrome/workedExample` + `SkillGuide`, copy from Counting's examples | Koda does the three beats in the scene, step by step |
| Your turn / play | `useSkillRound` + `SkillRound` | 3–5 questions (2–5 rule), help fades |
| Correct flash | `UIAnswerFlash`, common praise clips | Tick + "4 apples!", picture forms, Koda cheers or jumps |
| Wrong flash | `SkillRound` retry (same question stays) | Gentle, never harsh: "Let's count again"; tapped items glow, the missed one is outlined |
| Hint ladder | `composeHints` | Tip → contextual nudge ("you counted this duck twice") → Koda shows it |
| Stop cleared | `RoundCompleteModal` | Stars, XP, coins; the next stop opens on the map |

The guide stays the offline rule-based coach (`counting/internal/guide` pattern), with its
features `guide_coach` / `guide_voice` honoured.

## 5a. Techniques we take from Synthesis (built our own way, offline, no AI)

Synthesis Tutor (K–5) pairs a voice-guided tutor with on-screen manipulatives. Reviewers report
that the child answers by moving blocks and number lines, gets guidance on every problem rather
than just right/wrong, and that on a mistake the tutor switches to a different visual explanation
instead of repeating the same step. Reported weak spots: speech recognition mishears children,
and it is hard for children still learning to count. We adopt the techniques, not their look:

1. **Answer by doing.** Wherever the task allows, the child answers by acting on the 3D
   objects (tap to count, drag into the frame, place the missing plank, share onto plates),
   not by picking a number. Choices are for glance and speed tasks only.
2. **Talk through every step.** Koda narrates each micro-step in voice (Khmer/English) and
   waits for the child's action before going on. Lessons are many small steps, never a wall of text.
3. **Specific feedback from the child's actions.** Because the child acts on objects, the
   offline guide can see the mistake and name it: counted one twice, skipped one, stopped early,
   started counting again from 1 instead of counting on, off by one at the end. Every rule has a
   matching line and a test.
4. **On a mistake, change the picture, not just the words.** The hint ladder moves between
   representations: real things → row → ten-frame → number line (whichever the skill has).
   Rung 3 is Koda doing it in the new picture. The kit having several pictures is what makes this possible.
5. **Mistakes are safe.** Calm tone, no buzzer, no lost lives. "Let's look again."
6. **Start where the child is.** An optional quick check at the journey start places the child
   at the right stop (prerequisites still apply). Within a round, difficulty adapts inside the
   lesson's declared range, the way Tile Match's adaptive rounds do.
7. **Avoid their weak spots.** No voice-answer input (no mishearing). Stops 1–3 are very simple
   for 4–6 year olds who are still learning to count.

Sources: synthesis.com/tutor; synthesis.com/about; reviews at taleemsquare.com,
aitoolsforkids.com, homeschoolfox.com (vendor and review claims, not independent research).

## 6. The journey: 15 places + 5 Challenge nights

Same lesson ids, order, conceptKeys, `requires`, standards, `ageBand` and question ranges as
`src/skills/counting/lessons.json`. Only the place and the visual change.

| Lv | Lesson (conceptKey) | Place | Action → math picture |
|---|---|---|---|
| 1 | count-in-a-row (corresponder) | Duck Pond | Tap ducklings → **row** on the bank |
| 2 | count-scattered-objects (counter) | Orchard Maze | Walk a small maze, tap mangoes (tapped stay lit) → **row** |
| 3 | comparing-two-groups (comparer) | Seesaw Park | Count both sides, answer → seesaw tips, **pairs** line up one-to-one |
| 4 | quick-dice-patterns (perceptual-subitizer) | Dice Hill | Dice tumble, show, cloud covers → dot pattern |
| 5 | quick-dot-groups (conceptual-subitizer) | Firework Night | Fireworks hold a dot group briefly → grouped dots |
| 6 | two-color-groups (part-whole-decomposer) | Fish Pond | Two colour schools → **part + part** |
| 7 | ten-frame-5-and-more (five-benchmark) | Hen House | Eggs → **ten-frame** (5 and more) |
| 8 | making-10 (make-ten) | Bus Stop | 10-seat bus → **ten-frame** gap |
| 9 | teen-numbers (teen-composer) | Train Station | Full train of 10 + carriages → **ten + ones** |
| 10 | skip-counting-by-2s-and-5s (skip-counter) | Frog River | Hops on stones → **number line** |
| 11 | count-by-10s-up-to-100 (skip-counter) | Rocket Tower | Floors 10…100 → **number line** (vertical) |
| 12 | find-the-missing-number (pattern-continuer) | Broken Bridge | Missing plank → **number line** gap |
| 13 | make-a-ten (unitiser-ten) | Mango Factory | 10 mangoes → **one ten rod** |
| 14 | make-a-hundred (unitiser-hundred) | Rice Warehouse | 10 crates → **one hundred block** |
| 15 | build-numbers-with-hundreds-tens-ones (place-value-builder) | Building Site | Crane lifts → **hundreds / tens / ones** |
| 16–20 | practice-* (5) | Challenge nights after stops 3, 6, 9, 12, 15 | Mixed places of that group; no help, quiet (practice rules); raceable |

Mocks: boards "The 15-stop counting journey" and "1 · Journey map".

## 6b. The way in: a trail and a gate puzzle before each place (owner, 2026-12-12)

Every lesson opens with a short trail (Koda runs; the child taps to jump logs and
puddles; bumping only wobbles Koda) that ends at a **gate puzzle**. The puzzle is a
small, easier warm-up of the lesson's own idea; solving it opens the way into the
place, where the lesson's real 2–5 questions run. Child counts, game confirms —
the puzzle never counts for the child.

| Lv | Place | Gate puzzle (warm-up of the same idea) |
|---|---|---|
| 1 | Duck Pond | **Stepping stones**: tap each stone once; Koda hops and says 1, 2, 3… to cross the stream |
| 2 | Orchard | **Lantern path**: light every lantern in a scattered garden; lit ones stay lit; none missed opens the gate |
| 3 | Seesaw Park | **Two bridges**: count the planks on each, cross the one with more |
| 4 | Dice Hill | **Dice door**: a die flashes; tap the door with the same dot pattern |
| 5 | Firework Night | **Star lock**: a star group flashes; pick how many stars |
| 6 | Fish Pond | **Bead gate**: two colours of beads on a rope; how many in all |
| 7 | Hen House | **Fence posts**: fill the 5-post top row first, then the extra posts |
| 8 | Bus Stop | **Ticket**: a 10-hole ticket, some punched; punch the rest to make 10 |
| 9 | Train Station | **Coupling**: hook the full 10-car to the small cars; ten and some more |
| 10 | Frog River | **Lily pads**: hop the pads that count by 2 to reach the shore |
| 11 | Rocket Tower | **Lift buttons**: press 10, 20, 30… in order to rise |
| 12 | Broken Bridge | **Loose plank**: pick the missing number (counting by 1s) |
| 13 | Mango Factory | **Packing**: put 10 loose mangoes in a box; it becomes 1 ten |
| 14 | Rice Warehouse | **Pallet**: stack 10 boxes of ten; the forklift lifts 100 |
| 15 | Building Site | **Lift code**: build a small number (e.g. 121) on the crane hook |

Rules: one trail + puzzle per round (not per question); 20–40 seconds; a wrong
try gives the hint ladder, never a fail screen; **Skip** after the first time;
no trail in practice nights, reduced motion or the flat fallback (the puzzle
still runs, flat); a parent switch `adventure_trail` turns trails off. The trail
and the gate are kit pieces (`kit/world3d/trail`, `kit/world3d/gates`); a place
names its decorations, obstacles and gate.

Build order: A) trail + gate framework, lessons 1–3 · B) 4–6 · C) 7–9 ·
D) 10–12 · E) 13–15 · F) practice nights + races. The owner checks each in the app.

## 7. Koda avatar and physics

- Use the real models: `src/assets/models/koda*.glb` with `KODA_MODEL_URLS`, rigged by the
  existing `mazeAvatar.ts` (`bindMazeAvatar`, `discoveryPose`). The child's chosen avatar comes
  from `useKodaAvatar`. Never drawn stand-ins.
- Physics is light, hand-written and deterministic (no physics library): gravity arcs (the
  existing `GRAVITY`/`launchSpeed`), springs, squash-and-stretch, wall bump recoil, tumbling
  dice settling, items dropping into slots with one bounce, blocks snapping.
- Avatar states: idle (breathe, blink), walk (step bounce), jump (real arc), cheer (correct),
  think (head tilt on wrong; never falls, never sad), land (squash).
- `prefers-reduced-motion`: no bounce or camera moves. Instant states only.

Mock: board "Koda avatar + physics".

## 8. Count with friends (Challenge nights only)

- Reuse group play (`src/group`, `/group/rooms`, Rebus-room safety: preset nicknames,
  no chat, host accepts, parent switch "Play with others").
- The skill declares manifest feature `group_play`. Practice questions come from the room seed,
  proven by `describeGroupPlay(skill)` (same seed → same scene and questions).
- Everyone sees the same 3D scene, with each child's avatar and nickname present. Lanes show progress.
- **Ranking stays the group-play rule: most right first time, speed only breaks a tie.**
  XP comes only from each child's own answers. No hints in a race.
- A race opens for a group only after the child has cleared those stops alone.

Mocks: boards 8 · Friends join, 9 · Race, 10 · Podium.

## 9. The kit's shape (easy to grow)

Proposed layout. The builder confirms against the code.

```
src/skills/kit/world3d/          (shared, no skill imports)
  World3D.tsx          canvas mount, lazy three.js, camera presets, 2D fallback
  avatar/              GLB load + rig (moved from counting/internal/universe/mazeAvatar.ts)
  physics/             arc, spring, settle, snap helpers (pure, tested)
  pictures/            math pictures: row, tenFrame, placeValue, numberLine (Counting);
                       later barModel, array, fractionStrip, hundredGrid
  places/              place builders (pondPlace, hennery…), each = props + camera + slots
  flow/                3D adapters for HowToPlay, workedExample, flash, recount highlight
src/skills/counting-adventure/   (the new skill: manifest, lessons, index, activities, voice)
```

- **A place** is data plus a small builder: scenery, object slots, a calm-count camera and an
  action-camera. A **picture** is a function: objects + values → target positions and labels.
  A **lesson** names `place` and `picture` in `params`, and engines read them (lessons configure
  engines; no branching on level).
- Activities: one per Counting engine family (count / glance / tenframe / hops / build), each
  supporting the modes Counting supports for those lessons.
- **Question generators:** Counting's generators live inside its activity components
  (`counting/activities/*.tsx`), and skills may not import each other's internals. Move the
  pure generators into `kit/` (e.g. `kit/number/counting*.ts`), Counting imports them back
  unchanged, and its existing tests prove nothing changed. Both skills then share one source of truth.
- Performance budget: lazy-load three.js and models; low-poly primitives (as `mazeCity.ts` does);
  device pixel ratio capped at 1.5; target 30 fps on a low-end Android; on WebGL loss, fall back
  to the existing 2D fallback board.
- Offline: no remote assets. Models and art are bundled and covered by the PWA cache (verify).

## 10. Carried over from Counting

Same 20 lessons and conceptKeys; features `haptic_feedback`, `audio_speech`,
`counting_badges`, `guide_coach`, `guide_voice`, `step_context_tags`, `sound_chimes`,
`premium_lessons` (each must change behaviour here too and be tested); settings `speechRate`,
`coachPatience`, `coachMode`, `coachIdleSeconds`, `hapticIntensity`, `freeLessons`; Khmer +
English copy; voice per `docs/VOICE.md` (ages 4–8, so prompts are spoken; owner generates clips).
**Recorded voice, like Counting:** every line Koda says (intro, demo steps, Watch Koda steps,
mistake lines, hints, place names) is declared in `voice.json` and recorded as English and Khmer
clips in Voice Studio ("Make all missing"). Numbers and praise reuse the common packs.
Everything goes through `koda.speech`. The preview's browser `speechSynthesis` calls are
replaced, and live TTS is only the fallback when a clip is missing. "No voice input" in §5a
means the child never answers by speaking; Koda always speaks.
Course placement: append teaching and practice units in `course.json`. Draft status.

## 11. Delivery phases (owner checks each in the app, including 390px and offline)

0. Kit skeleton + skill shell: World3D, avatar + physics, teaching flow, and **Duck Pond** end-to-end.
1. Stops 2–3 + Challenge night 1 (count / compare).
2. Stops 4–6 + Challenge 2 (glance).
3. Stops 7–9 + Challenge 3 (ten-frame).
4. Stops 10–12 + Challenge 4 (number line).
5. Stops 13–15 + Challenge 5 (place value).
6. Race with friends (group_play) on the Challenge nights.
7. Voice declarations, full validation matrix (SKILL_DEVELOPMENT.md §11), publish when the owner says.

## 12. Calls I made (owner can change)

- New skill name "Counting Adventure", id `counting-adventure`, draft.
- 15 places as listed; local settings (mango factory, rice warehouse, river) for Cambodian kids.
- No physics library: hand-written physics for size and offline use.
- A race = the Challenge night's questions; places ranked right-first-time then speed.
- No yellow in UI; violet / emerald (correct) / soft rose (wrong).

## 13. Left to the builder

Exact camera angles and object sizes per place; low-poly object models (ducks, eggs, buses,
crates); how each Counting mode maps onto tap-to-count vs choices per ageBand, following
Counting's answer rules; the PWA cache check for GLB files; the hint copy per mode (reuse
Counting's hint ladders, with wording adapted to each place).
