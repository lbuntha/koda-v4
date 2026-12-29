# Math Builders · Grade 1 · M1 · Counting to 120

[Grade 1 plan](../GRADE_1_SKILL_PLAN.md) · [Implementation guide](build-guide.md) · [M2 · Pack the Seedlings](math-step-2.md)

**First build** — Prototype M1.03 and M1.04 together. Can the child enter the number after 29 and later count backward across 40 without an answer bank? Start within 20 for a beginner. M2 and facts within ten can start before the longer count sequence is secure.

## Reuse decision

Read [Counting](../../src/skills/counting/lessons.json) and the [Kindergarten path board](../../src/skills/kindergarten-math/boards/trails.tsx). Existing row and scatter modes work with small sets. The missing-number mode uses steps 2, 5 or 10. Test step 1 and free entry before reusing it. Check both existing hop modes for M1.07–08. Reuse the representation if it fits. Keep their existing ranges, scores and saved progress unchanged.

## Authoring sheet

Each group after the demonstration represents three separate prompts. A start number means the child enters the adjacent number in the indicated direction unless a different instruction is given. Prepare alternate items within the same range for retries. Scaffold difficult crossings with a smaller decade. Do not make children count 120 tiny pictures.

| ID | Demonstration | First visit | Next visit | Later transfer | Response and boundary |
|---|---|---|---|---|---|
| m01-01 | Touch six leaves once each. | 5, 8, 10 | 11, 13, 15 | 12, 16, 19 in rows | Enter the count after a rearrangement. Preserve the set and avoid overlaps. |
| m01-02 | Hear twelve and place 12. | 7, 10, 14 | 15, 18, 20 | 21, 32, 40 | Build the numeral from digits. Hide the written target. If speech fails, switch to a pictured quantity and leave listening pending. |
| m01-03 | 8, 9, then 10 | Start 6, 9, 12 | 18, 19, 29 | 39, 59, 89 | Enter the next number. Include crossings without showing the destination. |
| m01-04 | 11, 10, then 9 | Start 8, 10, 13 | 17, 20, 30 | 40, 60, 90 | Enter the previous number. Never start at zero. |
| m01-05 | Replace 15 on a chart. | Hide 6, 11, 19 | 27, 40, 51 | 69, 80, 93 | Enter a missing cell on a 1–100 chart. Show a window with row headers on phones. |
| m01-06 | 98, 99, then 100 | Forward from 99, 100, 101 | Forward from 108, 109, 119 | Back from 111, 101, 100 | Allow three digits. The largest result is 120. |
| m01-07 | Count three pairs. | 2, 4, 5 pairs | 2, 3, 4 groups of five | 6 pairs, 5 fives, 7 pairs | Build equal hops from zero and give the endpoint. Make the stride explicit. |
| m01-08 | Three hops of ten from zero | 2, 4, 5 hops | 6, 7, 8 hops | 9, 10, 11 hops | Show marks at equal intervals and accept only tens hops. Check the destination. |
| m01-practice | None | 01, 02, 03, 04, 05 | 06, 07, 08, 01, 02 | 03, 04, 05, 06, 07 | Five unseen prompts per play. Validate each with its own rule. |

## One screen to build first

Show a frog beside 28, 29 and a single blank with a rightward arrow. Speak “What number comes next?” A learner enters 3, then 0. Each key updates the blank. Only Check commits. Backspace and clearing are free. On success the frog reaches 30. With 20, invite the child to count on from 28 using taps. With 28, replay the direction. Do not classify the cause from a single wrong response.

**Acceptance** — Check a zero inside 101, a correct three-digit answer of 120, an empty answer, a reversed direction, repeated Check, a held key, an assist and a fresh retry. Use the same layout for possible one-, two- and three-digit answers. Show no answer-specific highlight, length mask, automatic stop or prefilled solution. Offer a touch keypad even when a hardware keyboard exists. Use the [input sketch](input-preview.html) to review before coding.

**Default voice list for this slice** — “Watch me.” / “Your turn.” / “What number comes next?” / “What number comes just before?” / “Count one step forward.” / “Count one step back.” / “Try a new one.” Include spoken digit labels, Undo, Clear, Check and the generated model narration when exporting the final line inventory. Do not generate audio.
