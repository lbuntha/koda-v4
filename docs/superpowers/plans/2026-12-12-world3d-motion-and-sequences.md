# 3D scene motion: reusable motions, reactions and scene scripts

Status: built 2026-12-12 (b4acafe3 motions+reactions, d044f0cc scripts, afa0059d Duck Pond, then scenery/map/gates + docs/MATH_VISUAL_KIT.md). Builds on 28fbcc89.
Not done: the trail had nothing hand-animated besides Koda (already standard moves), so it is unchanged; the gates' new touches are covered by tests and type check, not yet watched in the app.

## Why

Koda (the standard moves) and the effects (dust, verdict, speech) are shared kit parts.
Everything else that moves in a scene (ducks paddling, reeds swaying, clouds drifting,
a duck jumping when counted, the order things happen in) is hand-written inside each
place. That causes three problems:

1. **Not reusable.** The next skill (Orchard, Seesaw Park, a science or language game)
   would copy and edit about 150 lines of Duck Pond's frame code.
2. **Not for a studio.** A future Activity Studio can only build scenes from parts it can
   describe as data. "Reeds sway" has to be a setting, not code.
3. **Uneven quality.** Duck Pond's Koda still uses old code (no physics), so it moves
   differently from the trail and the gates.

## The goal

Any scene's life comes from three shared parts, all described as plain data:

| Part | What it does | Example as data |
|---|---|---|
| **Motions** (always on) | small loops that make a scene feel alive | `{ motion: "sway", amount: 0.06 }` on each reed |
| **Reactions** (one-off) | an object answers a tap or an event | `react("duck-2", "hop")` → jump, splash, ripple |
| **Scene scripts** (in order) | short scripted moments, step by step | Koda walks to duck 2 → duck hops to the bank → Koda says "two" |

Koda keeps the standard moves (`createActor`). After this work **every** scene uses them,
Duck Pond included.

Not in scope: an animation editor, imported animation files (glTF clips), new characters,
the Activity Studio itself.

## Design

### 1. Motions: `kit/world3d/motion/`

`createMotions(motion: boolean)` returns a set that the World3D loop steps once per frame,
so places no longer need their own update code for ambient life.

```ts
motions.add(reed, { motion: "sway", amount: 0.06, speed: 1.4 });
motions.add(duck, { motion: "paddle", radius: [0.12, 0.05], speed: 0.55 });
motions.add(cloud, { motion: "drift", along: "x", speed: 0.08, wrap: [-12, 12] });
```

Starting set (each a small, tested function of time):

| Motion | Feel | Used for |
|---|---|---|
| `sway` | rocks side to side from its base | reeds, grass, trees, flags, signs |
| `bob` | floats up and down | ducks, boats, lanterns, balloons |
| `paddle` | small oval circuit, facing the way it goes | ducks, fish, toy boats |
| `drift` | slow travel that wraps around | clouds, leaves, fish shoals |
| `spin` | turns on the spot | coins, stars, windmills, fans |
| `pulse` | gently grows and shrinks | "tap me" hints, the current stop's glow |
| `breathe` | very small rise and fall in size | resting animals and other creatures |
| `flutter` | quick small shakes | butterflies, birds, leaves |
| `orbit` | circles a centre | planets, moons, electrons; a ring of things to count |
| `swing` | pendulum swing with a real period (from its length) | pendulums, swings, seesaws |
| `wave` | a row ripples in turn, left to right | counting order, reading direction |
| `wander` | roams an area, stops now and then, faces where it goes | fish, hens, ants |
| `hover` | holds still in the air with tiny drifts | bees, birds, drones |
| `twinkle` | brightens and dims | stars, lights |
| `flicker` | quick uneven glow and height | fire, candles |

Rules built into every motion:
- **Own rhythm.** Each object gets its own phase, so twenty reeds never sway in step.
- **Additive.** A motion moves an object around its home position, so it combines with a
  reaction (a bobbing duck can still jump) and pauses while a reaction or script owns it.
- **Reduced motion.** If the device asks for less motion, motions stand still; nothing
  depends on them for meaning.
- **Cheap.** No per-frame allocation; safe for 100+ objects on a mid-range phone.

### 2. Reactions: `kit/world3d/motion/react.ts`

One-off moves with real physics (springs and gravity from `physics.ts`), returning a
Promise when done:

