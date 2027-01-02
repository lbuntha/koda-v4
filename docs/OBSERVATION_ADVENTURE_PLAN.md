# Observation Adventure: plan and rules

> **Built 2027-01-02 as "Hide and Seek" (បិទពួន).** It replaced the old Observation lessons; the skill id is still `observation`.
> Where things are now (this note wins over anything older below):
> - Engine: `src/skills/kit/world3d/hunt/` (who hides where, covers, animals, Koda's running, pictures).
> - Places: `src/skills/observation/internal/places/`. A new place = one scenery file with six or more hiding places, a line in `index.ts`, a picture, its words in en + km.
> - Levels: `lessons.json`, `params.question.steps`: `find`, `show` (easy/hard), `decoys`, `decoy: "colour"`, `shadow`. Data only. The child chooses the place, so a lesson never names one.
> - After changing a place or an animal: `UPDATE_FAIR=1 npx vitest run src/skills/observation/places.fair.test.ts` (about 45 s).
> - All buttons and messages are glass (`glassVerdict`, `koda-glass`). Koda runs to what the child taps.
> - Later: memory and look-alike levels; floating village, rice fields, beach, night market.

Written 2027-01-02. **This replaces `docs/Koda-Observation-3D.html`** as the plan to build from.
Pictures and prototype code: `previews/observation-hunt/` (prototype only, never import it).

**Status: waiting for the owner to approve the look and the order of work. Do not build before that.**

## 1. What the child does

The goal is to teach a child to **notice things in hidden places**.

1. The child chooses a place: Angkor, Jungle, and more later.
2. Koda stands in the place, facing the child. A glass bar shows what to find.
3. Each hidden thing shows one small clue: two ears over a jar, a shell behind stones.
4. The child looks, then taps. One tap is the whole answer.
5. The thing hops out, its card gets a star, and Koda cheers.
6. Next time, other things hide in other spots.

## 2. What changes from the first level

| First level | Now | Why |
|---|---|---|
| Joystick, follow camera, centre and reset buttons | Still scene, front camera, small drag to look around | The child looks instead of steering; Koda's face is seen |
| Nine controls | Back, Hint, and the bar with Hear again | "A lot of icons and hard to play" |
| Walk, Inspect, Compare, Confirm | One tap | Young children lose the question in the steps |
| Flat leaves deep inside ferns | Big 3D things with a clue showing | Finding must come from noticing, not luck |
| Dialogs and a map over the world | Everything happens in the scene | The 3D is the lesson |
| 60 missions made one by one | One engine; a level is a few lines of data | It can grow |
| Same three leaves each time | New hiding every visit | Worth playing again |

Keep from the first level: the thinking behind the observation skills list, and any voice lines that still fit.
Remove `adventure/` only after the new level works and the owner agrees.

## 3. The engine

Four kinds of data. None of them knows about the others.

| Part | Says | Example |
|---|---|---|
| **Thing** | what can hide, its 3D model, tags | `rabbit`, tags: animal, white, long ears |
| **Nook** | where its edge is, which way a thing peeks out, how big a thing fits | jar: edge at the rim, `up`, width 0.72 |
| **Place** | the scenery, its nooks, the camera | Angkor: jar, stones, doorway, lantern |
| **Level** | place, skill, how many to find, how much shows | 3 things, 30 to 45% showing |

```ts
type Nook  = { id: string; edge: Vec3; out: "up" | "left" | "right" | "behind"; room: { w: number; h: number; d: number } };
type Thing = { id: ThingId; build: ThingBuilder; tags: readonly string[] };
type Level = { place: PlaceId; skill: SkillId; find: number; lookalikes: number; show: [low: number, high: number] };

dealHunt(level, fairPairs, recent, random): Hunt   // pure: no three.js, no React
```

### Random, but fair

- **Shuffle bag.** Things and nooks are dealt from a shuffled bag. A thing never returns to the nook it had last time. Keep the last three hunts per learner on the device; it must work offline.
- **Fixed inside a round.** Dealing happens once per question. A wrong tap, a hint or turning the phone never moves anything.
- **Same seed, same hunt.** Group play and worksheets pass a seed so everybody gets the same one.
- **Fair pairs only.** A build-time check puts every thing in every nook and measures how much is visible from the real camera. Only pairs inside the level's range may be dealt.
- **Check every screen shape:** 390x844, 844x390 and 1366x768. Use the pairs that pass all three.
- **No poking through.** The check must also reject a thing that cuts through its nook.
- **Enough choice.** A test fails if a level has fewer than 12 possible hunts, or if any of 500 seeds cannot be dealt.

What the prototype showed (upright phone, 6 animals, 22 to 55% showing):

| Place | Nooks | Pairs tried | Fair | Turned down | 500 random hunts |
|---|---|---|---|---|---|
| Angkor | 6 | 36 | 28 | 8 | all dealt |
| Jungle | 5 | 30 | 24 | 6 | all dealt |

Every pair turned down was too big for its nook. `room` must stay width, height **and** depth: with width
alone the rabbit poked through the jar. Poking through is only kept out by these sizes and by eye; step 1 must
add a real check. A low plant needs the `behind` nook: the thing stands on the ground behind it.

## 4. Where the code goes

```
src/skills/kit/world3d/hunt/        the engine, for any skill
  types.ts        Thing, Nook, Level, Hunt
  deal.ts         dealHunt: pure and tested
  placeThing.ts   stands a thing in a nook so the right part shows
  visible.ts      measures what can be seen (check only, never in the game)
  huntPlace.ts    taps, hop out, wrong tap, hint: shared by every place
src/skills/kit/world3d/props/hunt/  things and nooks: one file each
src/skills/observation/
  activities/HiddenHuntRound.tsx    the round, on usePlaceRound + PlaceRound
  internal/hunt/places/angkor.ts    scenery and nooks only
  internal/hunt/places/jungle.ts
  internal/hunt/levels.ts           the level table
  internal/hunt/fairPairs.json      written by the check, never by hand
  internal/voiceLines.ts            every fixed line
```

To add a level: one row in `levels.ts`. To add an animal: one model, one tag row, run the check.
To add a place: one scenery file with 6 or more nooks, run the check. **If a new level needs engine code, stop and ask.**

## 5. Rules

**Koda learning kit** (`.claude/skills/koda-learning-kit/SKILL.md`) applies in full:

- `usePlaceRound` + `<PlaceRound>`; 2 to 5 questions per lesson; stars and results come from the kit.
- A wrong tap stays on the question: the nook wiggles, nothing is there. No message box.
- Practice skips teaching. Hints stay quiet until the child is stuck or taps Hint.
- Hint steps: say where to look, then Koda looks that way, then the nook rustles. Never point at the thing.
- Lesson ids, mastery, worksheets and the flat fallback work as in Counting Adventure. Copy the shape of `OrchardRound.tsx`.

**Look**

- Glass parts from `kit/world3d/ui`; icons from `UIArtIcon`; pictures of things are drawn from their own 3D models.
- At most three controls plus the bar. No joystick, map or dialog during a hunt.
- Bar at the bottom on an upright phone, at the side on a wide screen. It must never cover a nook.
- Koda faces the child and never stands in front of a nook.
- No yellow, no emoji. Things 48px or larger to tap, counting the nook as part of the target.
- Tapping the hidden thing **or** its nook counts.

**Child and language**

- Voice first. Every line in English and natural Khmer; "you" is អ្នក.
- The owner records every voice by hand. Never call Gemini or any voice service.
- Angkor is a real, respected place: no climbing on it, no breaking stones, no jokes about it.

**Working**

- Stay in the folders in section 4. Commit named files only; never `git add -A`.
- Push or deploy only when the owner asks. Show the owner each step at 390px, in Khmer, before the next one.

## 6. Places and levels

| Order | Place | What is special | Hiding places |
|---|---|---|---|
| 1 | Angkor | towers, gallery, lotus pond, giant roots | jar, fallen stones, doorway, stone lantern, roots, lotus leaves |
| 2 | Jungle | stream, tall trees, sunbeams | log, stump, tree, rocks, big leaf, nest |
| 3 | Floating village | houses on water, boats | boat, basket, fish trap, water plants |
| 4 | Rice fields | paddies, palms, ox cart | hay, cart, palm, clay pot |
| 5 | Beach | waves, boats | bucket, shell, umbrella, rock pool |
| 6 | Night market | lanterns, stalls | crate, umbrella, cloth, baskets |

The child may choose any open place. Inside a place, levels open in order. Ten levels per place, the same ladder each time:

| Level | The child learns to | How |
|---|---|---|
| 1 | spot a clue | 2 things, a lot showing |
| 2 | know a whole from a part | 3 things, less showing |
| 3 | look everywhere | 4 things, near and far |
| 4 | use colour | find the red one; same animal, other colours |
| 5 | use shape and size | big and small of the same thing |
| 6 | tell look-alikes apart | one detail differs |
| 7 | see what blends in | thing and nook have close colours |
| 8 | match a shadow | the bar shows an outline only |
| 9 | follow clues | footprints, or a described thing |
| 10 | remember | look first, then find what changed |

Levels 1 to 5 need only the engine above. Levels 6 to 10 each add one rule to `dealHunt`; build them after 1 to 5 are approved.
The existing 20 flat lessons stay as they are until the owner decides.

## 7. Order of work

| Step | Build | Done when |
|---|---|---|
| 1 | Engine: types, `dealHunt`, visibility check, tests | 500 seeds deal fairly on three screen shapes |
| 2 | Angkor levels 1 to 3, full round | Owner plays it on a phone, in Khmer |
| 3 | Jungle levels 1 to 3, **no engine changes** | proves the engine is general |
| 4 | Place chooser, stars per place, saved progress | works offline and after a reload |
| 5 | Levels 4 and 5 in both places, hints, worksheet | kit checklist all ticked |
| 6 | Voice list to the owner | every line appears in Voice Studio |
| 7 | Levels 6 to 10, then places 3 to 6 one at a time | owner approves each |

Measure on a slow Android phone at step 2. If it is not smooth there, fix that before step 3.

## 8. Voice script, first set

Khmer is a draft for the owner to check before recording.

| Key | English | Khmer |
|---|---|---|
| `hunt.choose` | Where shall we go? | អ្នកចង់ទៅណា? |
| `hunt.start` | Some friends are hiding. Can you see them? | មានមិត្តៗកំពុងលាក់ខ្លួន។ អ្នកមើលឃើញទេ? |
| `hunt.found` | You found it! | អ្នករកឃើញហើយ! |
| `hunt.more` | Keep looking. | រកមើលបន្តទៀត។ |
| `hunt.hint.small` | Look for a small part sticking out. | រកមើលផ្នែកតូចៗដែលលេចចេញមក។ |
| `hunt.hint.behind` | Look behind things. | មើលនៅខាងក្រោយ។ |
| `hunt.hint.inside` | Look inside things. | មើលនៅខាងក្នុង។ |
| `hunt.done` | You found them all! | អ្នករកឃើញទាំងអស់ហើយ! |
| `thing.turtle` | Turtle | អណ្តើក |
| `thing.frog` | Frog | កង្កែប |
| `thing.bird` | Bird | បក្សី |
| `thing.monkey` | Monkey | ស្វា |
| `thing.snail` | Snail | ខ្យង |
| `thing.rabbit` | Rabbit | ទន្សាយ |
| `place.angkor` | Angkor | អង្គរ |
| `place.jungle` | Jungle | ព្រៃ |
