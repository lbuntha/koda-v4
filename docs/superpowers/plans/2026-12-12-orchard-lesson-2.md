# Orchard (Counting Adventure, lesson 2)

Status: plan, waiting for the owner's OK (2026-12-12). Counting lesson: `count-scattered-objects`.

## What it teaches

At Duck Pond things are easy to follow and every tap gets a number. In the orchard the
mangoes are **all over the trees**. The new skill is **keeping track**: don't miss one,
don't count one twice. The trick children learn: *move what you counted*. A picked mango
leaves the tree, so whatever is still on a tree has not been counted.

Ages 4–6, 5 to 8 mangoes (CCSS.K.CC.B.5), after Duck Pond.

## What the child does

1. The lantern gate (already built) warms up the same idea: light each one, miss none.
2. Mangoes hang on the trees, swaying a little. "Pick all the mangoes. Don't miss one!"
3. Tap a mango: it drops, bounces into Koda's basket, and Koda says the number.
4. When the child thinks they have them all, they tap **All picked!**
5. The basket is covered: **How many mangoes?** Three numbers to choose from.
6. The mangoes hop out into a row, 1, 2, 3… The last number answers the question.

The child decides when they are finished, and the child says how many. The game confirms.

## Five questions, each a little harder

| # | Mangoes | Trees | What is new |
|---|---|---|---|
| 1 | 5 | 1 | Numbers show on each picked mango |
| 2 | 6 | 2 | Two trees: finish one, then the other |
| 3 | 7 | 2 | Some mangoes peek out from behind leaves (always at least half visible) |
| 4 | 7–8 | 3 | No written numbers; Koda still says them |
| 5 | 8 | 3 | Koda listens: the child counts alone |

## When it goes wrong

| What happened | What the game does |
|---|---|
| "All picked!" with mangoes left | Koda looks up and points at that tree; a mango there wiggles. "Look again. Is one still on a tree?" |
| One too few or too many | The cover comes off, the mangoes line up and are counted together, then the child answers again |
| No tap for a while | Koda points to a tree: "Finish this tree first." |

No timer, no lost points for looking again.

## A change from the first design

The first design had Koda walk a maze while counting. I recommend leaving it out: finding
the way takes the attention the child needs for keeping track, and the trail and lantern
gate already give the walking and play.

## Words

| | English | Khmer |
|---|---|---|
| Task | Pick all the mangoes. Don't miss one! | បេះស្វាយទាំងអស់ កុំឲ្យសល់មួយណា! |
| Button | All picked! | បេះអស់ហើយ! |
| Question | How many mangoes? | មានស្វាយប៉ុន្មានផ្លែ? |
| Missed one | Look again. Is one still on a tree? | មើលម្តងទៀត។ នៅមានស្វាយលើដើមទៀតទេ? |
| Help | Finish this tree first. | បេះដើមនេះឲ្យអស់សិន។ |
| Right | {n} mangoes! You found them all. | ស្វាយ {n} ផ្លែ! ប្អូនរកឃើញទាំងអស់។ |

Owner checks the Khmer and records the voices. Until then the device voice reads them.

## How it is built

- **From the kit as it is:** `sway` (hanging mangoes), `drop` (into the basket), `wiggle`
  (the missed one), `hopTo` + script (the row), dust, badge, verdict with `keepClear`,
  `useNudge`, Koda's moves.
- **New in the kit:** `buildFruitTree` (tree with named hanging spots), `basket` with a
  cover. Both take colour and fruit as data, so they serve other lessons.
- **The real work:** `CountPlace.tsx` knows only ducks today. Split it into the shared
  round (questions, voice, full screen, verdict) and a small place entry (scene, words,
  layout), so lesson 3 onward only adds an entry. Duck Pond must behave exactly as now.
- Mangoes are green and rose (no yellow).
- Flat version for devices without 3D, sounds, reduced motion and screen reader text, as
  in Duck Pond.

## Order of work

1. Split `CountPlace`; Duck Pond's tests pass unchanged.
2. Layout + tests: right count, none hidden, spots far enough apart for a small finger at 390px.
3. Scene, then the five questions and the three "goes wrong" paths, with tests.
4. Words in both languages, lesson entry, map stop opens.
5. Play all five in the app at desktop and phone size, including wrong answers.

## Done when

- A child can miss a mango, be shown where, and fix it without help from an adult.
- Adding the place took data plus one scene file, not a second copy of Duck Pond.
