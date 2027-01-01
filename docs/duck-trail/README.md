# Duck Trail · Koda Thinking Games

**Playable draft · Six pilot stages · English and Khmer · Ages 5–12 proposed**

With the Koda Vite dev server running, open [the stage picker](preview.html) or [Flower and Leaf](preview.html?stage=match). The preview uses a fixed seed and a demo host with no learning context. Inside Koda, look for Duck Trail in Thinking Games with draft visibility enabled.

|Plan|Match|Cross the bridge|
|---|---|---|
|![Planning a route](phone.png)|![A duckling joins the group](matching.png)|![The bridge puzzle](bridge.png)|

### Implemented pilot

[One board activity](../../src/skills/duck-trail/activities/Trail.tsx) runs three puzzles per stage. The [rules](../../src/skills/duck-trail/internal/rules.ts) use 18 authored layouts with seeded reflections. A shortest-path search sets each card budget. The [3D scene](../../src/skills/duck-trail/activities/pond.ts) and the flat fallback share the resulting moves. Tap a filled card to replace it. Undo restores the previous plan. Short runs let a child try a few steps without submitting a full answer.

|Stage|What to try|
|---|---|
|1. First Steps|Enter a three-card route. Replace one wrong turn and replay.|
|2. Lotus Pond|Go around water.|
|3. Two Little Tails|Visit two ducklings in either order.|
|4. Flower and Leaf|Match the flower before the leaf. Collecting the leaf first should stop the walk.|
|5. Bamboo Bridge|Step on the purple pad to raise the bridge.|
|6. Duck Parade|Combine matching, backtracking and a bridge.|

The full 48-stage progression below is the design target. The pilot samples later mechanics early to check whether they are fun. Future work includes the separate demonstration, drag reordering, saved plans, independent challenges, paired cards, album, shared play, worksheets and classroom review. The default voice uses the [recording list](../../src/skills/duck-trail/internal/voiceLines.ts). Have a native speaker check Khmer before release.

## Full game proposal

A duckling peeks out of the reeds. Put down three arrows. Press Play. Your own Koda character walks the route and the duckling waddles behind. Can you bring the whole family back to the dock?

![Concept art of the Koda learner leading two ducklings through a lotus pond](concept.png)

This image sets the mood, materials and character proportions. The three arrows are decorative. The playable board below defines the actual geometry. The Home screenshot supplies the personal avatar and warm palette. Keep the existing Home greeting, dashboard and City invitation intact.

## The first 30 seconds

|Time|What the child sees and does|What the game does|
|---|---|---|
|0–4 s|A duckling calls, the adult at the dock answers. The learner waves.|Show one empty duckling silhouette and an audible, replayable goal. Skip story on replay.|
|4–10 s|Tap a right arrow, then Play on a one-step demonstration.|The card lifts as the avatar walks. The little duck joins with a hop. This is a separate, unscored example.|
|10–22 s|On a fresh board, place arrows to collect the duckling and reach the dock.|Show the chosen cards. Leave the destination of each step for the child to predict.|
|22–30 s|Press Play. Watch the duckling follow or fix a turn.|On success the family splashes together. On a missed turn pause at that card. Tap it to replace it and run again.|

**The moment to get right** is when a child realizes “I can change just this arrow.” The duckling looks from the obstacle back to the learner and tilts its head. Preserve the plan. No falling into water, crying, lost lives, countdown or purchase prompt.

## A board to try on paper

Read from the top. S is the start, D a duckling, H the home dock, dots safe grass and waves water. Each arrow moves one square in screen coordinates. Use up to three arrows.

```text
       1   2   3
 A     ~   .   H
 B     S   D   .
 C     .   ~   .

 Tray  [  ] [  ] [  ]     Play
```

- Try right, down, right. The duckling joins on B2. Card 2 would enter water. Stop on B2 and mark card 2 with a ripple symbol.
- Change only card 2 to up. The same plan now reaches A3 via A2.
- Right, right, up works too. Accept both. The game checks the route the child actually takes.
- After success, offer a small optional challenge to find the other way. Replay earns no duplicate completion reward.

**Later puzzle · The sleeping bridge.** The star is a pressure pad that opens the bridge B permanently for this run. Collect both ducklings within seven moves. Dock entry ends the run.

```text
 S   .   ~   H
 .   *   B   D
 D   .   ~   .
```

One seven-step solution is down, down, right, up, right, right, up. A child who visits the pad first still needs the lower duckling. Use the counter to explain a missing passenger. Show the lit pad and lowered planks together so it is clear what changed.

## Rules and controls

