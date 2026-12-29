# Grade 1 Math · Step 1 · Pack the Seedlings

[Grade 1 plan](../GRADE_1_SKILL_PLAN.md) · [IXL Grade 1 Math](https://www.ixl.com/math/grade-1/) · [Counting lesson definitions](../../src/skills/counting/lessons.json)

**Planning only · M1 · ages 6–7.** Start with lesson 2 as a prototype. It tests whether children understand that one full tray stands for ten individual plants. A child who can tap the correct numeral may still need help building that quantity.

## Reuse audit

| Existing item | What is in the repository | Decision for M1 |
|---|---|---|
| `counting/teen-numbers` | Ten-frame activity for 11–19 | Optional warm-up when a child counts every item. Keep the existing age placement. |
| `counting/count-by-10s-up-to-100` | Hops of ten on a number line | Reuse for M2. A successful hop does not establish understanding of a digit’s value. |
| `counting/make-a-ten` | Base-ten activity, 11–35, five questions, bundling ones, concept `unitiser-ten` | Inspect the exchange for lesson 5. Try a Grade 1 configuration before adding any board. Preserve existing rounds. |
| `counting/make-a-hundred` | Bundles tens for targets 105–245, ages 7–8 | Leave in its current grade. Show exactly 100 as ten full trays in M1. |

The current 11–35 range covers the example 34. It misses zero ones at 40, reversed pairs like 24 and 42, and the boundary at 100. Verify that existing controls support adding full tens, undo, tap selection, a hidden running total and reading a model in reverse. Extend only the missing interactions.

## Six lessons and one practice

Each row has a separate demonstration and six playable examples. Draw three per play. Rotate the others into the next play. Use a different model or setting for the third question.

| Lesson | Koda shows | Child does | Example pool |
|---|---|---|---|
| 1 · Make a full ten | Fill the last slot with 9 already in the tray. | Supply exactly the missing plants. | Start with 2, 4, 5, 6, 7 or 8. |
| 2 · Pack tens and ones | Pack 23 using two trays and three singles. | Build a spoken and printed target using full trays and fewer than ten singles. | 14, 21, 34, 42, 53, 65 |
| 3 · What does each digit mean? | In 36, the 3 means 30 plants. | Select the quantity represented by a marked digit. | Tens in 24, 51, 73 and ones in 42, 15, 37 |
| 4 · No loose ones | Close two trays to make 20. Leave the singles area empty. | Build the number or select the matching numeral. | 10, 30, 40, 60, 80, 90 |
| 5 · Trade ten ones | Turn 12 loose plants into one tray and two singles. | Swap exactly ten while keeping the total unchanged. | 11, 15, 18, 22, 27, 35 loose plants |
| 6 · Read a model to 100 | Read four trays and seven singles as 47. | Choose a numeral for an unlabelled model. Switch to bundles of sticks after the tray examples. | 16, 32, 58, 70, 99, 100 |
| Practice · Open the nursery | No demonstration or answer hints. | Mix five distinct objectives and rotate the omitted one next time. | Fill from 3, pack 26, value of 6 in 62, make 50, trade 24, read 81. Reserve another set with 1, 31, tens in 46, 70, 19 and 94. |

## Prototype interaction

1. **Show 23.** A hand adds two full trays and three plants. One tray briefly opens into two rows of five. The child can skip or replay.
2. **Ask for 34.** Show the numeral and speak the target. Supply an empty work surface and two reusable controls, one full tray and one seedling. The workspace has room for other totals. No fitted silhouettes, prefilled quantities, live total or automatic stop at 34.
3. **Let the child decide.** Tap or drag to add. Tap a placed piece to return it. Keep undo and check available. Let a child inspect a tray without changing the count. Avoid shrinking individual plants to tiny touch targets for larger numbers.
4. **Check the model.** Three full trays and four loose plants satisfy this task. Two trays and fourteen singles have the right value. Acknowledge that and ask for a trade. Four trays and three singles show a place-value reversal. Reopen one tray and count its contents before offering a fresh target.
5. **Transfer.** Present a new quantity in bundles. Offer spoken numeral choices of equal prominence. Track model reading separately from building. A child needing a demonstration gets another independent opportunity.

## Default voice inventory for the prototype

| Moment | English line |
|---|---|
| Model | “Ten little plants fill one tray.” |
| Model | “Two trays and three more make twenty-three.” |
| Target | “Pack thirty-four plants.” |
| Tray and single controls | “Add ten.” / “Add one.” |
| Undo and check | “Undo.” / “Check my plants.” |
| Correct total with extra singles | “You have enough. Trade ten loose plants for a tray.” |
| Reversed digits | “Open a tray. How many plants are inside?” |
| Transfer | “How many sticks are there?” |
| Reflection | “Three tens and four ones make thirty-four.” |

At implementation, expand every variable target, choice and feedback line into the Studio list. Reuse exact existing lines. Use the default voice until recordings are available.

## Review before building M2

- Can a child start from the spoken prompt and use tap alone?
- Does 40 work without adding a loose plant? Can the child tell 24 from 42?
- Can a child undo an exchange without losing plants? Does resume preserve the same target and board?
- Do ten trays fit on a phone without shrinking the controls? Are all choices equally readable?
- Does independent evidence survive retries, interrupted speech and assisted play? Does the next play draw new examples?
