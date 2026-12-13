# Math Visual Kit — Phase 0 (kit skeleton + Duck Pond) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A draft skill `counting-adventure` whose first lesson (Count in a row → **Duck Pond**) plays end to end in 3D on the shared Math Visual Kit: the child taps each duckling, it gets its number (recorded voice), the counted ducks hop into a **row** on the bank, and "5 ducks" is shown and spoken, with the full teaching flow (how-to-play demo, Watch Koda example, hints, flashes, round complete).

**Architecture:** Shared, skill-free 3D code goes in `src/skills/kit/world3d/` (React mount with lazy three.js and a 2D fallback, avatar rig, physics helpers, math pictures). The skill `src/skills/counting-adventure/` owns places (Duck Pond), its activity (`count`), lessons, copy and voice. Lessons configure the activity through `params.place` and `params.question`, never by level number.

**Tech Stack:** React 19 + TypeScript, three.js 0.187 (already a dependency, lazy-loaded), vitest + Testing Library, existing skill kit (`useSkillRound`, `SkillRound`, `HowToPlay`, `composeHints`, `skillLocales`, `registerSkillVoice`).

**Spec:** `docs/superpowers/specs/2026-12-11-math-visual-kit-3d-counting-design.md` (§4, §5, §5a, §7, §9, §10, §11 phase 0).

## Global Constraints