1. Four big direction buttons append to a tray. Tap a filled slot then a direction to replace. Drag to reorder is optional. Also support Undo, remove, clear with undo, arrow keys, Backspace and Enter. Focus stays on the edited slot. Play accepts a partial plan.
2. The simulation always starts at S. On entering a duckling square, collect it once. Its follower animation uses the path already walked. Followers never block a tile or trigger a switch. Allow revisiting squares and turning back.
3. Stop before a blocked edge. If the plan runs out, show where the group stopped and invite another card. Reaching home early with ducks missing pauses at the dock. Allow an edit before the dock. Home with all ducks ends immediately, ignoring unused cards.
4. Step once, replay, skip animation and undo are free. Only a submitted complete attempt can create a learning result. Incomplete plans and editor taps do not count as errors. A full unsuccessful run stays on the same puzzle. Keep cards through feedback and hints.
5. With several ducks, tiny portraits pop into the goal row. On the board, compress the following line during a reversal and fade followers that cover a rule tile. At the dock, let every duck finish the walk before the reunion.
6. In later chapters a paired arrow badge means repeat this exact arrow twice. It consumes one tray slot and two walking steps. Label the limit with card outlines throughout. Illuminate both ticks as the pair runs. Stop on the first blocked tick.

## Progression

Proposed 8 chapters × 6 stages = **48 stages**. Each row lists five teaching stages followed by one fresh independent challenge. Plan three boards per early stage, two for longer stages. Age bands are playtest hypotheses. Direct entry and replay stay open.

|Chapter and suggested age|Five teaching stages in order|Independent challenge|Why it fits|
|---|---|---|---|
|1. First Steps · 5–6|One hop, two hops, up or down, turn once, fix one arrow|Find a duck on a new 3×3 board|One visible target and 1–3 taps|
|2. Lotus Pond · 5–7|Spot water, go around, turn twice, trace backward, pick another path|Visit a duck around an island|Short visual sequences with physical barriers|
|3. Two Little Tails · 6–8|Count two, visit both, reverse course, choose who goes first, return to a fork|Bring both to a new dock|Hold two goals in memory|
|4. Bamboo Bridge · 6–8|Wake the pad, cross planks, detour for a pad, revisit the bridge, combine two ducks|Solve a pad and bridge board|One visible cause changes the route|
|5. Clever Shortcuts · 7–9|Compare routes, cut a loop, predict the last square, fix a detour, fit a budget|Choose a route within the card limit|Compare plans before committing|
|6. Double Steps · 7–10|Read a pair, make a pair, stop before water, mix single and pair, compress a path|Reach home with fewer slots than steps|Recognize a repeating action|
|7. Island Detective · 8–11|Predict a stop, replace one, swap two, repair a bridge route, repair a pair|Debug an unfamiliar plan|Reason about intermediate states|
|8. Lantern Lake · 9–12|Three ducks, tricky order, two distinct pads, tight slots, two valid plans|A fresh mixed expedition|Balance several constraints without time pressure|

No new mechanic in an independent challenge. Keep the board at 3×3 through 5×5 on phones. Cap the tray at ten slots in two rows. Increase difficulty through decisions and constraints. On a small display reduce scenery first.

## Reasons to come back

- Each completed chapter adds a permanent illustrated memory to a local pond album. Open it to see the team perform a short scene, such as the smallest duck trying to copy the avatar's wave. No random prizes or streak loss.
- Give a genuine choice after a round. Continue the journey, try a new pond with the same rule, or replay the best little parade. A different family arrangement or route should change the decision even if the art stays the same.
- After the solo game works, add **Pass the Pond** on one device. One child plans, a second predicts the stopping square, both watch and swap. Keep this unranked and separate from individual mastery. A daily seeded puzzle can follow later.
- Use existing stars and coins only through Koda's normal completion event. Keep first-try performance, recovery with help and independent transfer separate. Never price a hint or reward repeated taps.

## The visual and audio brief

|Surface|Production decision|
|---|---|
|Thinking Games shelf|One illustrated square cover showing the learner, duckling and a single arrow. Use the concept as reference. Keep the face and duck in the center crop. Render the localized title as UI.|
|Puzzle|A fixed high orthographic view with north at the top. Show visible tile seams, shallow sides, soft contact shadows and a distinct dock silhouette. Place flowers and houses outside the playable rectangle. No route markings or directional glances at the solution.|
|Character|Use the active Koda avatar and outfit where supported. Make a new duckling model with round cheeks, a flat bill, webbed feet and flapping wings. Distinguish ducks with a tuft, spots or a scarf.|
|Movement|About 350 ms per step, matching foot contact to card pulses. Offset followers by a step. Add a tiny wing flap on pickup and a skippable reunion under two seconds. Reserve cinematic angles for after the solve.|
|Images|Produce one cover, eight chapter pictures and a matching transparent sprite set for avatar, ducklings, dock, water, pad states and bridge states. Reuse the sprites for the album and print diagrams where legible.|
|Phone|Koda round header, duck portraits and short goal, square stage, card tray, four direction buttons and Play. Secondary controls below the tray. Use 48 px minimum targets, dark ink, mint, lavender and white. No yellow panels.|
|Access|Static step changes for reduced motion. Screen reader announces position, obstacles, joined ducks, tray and current card. A top-down image board runs the same simulation without WebGL. Shapes carry every color distinction.|

