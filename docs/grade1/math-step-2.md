# Math Builders · Grade 1 · M2 · Pack the Seedlings

[Grade 1 plan](../GRADE_1_SKILL_PLAN.md) · [IXL Grade 1 Math](https://www.ixl.com/math/grade-1/) · [Counting lesson definitions](../../src/skills/counting/lessons.json)

**Planning only · M2 · ages 6–7.** Start with lesson 2 as a prototype. It tests whether children understand that one full tray stands for ten individual plants. A child who can tap the correct numeral may still need help building that quantity.

## Reuse audit

| Existing item | What is in the repository | Decision for M2 |
|---|---|---|
| `counting/teen-numbers` | Ten-frame activity for 11–19 | Optional warm-up when a child counts every item. Keep the existing age placement. |
| `counting/count-by-10s-up-to-100` | Hops of ten on a number line | Reuse for M1. A successful hop does not establish understanding of a digit’s value. |
| `counting/make-a-ten` | Base-ten activity, 11–35, five questions, bundling ones, concept `unitiser-ten` | Inspect the exchange for lesson 5. Try a Grade 1 configuration before adding any board. Preserve existing rounds. |
| `counting/make-a-hundred` | Bundles tens for targets 105–245, ages 7–8 | Leave in its current grade. Show exactly 100 as ten full trays in M2. |

The current 11–35 range covers the example 34. It misses zero ones at 40, reversed pairs like 24 and 42, and the boundary at 100. Verify that existing controls support adding full tens, undo, tap selection, a hidden running total and reading a model in reverse. Extend only the missing interactions.

## Eight lessons and one practice

Each teaching row has one demonstration and two sets of three playable examples, in order of difficulty. The last column adds three examples for a later visit. Show the new representation once before asking for transfer. Keep the action being scored the same. Use a fresh value for any modeled retry. If a child needs more time, generate another set within the current range before increasing the numbers.

| Lesson | Koda shows | Child does | First visit / next visit | Later review |
|---|---|---|---|---|
| 1 · Make a full ten | Fill the last slot with 9 already in the tray. | Supply exactly the missing plants. | Start with 8, 7, 5 / 6, 4, 2 | Start with 1, 3, 0 in a new layout. |
| 2 · Pack tens and ones | Pack 13 with one tray and three singles. | Build a spoken and printed target using full trays and fewer than ten singles. | 14, 17, 12 / 21, 34, 42 | 25, 31, 43 with bundles. |
| 3 · What does each digit mean? | In 16, the 1 means ten plants. | Select the quantity represented by a marked digit. | Tens in 14, ones in 15, tens in 18 / tens in 24, ones in 42, tens in 37 | Ones in 28, tens in 41, ones in 32. |
| 4 · No loose ones | Close two trays to make 20. Leave the singles area empty. | Build the number or select the matching numeral. | 10, 30, 40 / 60, 80, 90 | 50, 70, 20 as stick bundles. |
| 5 · Trade ten ones | Turn 12 loose plants into one tray and two singles. | Swap ten at a time until fewer than ten are loose. Keep the total unchanged. | 11, 15, 18 / 22, 27, 35 loose plants | 13, 24, 32 loose sticks. |
| 6 · Read a model to 100 | Read one tray and six singles as 16. | Choose a numeral for an unlabelled model. Switch to bundles of sticks after the tray examples. | 19, 32, 48 / 70, 99, 100 | 54, 80, 97 as bundles. |
| 7 · Split into tens plus ones | Split 23 into 20 + 3. | Enter each part and check their sum. | 14, 25, 31 / 47, 50, 62 | 34, 70, 86 with no blocks initially. |
| 8 · Show the same number two ways | Open one tray in 21 to get one ten and eleven ones. | Make two different models with the same total. Allow more than nine singles. | 12, 16, 24 / 22, 31, 35 | 17, 28, 42 with bundles. |
| Practice · Open the nursery | No demonstration or answer hints. | Mix five distinct objectives. | First use lessons 1–5 with 3 spaces filled, 26, tens in 62, 50 and 24. Next use 6–8, 1 and 2 with 81, 39, 27, 1 space filled and 33. | Rotate omitted objectives first. Keep each response tied to its own goal. |

## Prototype interaction

1. **Show 13.** A hand adds one full tray and three plants. One tray briefly opens into two rows of five. The child can skip or replay.
2. **Ask for 14 on the first visit and 34 on the next.** Show the numeral and speak the target. Supply an empty work surface and two reusable controls, one full tray and one seedling. The workspace has room for other totals. No fitted silhouettes, prefilled quantities, live total or automatic stop at the target.
3. **Let the child decide.** Tap or drag to add. Tap a placed piece to return it. Keep undo and check available. Let a child inspect a tray without changing the count. Avoid shrinking individual plants to tiny touch targets for larger numbers.
4. **Check the model.** For 14, accept one tray and four loose plants. For 34, accept three trays and four loose plants. Two trays and fourteen singles have the right value. Acknowledge that and ask for a trade. Four trays and three singles show a place-value reversal. Reopen one tray and count its contents before offering a fresh target.
5. **Transfer.** Ask the child to build the spoken target with sticks and bundles. In lesson 6, reverse the task and offer spoken numeral choices of equal prominence. Track model reading separately from building. A child needing a demonstration gets another independent opportunity.

## Default voice inventory for the prototype

| Moment | English line |
|---|---|
| Model | “Ten little plants fill one tray.” |
| Model | “One tray and three more make thirteen.” |
| Target | “Pack fourteen plants.” / “Pack thirty-four plants.” |
| Tray and single controls | “Add ten.” / “Add one.” |
| Undo and check | “Undo.” / “Check my plants.” |
| Correct total with extra singles | “You have enough. Trade ten loose plants for a tray.” |
| Reversed digits | “Open a tray. How many plants are inside?” |
| Transfer | “Make twenty-five with sticks.” / “How many sticks are there?” |
| Reflection | “Three tens and four ones make thirty-four.” |

At implementation, expand every variable target, choice and feedback line into the Studio list. Reuse exact existing lines. Use the default voice until recordings are available.

## Review before building M3

- Can a child start from the spoken prompt and use tap alone?
- Does 40 work without adding a loose plant? Can the child tell 24 from 42?
- Can a child undo an exchange without losing plants? Does a retry preserve the target? Does practice resume at the correct position?
- Do ten trays fit on a phone without shrinking the controls? Are all choices equally readable?
- Does independent evidence survive retries, interrupted speech and assisted play? Does the next play draw new examples?