- Follow `docs/SKILL_DEVELOPMENT.md` §0 rules: `requires` takes conceptKeys; `params.level` contiguous from 1; `iconTone` ∈ amber, cyan, indigo, purple, pink, emerald; gate the skill's own `speech.say` on `audio_speech`; `assets/` flat; every declared feature changes behaviour and has a test; `expected` on every question; register in `registry.ts` **and** `course.json`.
- 2–5 questions per lesson (owner rule). Duck Pond: `questionsPerRound: 5`.
- Same lesson content as Counting: id `count-in-a-row`, conceptKey `corresponder`, `requires: []`, standards `CCSS.K.CC.B.4a`, `CCSS.K.CC.B.4b`, `CCSS.K.CC.B.5`, trajectoryLevel `corresponder`, ageBand `[4, 6]`, `countRange [3, 6]`.
- **Child counts, game confirms:** no running total, no auto-numbering, and no row animation before the child has tapped every duck. Numbers appear only on ducks the child tapped.
- Calm counting moment: camera fixed during counting, every duck fully visible, no overlap.
- No imports from `src/skills/counting/` inside `counting-adventure` or `kit/` (skills never import each other's internals).
- No network in play; no new npm dependency; three.js loads only via dynamic `import("three")`.
- All learner-facing copy in `locales/en.json` **and** `locales/km.json` (natural Khmer, as a Cambodian child would say it). No yellow/amber text or UI colour; no emoji (SVG/3D only).
- `prefers-reduced-motion`: no hops/bounces/camera moves; states change instantly.
- Status `draft`. No worksheet adapter (3D cannot print; Counting keeps worksheets).
- Every spoken line goes through `koda.speech` (recorded clips via `voice.json`); never `window.speechSynthesis`.
- Commit only the files each task names (the tree has unrelated uncommitted work; never `git checkout` tracked files).

## Review Focus

1. **WebGL missing or lost mid-round** (old phones, jsdom) → the round still completes on the 2D fallback with the same buttons, and nothing throws. Test in Task 6 and Task 8.
2. **Double tap / repeat tap on a counted duck** → not counted again, no submit, a short "already counted" refusal; it never reaches `learning.answered`. Test in Task 8.
3. **StrictMode double mount** → one scene and one avatar, disposed on unmount (no duplicate canvases, no leaked render loop). Test in Task 6.
4. **Reduced motion** → ducks appear in the row with no animation, and the round still advances (no wait on an animation that never runs). Test in Task 8.
5. **Narrow phone (360–390px)** → the canvas fits with no horizontal scroll, and tap targets (fallback buttons and the 3D pick radius) are ≥44px. Checked in Task 10 in the real app.

---

### Task 1: Shared count picker in the kit

Duck Pond needs Counting's count rule (`countRange` or a default) without importing Counting.

**Files:**
- Create: `src/skills/kit/number/counts.ts`
- Create: `src/skills/kit/number/counts.test.ts`
- Modify: `src/skills/kit/index.ts` (export it)
- Modify: `src/skills/counting/activities/TouchOrbit.tsx:216` (use it; behaviour unchanged)

**Interfaces:**
- Produces: `countInRange(range: readonly [number, number] | undefined, fallback: readonly [number, number], random?: () => number): number`. Integer in `[lo, hi]` inclusive. Throws `RangeError` when `lo > hi` or either bound is not a positive integer.

- [ ] **Step 1: Write failing tests** in `counts.test.ts`:
  - `countInRange([3, 6], [1, 2], () => 0) === 3` and `countInRange([3, 6], [1, 2], () => 0.9999) === 6`
  - `countInRange(undefined, [5, 8], () => 0) === 5`
  - over 500 draws with `Math.random`, every value ∈ [3,6] and all four values seen
  - `expect(() => countInRange([6, 3], [1, 2])).toThrow(RangeError)`
- [ ] **Step 2:** `npx vitest run src/skills/kit/number/counts.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement and export from `kit/index.ts`. In `TouchOrbit.tsx` replace `rangeOr(setup.countRange, mode === "scatter" ? 5 : 3, mode === "scatter" ? 8 : 7)` with `countInRange(setup.countRange, mode === "scatter" ? [5, 8] : [3, 7])`.
- [ ] **Step 4:** `npx vitest run src/skills/kit/number src/skills/counting` → PASS (Counting's existing tests prove nothing changed).
- [ ] **Step 5:** Commit `feat(kit): shared countInRange; counting uses it`.

### Task 2: Physics helpers (pure)

**Files:**
- Create: `src/skills/kit/world3d/physics.ts`, `src/skills/kit/world3d/physics.test.ts`

**Interfaces:**
- Produces:
  - `type Vec3 = { x: number; y: number; z: number }` (y is up, three.js convention)
  - `GRAVITY = 8.8`
  - `arcHeight(t: number, launch: number, gravity = GRAVITY): number`: `max(0, launch*t − ½·g·t²)`
  - `airTime(launch: number, gravity = GRAVITY): number`: `2·launch/g`
  - `hopPath(from: Vec3, to: Vec3, t: number, height: number): Vec3`: t∈[0,1] clamped; x/z lerp; y = lerp + `4·height·t·(1−t)`
  - `springStep(s: { x: number; v: number }, target: number, dt: number, stiffness = 180, damping = 18): { x: number; v: number }` (semi-implicit Euler)
  - `squash(t: number): { xz: number; y: number }`: landing squash over t∈[0,1]; `t=0 → {xz:1.13,y:0.84}`, `t≥1 → {xz:1,y:1}`, volume ≈ preserved (`xz²·y` within 5% of 1)

- [ ] **Step 1: Failing tests:**
  - `arcHeight(0,1.68)===0`; `arcHeight(airTime(1.68),1.68)` ≈ 0 (±1e-9); peak at `t=airTime/2` greater than at `airTime/4`
  - `hopPath(a,b,0)` equals a; `hopPath(a,b,1)` equals b; at 0.5 `y === (a.y+b.y)/2 + height`; t=-1 and t=2 clamp
  - spring from x=0 to target 1 with dt=1/60 is within 0.01 of 1 after 120 steps and never exceeds 1.25
  - `squash` endpoints and the volume rule at t = 0, .25, .5, .75, 1
- [ ] **Step 2:** `npx vitest run src/skills/kit/world3d/physics.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat(world3d): physics helpers`.

### Task 3: Row picture (pure)

**Files:**
- Create: `src/skills/kit/world3d/pictures/row.ts`, `src/skills/kit/world3d/pictures/row.test.ts`

**Interfaces:**
- Consumes: `Vec3` (Task 2).
- Produces: `rowSlots(count: number, opts: { center: Vec3; spacing: number; maxPerRow?: number; rowGap?: number }): Vec3[]`: `count` positions centred on `center` along +x, wrapping to a new row (toward −z by `rowGap`, default = spacing) after `maxPerRow` (default 10); slot i is the i-th counted object (left to right).

- [ ] **Step 1: Failing tests:** count 5, spacing 1, center (0,0,0) → x = [-2,-1,0,1,2], all z=0; count 12 maxPerRow 10 → first 10 in row z=0, last 2 at z=-1, left-aligned with slot 0; count 0 → []; negative count → RangeError.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** `npx vitest run src/skills/kit/world3d/pictures` → PASS.
- [ ] **Step 5:** Commit `feat(world3d): row picture slots`.

### Task 4: Avatar rig moves into the kit

The preview's rig (`counting/internal/universe/mazeAvatar.ts`, uncommitted) becomes shared.

**Files:**
- Create: `src/skills/kit/world3d/avatar/rig.ts` (contents of `mazeAvatar.ts`, renamed exports), `src/skills/kit/world3d/avatar/rig.test.ts` (from `mazeAvatar.test.ts`)
- Create: `src/skills/kit/world3d/avatar/loadAvatar.ts`, `src/skills/kit/world3d/avatar/clothes.ts`, `src/skills/kit/world3d/avatar/clothes.test.ts`
- Delete: `src/skills/counting/internal/universe/mazeAvatar.ts`, `mazeAvatar.test.ts`
- Modify: `src/skills/counting/internal/universe/worldScene.ts` (import from the kit; `avatarClothes` comes from `clothes.ts`)

**Interfaces:**
- Produces:
  - `bindAvatarRig(model: Group, sleeveColor: string, padColor: string): (pose: AvatarPose) => void` (was `bindMazeAvatar`)
  - `reactionPose(elapsed: number, still: boolean): { delight: number; wave: number; jump: number; landing: number }` (was `discoveryPose`; uses `GRAVITY` from Task 2)
  - `type AvatarPose = { stride: number; blink: number; delight: number; wave: number; landing: number }`
  - `AVATAR_CLOTHES: Record<KodaAvatarId, { suit: string; shoe: string; sole: string }>` (values from `worldScene.ts` `avatarClothes`)
  - `loadKodaAvatar(three: typeof import("three"), avatar: KodaAvatarId, signal: AbortSignal): Promise<KodaAvatarHandle>`
  - `interface KodaAvatarHandle { root: Object3D; setPose(p: Partial<AvatarPose> & { jump?: number; squash?: number; tilt?: number }): void; dispose(): void }`: builds legs and stand-in exactly as `worldScene.ts` lines 431–455, swaps in the GLB (`KODA_MODEL_URLS`, scale to 1.55 tall, hide `FootL/FootR`) as lines 623–641 do, and keeps the stand-in if loading fails. `tilt` rotates the head on z (the "think" pose); `squash` scales the body by `squash()` from Task 2.
- [ ] **Step 1:** Move the test and adjust its names; add `clothes.test.ts`: every id in `KODA_AVATAR_IDS` (from `src/lib/kodaAvatarIds`) has an entry with three `#rrggbb` colours.
- [ ] **Step 2:** `npx vitest run src/skills/kit/world3d/avatar` → FAIL.
- [ ] **Step 3:** Move/rename and implement `loadKodaAvatar`; update `worldScene.ts` imports. The 3D Adventure preview in Skill Studio must still work.
- [ ] **Step 4:** `npx vitest run src/skills/kit/world3d src/skills/counting` → PASS; `npx tsc --noEmit` → 0 errors.
- [ ] **Step 5:** Commit `refactor(world3d): avatar rig and loader shared in the kit`.

### Task 5: Duck Pond layout (pure)

**Files:**
- Create: `src/skills/counting-adventure/internal/places/duckPondLayout.ts`, `duckPondLayout.test.ts`

**Interfaces:**
- Consumes: `Vec3`, `rowSlots`.
- Produces:
  - `POND = { minX: -3, maxX: 3, minZ: -1.2, maxZ: 1.6 }` (water area; the bank is z < −1.6)
  - `duckPondLayout(count: number, random?: () => number): { swim: Vec3[]; bank: Vec3[] }`: `swim` = `count` duck positions in the water, jittered-grid (the TouchOrbit `scatterPlaces` method: cells, shuffle, jitter ≤ 1/8 cell) so no two ducks are closer than **0.9** (duck footprint 0.7); `bank` = `rowSlots(count, { center: {x:0,y:0.12,z:-2.1}, spacing: 0.95 })`.

- [ ] **Step 1: Failing tests:** for counts 3..6 and 200 seeds: every swim point inside `POND`; pairwise distance ≥ 0.9; `bank.length === count`; bank points have z = −2.1 and are left-to-right; count 0 → empty arrays; count 13 → RangeError (pond holds at most 12).
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** `npx vitest run src/skills/counting-adventure/internal` → PASS.
- [ ] **Step 5:** Commit `feat(counting-adventure): duck pond layout`.

### Task 6: `World3D` mount with 2D fallback

**Files:**
- Create: `src/skills/kit/world3d/World3D.tsx`, `src/skills/kit/world3d/supportsWebGL.ts`, `src/skills/kit/world3d/World3D.test.tsx`, `src/skills/kit/world3d/index.ts` (exports Tasks 2–4 and 6)
- Modify: `src/skills/kit/index.ts` (re-export `./world3d`, types only plus `World3D`, so three.js stays lazy)

**Interfaces:**
- Produces:
  - `supportsWebGL(): boolean`: `WebGL2RenderingContext` exists and a test canvas returns a `webgl2` context.
  - `interface PlaceContext { three: typeof import("three"); scene: Scene; camera: PerspectiveCamera; motion: boolean; avatar: KodaAvatarHandle; signal: AbortSignal }`
  - `interface PlaceHandle { pickables(): ReadonlyMap<string, Object3D>; update(dt: number, now: number): void; dispose(): void }`
  - `type PlaceBuilder<H extends PlaceHandle> = (ctx: PlaceContext) => H`
  - `World3D<H extends PlaceHandle>(props: { build: PlaceBuilder<H>; label: string; fallback: React.ReactNode; onReady?(handle: H): void; onPick?(id: string): void; onLost?(): void }): JSX.Element`
  - Behaviour: renders `fallback` until the scene is ready, and permanently when `supportsWebGL()` is false or the context is lost (then calls `onLost`). Dynamic-imports `three`, creates a renderer (DPR capped at 1.5, `antialias: true`), `ResizeObserver` sizing, one rAF loop calling `handle.update`, avatar via `loadKodaAvatar(useKodaAvatar())`. A tap (pointer down/up < 22px, the preview's threshold) raycasts `pickables()`; a hit within the object or a 44-CSS-px screen radius calls `onPick(id)`. Aborts, disposes geometries, materials and renderer on unmount. `motion` = `!matchMedia("(prefers-reduced-motion: reduce)").matches`.
- [ ] **Step 1: Failing tests** (jsdom has no WebGL):
  - renders the `fallback` node and calls neither `build` nor `onReady`
  - inside `<React.StrictMode>`, mount + unmount leaves no `canvas` in the document and no pending rAF (spy on `requestAnimationFrame`/`cancelAnimationFrame` balanced)
  - with `supportsWebGL` mocked true and `three` mocked to throw on import → still renders `fallback` and calls `onLost`
- [ ] **Step 2:** `npx vitest run src/skills/kit/world3d/World3D.test.tsx` → FAIL.
- [ ] **Step 3:** Implement (reuse the preview's patterns: `worldScene.ts` renderer setup, `CountingAdventure.tsx` swipe/tap threshold and `webglcontextlost` handling).
- [ ] **Step 4:** run → PASS.
- [ ] **Step 5:** Commit `feat(world3d): World3D mount with lazy three.js and 2D fallback`.

### Task 7: Skill shell: manifest, lesson, locales, voice, registration, course

**Files:**
- Create: `src/skills/counting-adventure/manifest.json`, `lessons.json`, `index.ts`, `voice.json`, `audio/manifest.json` (`{}`), `locales/en.json`, `locales/km.json`, `internal/i18n.ts`, `counting-adventure.test.ts`
- Modify: `src/skills/registry.ts` (append `"counting-adventure"` to `SKILL_IDS` after `"tangram"`), `src/curriculum/course.json` (append unit)

**Interfaces:**
- manifest: `id "counting-adventure"`, `name "Counting Adventure"`, `status "draft"`, `category "core"`, `author "Koda Math Lab"`, `tagline "Count in 3D: real things, math pictures, numbers."`, `audience {ages:[4,8], category:"number-sense"}`, `topics ["numbers","counting"]`, `teaches ["corresponder"]` (grows each phase), `requires []`. `features`: copy Counting's `haptic_feedback`, `audio_speech`, `counting_badges`, `guide_coach`, `guide_voice`, `sound_chimes` entries verbatim (Phase 0 implements and tests these six; `step_context_tags` and `premium_lessons` arrive with the lessons that use them). `settings`/`settingsSchema`: copy Counting's `speechRate`, `hapticIntensity`, `coachPatience`, `coachMode`, `coachIdleSeconds`.
- lessons.json: one lesson, the Counting lesson `count-in-a-row` copied with `activity: "counting-adventure/count"`, `params.level: 1`, `params.place: "duckPond"`, `params.question: { countRange: [3, 6], questionsPerRound: 5, mode: "row" }`, `params.play` rewritten for the pond (`targetObjective`, `stepByStep` ×3, `kidTip "Give each duck one number."`, `audioPrompt "Count the ducks! Tap each duck once."`, `prompts.default "Tap each duck. Count as you go!"`), `iconName "star"`, `iconTone "cyan"`, everything else identical.
- course.json: `{ "id": "u216", "unitNumber": 216, "title": "Unit 216: Counting Adventure — Duck Pond", "description": "Count in 3D: tap each duck", "icon": "kit-target", "lessons": ["counting-adventure/count-in-a-row"] }`.
- `internal/i18n.ts`: `export const { t: ta } = skillLocales("counting-adventure");`
- Locale keys (en + km): `pond.name`, `pond.prompt {count}`, `pond.counted {count}` ("{count} ducks!"), `pond.already` ("You already counted that duck."), `pond.hint.find {count}` ("You have counted {count}. Find a duck with no number."), `pond.hint.show` ("Watch: the counted ducks go to the bank. The ones still swimming need a number."), `pond.example.question`, `pond.example.step1..3`, `pond.example.solution`, `pond.demo.tap`, `pond.demo.number`, `pond.demo.row`, `duck.label {n}` ("Duck {n}"), `duck.counted {n}` ("Duck, counted {n}").
- voice.json: same structure as `src/skills/counting/voice.json` (`groups`, `templates`, `prompts`), declaring every `pond.*` line above that is spoken (prompt, counted, already, hints, example steps, demo captions). Numbers come from the common number pack (1–12).
- `index.ts`: Counting's `index.ts` pattern (`describeSkill`, `registerSkillVoice`); `activities.count = { id: "count", name: "Count in 3D", defaultParams: { place: "duckPond", question: { countRange: [3, 6], questionsPerRound: 5, mode: "row" } }, component: CountPlace }` (from Task 8; until then a placeholder export in `activities/CountPlace.tsx` that Task 8 replaces). No `worksheet`.
- `counting-adventure.test.ts`: `describeSkillContract(skill); describeActivitySmoke(skill); describeSkillLocales(...)` as the other skills call them.

- [ ] **Step 1:** Write `counting-adventure.test.ts` → `npx vitest run src/skills/counting-adventure` → FAIL.
- [ ] **Step 2:** Create the files above.
- [ ] **Step 3:** `npx vitest run src/skills/counting-adventure src/skills/registry.test.ts src/curriculum` → PASS; `npm run voice:plan -- --skill counting-adventure` lists every `pond.*` spoken line and the lesson prompt in en and km.
- [ ] **Step 4:** Commit `feat(counting-adventure): draft skill shell, Duck Pond lesson, locales, voice`.

### Task 8: Duck Pond place + the `count` activity

**Files:**
- Create: `src/skills/counting-adventure/internal/places/duckPond.ts` (three.js builder)
- Replace: `src/skills/counting-adventure/activities/CountPlace.tsx`
- Create: `src/skills/counting-adventure/counting-adventure.activities.test.tsx`, `counting-adventure.hints.test.ts`, `counting-adventure.features.test.tsx`

**Interfaces:**
- Consumes: `World3D`, `PlaceBuilder`, `PlaceHandle`, `hopPath`, `squash`, `reactionPose` (Tasks 2–6), `duckPondLayout` (Task 5), `countInRange` (Task 1), `ta` (Task 7).
- Produces:
  - `buildDuckPond(layout: { swim: Vec3[]; bank: Vec3[] }): PlaceBuilder<DuckPondHandle>`
  - `interface DuckPondHandle extends PlaceHandle { markCounted(id: string, n: number): void; clearCounts(): void; lineUp(): Promise<void>; cheer(): void; think(): void }`. Duck ids `duck-0…duck-{n-1}`; low-poly ducks from primitives (white body, orange beak, as in the mock); number badge = a sprite above the duck; `lineUp` hops each counted duck along `hopPath` to `bank[order]` in tap order (instant when `motion` is false), then resolves; `cheer`/`think` drive the avatar (`reactionPose` / `tilt`). Fixed calm camera that frames `POND` plus the bank; Koda stands on the bank at x = −3.6.
  - `buildQuestion(setup: CountSetup, index: number): CountQuestion`, where `CountSetup = { countRange?: [number, number]; questionsPerRound?: number; practice?: boolean; mode?: "row" }` and `CountQuestion = RoundQuestion & { count: number; layout: { swim: Vec3[]; bank: Vec3[] } }`, `id: \`duck-${index}-…\``, `taskKind: "count_objects_row"`, `expected: String(count)`, `itemCount: count`.
  - `countHints(question: CountQuestion, tapped: number, kidTip?: string): string[]` = `composeHints(kidTip, ta("pond.hint.find",{count:tapped}), ta("pond.hint.show"))`
  - `CountPlace: React.FC<ActivityProps<CountParams>>`
- Behaviour (Counting's TouchOrbit `row` rules, in 3D):
  - Tapping an uncounted duck (3D pick **or** its button) gives it the next number, plays `pop` (if `sound_chimes`), haptic tap (if `haptic_feedback`), says the number word through `koda.speech` (if `audio_speech`), and shows the badge (if `counting_badges`; off = no badges, still counts).
  - Tapping a counted duck: no count, no submit; `SkillRound` refusal message `ta("pond.already")`; Koda `think()`.
  - No total is shown anywhere before the last tap.
  - After the last tap, the last number word finishes (`useSpokenFinish` pattern), then `lineUp()`, then `cheer()` and `submit({ correct: true, given: String(count), expected, title, message: ta("pond.counted",{count}) })`.
  - Accessible buttons are always rendered: one per duck, named `ta("duck.label",{n:i+1})` before tapping and `ta("duck.counted",{n})` after (visually hidden over the 3D canvas, shown as a 2D pond grid in the fallback); a 44px floor.
  - `onStartOver` while ≥1 duck is counted: `clearCounts()` and reset.
  - Hints: `countHints(question, tapped.length, copy.kidTip)`; empty in practice.
  - `guideExample` = `{ question: ta("pond.example.question"), steps: [step1, step2, step3], solution }`.
  - How to play: `useHowToPlay` + `HowToPlay` with three steps (`pond.demo.tap`, `pond.demo.number`, `pond.demo.row`) whose `scene` is the fallback pond grid with the hand on the next duck; `speak` gated on `audio_speech`.
- [ ] **Step 1: Failing behaviour tests** (fallback path, `renderActivity` from `kit/testing`):
  - a full 5-question round completes by tapping each duck button once; `onComplete` called once; every `learning.answered` has `expected === String(count)` (count read from the buttons, checked independently: number of "Duck n" buttons)
  - repeat tap on a counted duck: count unchanged, `learning.answered` not called, the refusal text is shown
  - before the last tap, no element shows the total (query for `String(count)` with role `status` → none)
  - reduced motion (`matchMedia` mocked) → round completes with no fake timers advanced past 0 beyond the speech promise
  - `onStartOver` appears only after a tap and clears the badges
- [ ] **Step 2: Failing hint tests:** rung 2 contains the live tapped count; there are no rungs in practice; no rung contains the answer number for counts 3..6.
- [ ] **Step 3: Failing feature tests:** `audio_speech` off → `koda.speech.say` never called by the activity; `counting_badges` off → no number badges rendered but counting completes; `sound_chimes` off → no `koda.sound.play`; `haptic_feedback` off → no `koda.haptics.*`.
- [ ] **Step 4:** `npx vitest run src/skills/counting-adventure` → FAIL.
- [ ] **Step 5:** Implement `duckPond.ts` and `CountPlace.tsx`.
- [ ] **Step 6:** `npx vitest run src/skills/counting-adventure src/skills/kit` → PASS.
- [ ] **Step 7:** Commit `feat(counting-adventure): Duck Pond in 3D with tap-to-count and row picture`.

### Task 9: Lint and focused suite gate

- [ ] **Step 1:** `npm run lint` → 0 errors (strict, no unused symbols).
- [ ] **Step 2:** `npx vitest run src/skills src/curriculum src/components/skills` → PASS.
- [ ] **Step 3:** `npm test` (full suite, phase gate) → PASS; report any failures with their output.
- [ ] **Step 4:** `npm run build` → succeeds (regenerates `server/app/skill_defaults.json`).
- [ ] **Step 5:** Commit the regenerated seed if it changed: `chore: skill seed for counting-adventure`.

### Task 10: Real-app check (Claude does this, not the owner)

- [ ] **Step 1:** `docker compose restart api` (new skill seeds Mongo), then confirm the web container resolves `three` (no new dependency).
- [ ] **Step 2:** In Chrome at `http://localhost:3001` (signed in): Skill Studio → Counting Adventure → preview lesson 1. Play a full round at 390×844 and at desktop width, light and dark: the demo plays once, Watch Koda shows 3 steps, taps number the ducks, a repeat tap is refused, the ducks hop into a row, "5 ducks!" appears, round complete shows stars/XP.
- [ ] **Step 3:** Toggle `audio_speech` and `counting_badges` off in Skill Studio and replay: no speech / no badges.
- [ ] **Step 4:** DevTools offline after one online load → reload → complete a round (3D and avatar load from cache). If the GLB is not cached, record it as a finding for Phase 1 (the service worker precache list).
- [ ] **Step 5:** Force the fallback (in the page: `WebGL2RenderingContext = undefined` via DevTools before opening the lesson) → the round completes on the 2D pond grid.
- [ ] **Step 6:** Report to the owner what passed, what could not be checked, and that the skill is draft; the owner then plays it on a phone.

### Task 11: A Claude skill so future sessions can grow the kit

Written after Task 10, so it describes code that exists and has been played. Use
`superpowers:writing-skills` (including its pressure test with a fresh agent).

**Files:**
- Create: `docs/MATH_VISUAL_KIT.md`: the kit reference (the human-readable source of truth): the three beats, the counting-honesty rules, folder map, the `PlaceBuilder`/`PlaceHandle`/picture interfaces, how a lesson names `place` and `picture`, the performance budget, fallback and reduced-motion rules, and the test matrix.
- Create: `.claude/skills/math-visual-kit/SKILL.md`: short and procedural, pointing at the doc rather than copying it. Triggers: "3D", "math visual kit", "new place", "new math picture", "3D version of <skill>". Steps: (1) read `docs/MATH_VISUAL_KIT.md` + `docs/SKILL_DEVELOPMENT.md` §0; (2) plan the places and pictures and get the owner's OK (owner rule: plan before building); (3) add a picture to `kit/world3d/pictures` (pure + tests) or a place to the skill (layout pure + tests, builder); (4) wire through lesson `params.place`/`picture`; (5) the honesty checklist (child counts, game confirms; calm moment; no total before the answer); (6) voice lines in `voice.json`, owner records; (7) verify in the real app at 390px, offline and on the fallback.

- [ ] **Step 1:** Baseline: give a fresh agent "add a Fish Pond place (two-colour groups) to counting-adventure" with no skill, and record where it goes wrong.
- [ ] **Step 2:** Write the doc and the skill to close exactly those gaps.
- [ ] **Step 3:** Re-run the same prompt with the skill; it must reach a correct plan (pure layout + tests, place builder, lesson params, honesty rules, voice) without reading unrelated skills.
- [ ] **Step 4:** Commit `docs: math visual kit reference + Claude skill`.
- [ ] **Step 5:** Each later phase updates the doc and the skill with what it added (new pictures, new actions).