**Proposed recording list** in English. Provide natural Khmer equivalents with native review before release. Use the shared mute and replay preferences, fixed lines and existing sound effects. Generate no audio.

- “Bring the duckling home.”
- “Bring all the ducklings home.”
- “Pick your arrows. Then press Play.”
- “Watch where each step lands.”
- “Which step reached the water?”
- “Who is still waiting?”
- “What opens the bridge?”
- “Check both steps.”
- “Try changing one arrow.”
- “You fixed the turn!”
- “Everyone’s home!”

Offer help on request or after an idle pause. Together lets the child tap through their own plan to locate the first problem and choose a replacement. Omit guided cues and examples in independent challenges. Keep accessible controls and factual feedback available.

## Developer handoff

|Koda reference|Reuse in Duck Trail|
|---|---|
|[Box Split](../../src/skills/box-split/index.ts)|One board engine, lesson parameters, fresh offline puzzles, tap and drag parity|
|[Bottle Sort](../../src/skills/bottle-sort/activities/BottleSort.tsx) and [Predict the Pour](../../src/skills/bottle-sort/activities/PredictThePour.tsx)|Undo history, reproducible deals, prediction before action, gradual hints|
|[Dot Connect](../../src/skills/dot-connect/manifest.json)|Compact spatial puzzles and optional movement help. Duck Trail permits revisiting tiles and does not require covering the board.|
|[Home hero](../../src/components/learn/ChildHomeHero.tsx) and [world3d](../../src/skills/kit/world3d/index.ts)|Use familiar avatar styling, actor motion, water and scene lifecycle. Check the existing [pond landmark](../../src/skills/kit/world3d/places/landmarks.ts) for visual continuity.|
|[Discovery](../../src/lib/gradeCourse.ts)|Register a draft skill named Duck Trail with ID `duck-trail` and `game: "logic"`. Use the existing Thinking Games shelf.|

### Build in this order

1. **Prove the game.** In `src/skills/duck-trail/internal/rules.ts` implement a pure transition on cell, collected bitmask and active pad bitmask. Store the ordered trace including failure index and repeat tick. Build six hand-authored cases covering a straight path, turn, obstacle, two valid solutions, two ducks and one bridge. Include the paper boards above. Use a plain image board first.
2. **Make one pond feel finished.** Add `activities/Trail.tsx`, controlled card tray and `scene/Pond.ts` using the existing `World3D` lazy loader. Drive both views from the same trace. Pause when hidden, cancel playback on exit or new puzzle, and preserve the editable plan on context loss. Keep Three.js out of Home and catalog bundles. Ship only a static cover to Discovery.
3. **Connect Koda.** Use `SkillRound`, `useSkillRound`, `useTogether`, `isPractice`, stable lesson and concept IDs, feature switches and the supported registration and seed flow. Add `locales/en.json`, `locales/km.json` and `internal/voiceLines.ts`. Keep puzzle rules independent of translation. Print the same board with a blank arrow tray and one worked route in the answer key. Store versioned, learner-scoped progress and resume the last plan in edit mode.
4. **Grow the bank.** In `internal/generate.ts` use a deterministic seed, chapter spec and generator version. Breadth-first search over the rule state with each legal card costing one slot. Check intermediate cells of pairs. Reject impossible layouts, decorative switches that can be bypassed in a switch lesson, trivial shortcuts, duplicate starts, and repair cases solvable without the target edit. For swap or replacement tasks enforce the edit limit separately. Use bounded attempts and validated fallback boards. Accept all valid plans. Freeze seeded and independent cases. Adapt subsequent teaching boards only.
5. **Expand after playtesting.** Build chapters 1–2 first, then bridges and multiple ducks, then optimization, debugging and the album. Delay competitive features and changes to existing games until the solo loop succeeds.

### Release gates and reusable Koda standards

- Verify both paper solutions, early dock, a blocked second tick, a switch revisited, backtracking through followers, undo after failure, exit during celebration and duplicate completion events. Check every authored puzzle and a large fixed seed sample against a separate solver.
- Inspect 320×568, 390×844 and tablet layouts in both languages, silent play, reduced motion, offline restart, slow hardware and WebGL failure. Target stable 30 fps on the selected low-end device. Measure it before promising performance.
- With guardian permission, observe at least five children in the first age band. The proposed first milestone is four finding Play and completing a fresh turn puzzle without adult instruction. Watch whether they can repair a blocked step and whether they choose another pond. Record where they hesitate. Revise before scaling.
- **For the next game**, carry over the short demonstration, immediate child control, editable attempts, quiet help, visible consequences, optional replay, shared rewards and equivalent fallback. Review Box Split first with a retained rectangle after a mistake and a short visual explanation of its area. Extract shared components only after two games need the same behavior. Keep animal animation and route logic local to Duck Trail.
