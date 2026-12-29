# Grade 1 · Three subject pilots

[Plan](../GRADE_1_SKILL_PLAN.md) · [Build guide](build-guide.md) · [Input sketch](input-preview.html)

Use these after the [Math Builders pilot](math-step-1.md) to check that the same shell can handle different types of child input. Each pilot has a separate demonstration, two teaching rounds and a later review. The examples are authoring proposals. Review the language, simulation and illustrations before shipping.

## English Builders · grade 1 · e02-02

**Goal** — Construct a spoken short-a word independently. Inspect [the Kindergarten letter board](../../src/skills/kindergarten-english/English.tsx) and [word data](../../src/skills/kindergarten-english/words.ts). Use a plain writing strip, an always-available letter bank and Listen. A silent preview can demonstrate tile handling with a riddle. Production uses spoken dictation to isolate spelling.

| Visit | Spoken targets | Evidence |
|---|---|---|
| Model | mat | Touch m, a, t in order. Blend, then show the mat. |
| First | sat, map, tap | Build each word without a picture. |
| Return | hat, jam, bag | Use familiar letters in new combinations. |
| Later | fan, cap, van | Spell the final word in a short spoken instruction. Repeat the target alone on request. |

- Confirm all consonant correspondences before using each word. Offer a familiar subset with plausible alternatives, including another vowel. Keep the position of letters stable during editing. Allow repeated letters, insert, remove, Clear and Check. A physical keyboard and tap tiles feed the same draft.
- If the learner enters “hit” for “hat,” replay the word and invite attention to the middle sound. For “at,” invite attention to the first sound. Demonstrate on another word if needed. Avoid automatically speaking the correct letter during independent work.
- Before release, test pronunciation on supported devices. With unavailable or unclear speech offer a separate visible word-copy task and mark listening pending. Export “Listen and build the word.”, “Hear the middle sound.”, “Check the first sound.” and each spoken target for Studio.
- Accept a correct tile sequence independently of input method. Check that an old illustration never remains visible as the next prompt loads. Use separate evidence for oral reading and listening.

## Science Explorers · grade 1 · s03-04

**Goal** — Compare stopping distances under two push strengths in the same simplified model. Inspect [the existing trial rendering](../../src/skills/kindergarten-science/Experiment.tsx) and [round phases](../../src/skills/kindergarten-science/Science.tsx).

Use two copies of the same cart on equal horizontal tracks from rest. Keep mass, contact time, initial position and rolling resistance identical within a trial. Use the same visual scale for both. Label pushes by strength with accessible symbols and speech. Before prediction keep both carts at the start. Do not mark a finish position.

1. Demonstrate with one pair. Let the child predict, then tap Try. Run **both** pushes and mark the chosen lane without changing its physics. Let the child place flags at the observed endpoints. Snap to the endpoints after the tap. This observation carries no score.
2. Change the example and clear the flag marks. Ask for a fresh prediction before showing any result. After Check, reveal both outcomes and explain the comparison. A repeated first guess or an animation replay adds no attempt.
3. In the table, A and B are lane IDs. Each pair names the **stronger** lane in the unscored trial and the stronger lane in the fresh comparison. The question asks for the farther cart unless marked shorter. Generate different magnitudes and nonessential scenery across items. Always compare equal conditions within a pair.

| Visit | Item 1 | Item 2 | Item 3 |
|---|---|---|---|
| First | A → B | B → B | B → A |
| Return | A → A, shorter | A → B | B → A, shorter |
| Later | B → B, shorter | B → A | A → B, shorter |

Use verified simulation fixtures. For one simple production model, apply constant push force F above constant opposing force R for time t to mass m, then let the cart coast under R. With F > R > 0, t > 0 and m > 0, compute acceleration a = (F − R) / m, release speed v = a × t and total distance = a × t² / 2 + m × v² / (2 × R). Keep both stops on screen and visibly distinct. Generate animation, endpoint flags, data and answers from the same calculation. Never use these idealized values as measured real-world data.

**Speech** — “Which cart will go farther?” / “Try both pushes.” / “Mark where they stopped.” / “Now guess again.” / “Which cart will go a shorter way?” Review that first-guess accuracy changes no score and that a strong push is not always the first or correct control.

## World Explorers · grade 1 · c01-06

**Goal** — Draw a legal path around a closed square on a garden map. Inspect [the Kindergarten community board](../../src/skills/kindergarten-community/Board.tsx) and [scenario data](../../src/skills/kindergarten-community/scenarios.ts).

Use a 3×3 grid. Index cells 0–8 in row order from the top left. Hide indices from the child. The triplets below mean start, destination and closed square. Keep the north marker upright. Draw paths as connected segments and keep the gate visible. A child may drag, tap successive neighbors or use arrow keys.

| Visit | Map 1 | Map 2 | Map 3 |
|---|---|---|---|
| Model | 0, 2, 1 | — | — |
| First | 0, 8, 4 | 6, 2, 4 | 3, 5, 4 |
| Return | 1, 7, 4 | 2, 8, 5 | 6, 8, 7 |
| Later | 0, 6, 3 | 5, 3, 4 | 7, 1, 4 |

- Construct bidirectional adjacency from row and column distance one. Exclude the closed square. Verify the start and destination differ and breadth-first search can reach the goal. Prevent row wrap from cell 2 to 3. Do not require the demonstration’s route or the shortest possible path.
- From 0 to 8 around 4, both 0–1–2–5–8 and 0–3–6–7–8 succeed. A diagonal, a skipped square or a closed square cannot append an edge. Keep the last valid position, allow backtracking and provide one-step Undo. Checking a partial path should give a destination reminder.
- **Speech** — “Go to the gate.” / “Go around the closed square.” / “Take one step at a time.” / “You reached the gate.” Include position and key descriptions for nonvisual navigation without narrating a solution.

## Decision after each pilot

Record the device, objective, what the child did without help, the first point of hesitation, support given and the result on a later unseen example. Keep notes anonymous. If the control caused the difficulty, improve it before adding more content. If the instruction was understood but the concept was difficult, revise the model and try a fresh example. Share a screenshot of the initial scene and feedback state with the reviewer.