| Reaction | Feel |
|---|---|
| `hop` | jumps up and lands with a squash (ballistic, uses `arcHeight`) |
| `hopTo` | jumps along an arc to a spot (uses `hopPath`), e.g. a duck to the bank |
| `pop` | springs from small to full size: things appearing |
| `squash` | quick squash-and-stretch: being tapped |
| `wiggle` | happy side-to-side shake |
| `shake` | "no" shake: a wrong choice |
| `glow` | brief bright flash in its own colour |
| `sink` / `rise` | goes under or comes up (water, ground) |
| `drop` | falls with gravity and bounces to rest: mangoes into a basket, seeds into soil |
| `roll` | tumbles along and settles on a face: dice |
| `flip` | turns over like a card (swaps its face halfway): word and picture cards |
| `grow` | sprouts up with a little overshoot: plants, stacks rising |
| `followPath` | travels along points, walking or hopping: number lines, letter shapes |
| `balance` | tilts toward the heavier side on a spring, and stays: comparing groups, weight |
| `paintFill` | colour spreads into a shape: art |
| `drawOn` | a line draws itself: art, letter writing |

Plus water and ground effects in `effects/`: **ripple** (moved out of Duck Pond) and
**splash** (droplets using the confetti physics). These sit next to dust.

### 3. Scene scripts: `kit/world3d/sequence/`

A scene script is a list of steps that plays in order. Places name their actors and
objects ("koda", "duck-2", "bank-2"), and steps refer to those names:

```ts
await play([
  { koda: "walkTo", to: "duck-2" },
  { together: [
      { react: "duck-2", move: "hopTo", to: "bank-2" },
      { koda: "point", on: true },
  ]},
  { effect: "ripple", at: "bank-2" },
  { say: "two" },
  { wait: 0.2 },
  { koda: "point", on: false },
]);
```

- Steps: `koda` (any standard move), `react`, `effect`, `say`, `sound`, `wait`, `together`
  (in parallel), `camera` (fly to or look at a named spot).
- **Cancellable.** A new question, Skip or leaving the screen stops a script cleanly; no
  half-finished hops are left over.
- **Fast under reduced motion.** Moves jump to their end state; speech and sound still play.
- **Data.** Steps are JSON-safe, which is exactly what an Activity Studio will write.

### 4. World3D wiring

`PlaceContext` gains `motions` and `play`, and the World3D loop steps them along with
`place.update`. Places register names with `ctx.name("duck-2", node)`, which serves both
scripts and taps.

## Fixing the gaps

| Gap today | Fix |
|---|---|
| Duck Pond's Koda uses old code without physics | Duck Pond uses `createActor` + `driveAvatar`: walkTo, hopTo, cheer, think, restFacing toward the camera |
| Duck Pond's ducks, reeds, clouds and ripples are hand-written | `paddle` + `bob` motions; `hopTo` + ripple reaction when counted; `sway` reeds; shared ripple |
| Duck Pond's "count a duck" moment is wired by hand | one short scene script per tap |
| Clouds in `scenery.ts` hand-animated | `drift` motion |
| Journey map's current-stop glow hand-animated | `pulse` motion; lesson card uses `pop` |
| Gate props (stones, lanterns, planks) hand-animated | `bob` / `glow` / `squash` reactions |
| Trail logs and arch hand-animated | reactions where they fit (`squash` on landing) |
| No kit docs for others or a studio | `docs/MATH_VISUAL_KIT.md` animation section: motions, reactions, steps, with examples |

## Phases

Each phase ends with tests passing, strict type check clean, and a check in the running
app (desktop and phone width). The owner can look after any phase.

1. **Motions + reactions + ripple/splash.** Kit only, with unit tests for each motion's
   shape (stays near home, own phase, still under reduced motion) and each reaction's
   physics (lands where told, finishes, resolves its Promise).
2. **Scene scripts.** Tests for order, `together`, cancel mid-step, reduced-motion fast
   path, and an unknown name failing safely (skips the step and logs it in dev).
3. **Duck Pond rebuilt on the kit.** Koda on the standard moves; ducks, reeds and ripples on
   motions and reactions; the count moment as a script. The existing Count Place tests
   must still pass unchanged: same lesson, same answers, same order.
   *Check:* side-by-side screenshots before and after; Koda's face toward the child.
4. **Other scenes onto the kit.** Scenery clouds, the journey map, gates and trail. Each
   place file should get shorter.
5. **Docs.** The kit animation guide, so the next skill (and later the studio) uses
   motions and scripts instead of frame code.

Phase 3 is the largest; phases 4–5 are smaller.

## Risks and how they are handled

- **Duck Pond feels different after the rebuild.** Phase 3 keeps the lesson logic
  untouched and compares before and after in the app; any timing the child relies on
  (number said as the duck lands) is a script step with a test.
- **Phones slow down.** Motions allocate nothing per frame; check frame time on the 390px
  view with a full Duck Pond (6 ducks, reeds, clouds).
- **Two systems moving one object.** One owner at a time: a reaction or script pauses that
  object's motion and resumes it after.

## Decisions for the owner

1. Motion list: owner asked for my recommendation (2026-12-12); orbit, swing, wave, wander,
   hover, twinkle, flicker and the reactions drop … drawOn were added.
2. Deploy 28fbcc89 (3D bubble, zoom, verdict, fullscreen) to the VPS **now** so you can
   test on your phone while this is built, or wait and deploy together?
