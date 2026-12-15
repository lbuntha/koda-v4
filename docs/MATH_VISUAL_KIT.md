# Math Visual Kit: 3D scenes (`src/skills/kit/world3d/`)

The shared parts every 3D activity is built from: maths first (Counting Adventure),
then science, language and art. A future Activity Studio builds scenes from the same
parts, so **everything that moves is described as data**, never as frame code in a place.

## A place in one screen

A place is a `PlaceBuilder`: it gets a `PlaceContext`, builds its things, and returns a
`PlaceHandle` (what can be tapped, `update(dt)`, `dispose()`).

```ts
export const buildOrchard = (layout): PlaceBuilder<OrchardHandle> =>
  ({ three, scene, camera, motion, avatar, motions, reactions }) => {
    const world = buildOutdoor(three, scene, motions); // sky, meadow, trees, drifting clouds
    const koda = createActor({ x: -3, y: 0, z: -2.5 });
    koda.restFacing(0);                                 // waits facing the child
    for (const leaf of leaves) motions.add(leaf, { motion: "sway" });
    const script = createScriptPlayer({ names, actors: new Map([["koda", koda]]), motions, reactions, motion });
    return {
      pickables: () => mangoes,
      async markCounted(id) {
        await script.play([
          { act: "walkTo", to: id, offset: { x: -0.6 } },
          { react: id, do: { move: "drop", floor: 0.3, to: { x: 1, z: 2 } } },
          { effect: "dust", at: id },
        ]);
      },
      update(dt) {
        script.update(dt);
        driveAvatar(avatar, koda.step(dt));
      },
      dispose() { script.cancel(); /* … */ },
    };
  };
```

World3D runs `motions` and `reactions` every frame before `update`.

## The four kinds of movement

| Kind | Where | Use it for |
|---|---|---|
| **Koda's standard moves** | `avatar/actor.ts` (`createActor`, `ACTOR_MOVES`) | everything Koda does: walk, run, jump, hop, fall, cheer, think, talk, point… Physics, springs, face toward the child. Draw with `driveAvatar`. |
| **Motions** (always on) | `motion/recipes.ts`, `ctx.motions` | ambient life: `motions.add(obj, { motion: "bob" })` |
| **Reactions** (one-off) | `motion/reactions.ts`, `ctx.reactions` | answering a tap or event: `await reactions.react(obj, { move: "hop" })` |
| **Scene scripts** (in order) | `sequence/script.ts` | moments: a list of steps naming things |

### Motions

`sway` `bob` `paddle` `drift` `spin` `pulse` `breathe` `flutter` `orbit` `swing` `wave`
`wander` `hover` `twinkle` `flicker`. All options are in `MotionRecipe`.

- Each object gets its own rhythm (`phase`), so a field of reeds never moves in step.
- Several motions on one object add up (a duck paddles *and* bobs).
- `swing` is a real pendulum (period 2π√(L/g)); `wave` passes along a row by `index`
  (counting order, reading direction); `wander` roams, stops and faces where it goes.
- `twinkle`/`flicker` give the object its own material copy, so only it glows.
- Under reduced motion nothing moves; never put meaning in a motion.
- `motions.remove(obj, keepPose)`: stop. With `keepPose` it stays where it is (a duck
  leaving the water).

### Reactions

`hop` `hopTo` `pop` `squash` `wiggle` `shake` `glow` `sink` `rise` `drop` `dropInto` `roll` `flip`
`grow` `followPath` `balance` `paintFill` `drawOn`. All options are in `Reaction`.

- Each returns a Promise that settles when done; one reaction per object at a time
  (a new one lands the old one first).
- While an object reacts, its motions pause; afterwards they carry on from its new spot
  **without a jump**.
- `flip` takes `{ onHalf }` to swap a card's face; `balance` stays tilted (a seesaw
  comparing two groups); `drawOn` draws a line or tube (letters, art).
- Under reduced motion every reaction lands at its end at once.

### Scene scripts

```ts
await player.play([
  { act: "walkTo", to: "duck-2", offset: { x: -0.6 } },
  { together: [
      { act: "point", on: true },
      { sequence: [{ wait: 0.3 }, { react: "duck-2", do: { move: "hopTo", to: "bank-2" } }] },
  ]},
  { effect: "splash", at: "bank-2" },
  { say: "two" },
]);
```

Steps: `act` (any standard move, `who` defaults to `koda`), `react`, `motion` (add/stop),
`show` (`pop`)/`hide`, `effect` (what the place offers), `run` (a place action with plain
args), `say`, `sound`, `wait`, `camera`, `together` (at once), `sequence` (one after another).

- Steps name things (`names` map) or give coordinates; `offset` nudges a spot.
- `cancel()` stops every script now and lands its reactions: call it on a new question,
  Skip, and in `dispose`.
