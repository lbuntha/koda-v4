# Pre-K: Math for Little Ones (ages 3–5)

Skill `src/skills/prek-math`, draft. Koda's own content.

## How a lesson works for a child who cannot read

1. **Koda goes first.** A hand does one question on the real board, then "Your turn!". Not scored; a tap skips it.
2. **One short spoken sentence** per question, said again after 8 quiet seconds; after 8 more, the hand shows the move.
3. **A miss opens no card.** The picture shakes, Koda says it again and shows the right one. The log still knows it was a second try.
4. **Drag, or tap and tap.** Drops near a place count. Pictures always glide; nothing jumps.
5. 3 questions, 2 → 3 → 4 pictures. Things, places, order and words are mixed every round.

Shared parts: `src/skills/kit/early` (also for Pre-K Words). Pictures: 3D models in
`scripts/prek-pictures`, saved as small WebP files. Shapes are thick tiles seen from the front, never a ball or a cube: those are other words.

## Units

| Unit | Lessons | State |
|---|---|---|
| Same and different | 5 + practice | built |
| Colours and shapes | 6 + practice | built |
| Where is it? | 6 + practice | built |
| Compare | 7 + practice | built |
| Count to 10 | 8 + practice | built |
| Sort and patterns | 6 + practice | built |
| My day | 2 + practice of everything | built |

## Three actions, many questions

`internal/questions.ts` holds every question as data: `TAPS`, `SORTS` and `SETS` (places). A new
lesson is one entry there, its sentence in `locales/`, and a row in `lessons.json`. The tests check
that every sentence is on the recording list and that no wrong picture could also be right.

Still to do: voices (the owner records them in Voice Studio). Pre-K is grade 0 everywhere (`LEARNING_GRADES`).

## The other Pre-K parts (owner, 2026-12-28: "language and art as well")

1. **Math for Little Ones**: this plan.
2. **Words for Little Ones**: names of things, listening, first sounds. **English only for now** (owner,
   2026-12-28); Khmer words later. Letters link to Trace.
3. **Art for Little Ones**: colouring, mixing colours, stickers, lines and pictures. Reuses the drawing and
   colouring tools Koda already has. To be planned with the owner before building.

## Topic coverage

See `docs/PREK_COVERAGE.md` for every Pre-K topic, what is built and what is next.