- Reduced motion: moves land at once, waits are skipped, speech still plays.
- An unknown name skips that step and reports it (`onProblem`): a studio-written script
  never crashes a lesson.
- Scripts are plain JSON: this is the format an Activity Studio writes.

## Effects

| Effect | File |
|---|---|
| Dust puffs (footsteps, landings) | `effects/dust.ts` |
| Water rings, splashes, idle rings | `effects/water.ts` |
| Number badge over a counted thing | `effects/badge.ts` |
| Right / try-again board, star, confetti | `effects/verdict.ts` + `VerdictControls` |
| Koda's speech bubble, "Not yet" nudge | `effects/speech.ts` + `useNudge` |
| Confetti bursts | `effects/confetti.ts` |

All pool their pieces (no allocation while playing) and draw nothing under reduced motion.

## Ready-made things to build with (`props/`)

- `buildFruitTree` + `crownFront`: a leafy tree and the spots on its front where things hang.
- `buildLeafClump`: leaves that half hide something. `buildMango`. `effects/leaves`: leaves that flutter down.
- `buildBasket`: a basket with packing `slots` and a `cover` cloth for "how many are inside?".
- `buildStar`: a fat, shiny star.
- `buildCritter`: a small animal friend (long, round or pointed ears; fur and scarf colours). All the
  same size, so only *how many* differs between groups. Put always-on motions on its `body`.
- `buildSeesaw` + `tipAngle`: a seesaw or balance scale. Each side rides in one box, so only how much
  there is tips it. Tip it only for an answer that is already right: it proves, it never gives away.

## Math pictures (`pictures/`)

- `rowSlots`: counted things in a row, in counting order.
- `pairSlots`: two groups in two lines, one to one, with who is left over: more, less, the same.

## The screen around a place (`round/`)

`usePlaceRound` + `<PlaceRound>` give every place the journey in, the start card, Koda's voice
and bubble, full screen, "not yet", the verdict board and How to play. A place adds its scene
(`build`), its flat version (`flat`), the same moves as buttons (`controls`) and its own game
logic. See `counting-adventure/activities/DuckPondRound.tsx`, `OrchardRound.tsx`
and `SeesawRound.tsx`.

A scene can also tell the stage about its space:

- `keepClear()`: spots the right/wrong board must not cover (the counted row).
- `speakBelow()`: hang Koda's bubble under a spot, when what matters is overhead.
- `backdrops()`: big things behind small ones (a tree behind its fruit), so a near tap picks the fruit.

**The end of a lesson** is 3D too: `<ResultsStage>` puts Koda on a podium and pops in the earned
stars. It is the top of the standard results card, so any `SkillRound` can use it, 3D place or not:
`resultsScene={(results) => <ResultsStage results={results} />}`.

**Full screen:** use `useStageFullscreen` with `FULL_STAGE`. The whole page goes full screen and the
stage fills it at layer 45, under every popup (50 and up). Never put the stage element itself in
browser full screen: the browser then hides every popup outside it.

**Voice:** there is one speaker. A new line always stops the one before it, recorded or live, so
two voices never overlap. When a line must be heard to its end, wait for it:
`await spoken(say(line))` (it gives up after 4.5 s, so silence never holds a child).

## Moving things into places (`house/`), for any room, shop or city plot
Made for small hands; Koda's room uses it, a shop's shelves or a city plot can too.
- `furniture.ts`: pieces (size, role, where Koda stands) and slots (places); `placesFor`, `moveTo`, `putAway`, `sanitiseLayout`.
- `style.ts`: `styled(shape, style)`, one shape in another look (colour swaps + a trim); id `shape:style`.
- `placer.ts`: `createPlacer`, drag a thing: it lifts, follows the finger, is pulled over the nearest place it fits (magnet), a dotted guide shows where; let go anywhere = that place, never "missed".
- `marks.ts`: glowing places with a floating marker; `focus(id)` turns the target green.
- `grid.ts`: `createFloorGrid`, faint floor tiles while arranging (the room's structure).
- `mover.ts`: the float / pop / settle animations.
- World3D: a place's `dragThing { start(id), move(at), end(moved) }` takes a drag that starts on (or near) a thing from the camera; a press without a drag is still a tap.
- `ui/ArrangeBar`: the glass bar: hint, name buttons ("In the room", "In the box"), Undo, Start again, Choose another, Done.

## Rules

- Koda faces the child whenever waiting (`restFacing`); the camera sits in front.
- Messages to the child inside 3D are 3D (speech bubble, verdict board), sized to the
  screen and fitting their words.
- No yellow; the badge and accents use violet, sky, rose, emerald, indigo.
- A number badge goes on the thing's chest, not at its feet, where it covers the one in front.
- Nothing to count may touch the edge at phone width (390 px): check the outermost one.
- Every part is general: words come from the skill, stops and layouts are data.
