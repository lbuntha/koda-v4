# Kindergarten Math · Step 1

> First design notes. The lesson list and unit numbers now live in the [full plan](../KINDERGARTEN_SKILL_PLAN.md).

[Play Mango Market](market-day.html) · [Full Kindergarten plan](../KINDERGARTEN_SKILL_PLAN.md) · [Planning matrix](math-coverage.csv)

## First playable lesson

**Make ten with mangoes** belongs to M3, lesson 4. The goal is for a child to find the missing part of ten. The market stall acts as the frame. A familiar rabbit needs a full crate. Leave the empty positions visible and keep the fruit still while the child counts.

- **Watch.** Seven mangoes are packed. Empty positions light up, then show 1, 2, 3. A hand points to 3. Three mangoes arrive one by one. The equation appears only after the action.
- **Try.** The child sees 8, 6 and 5 mangoes across three rounds. Answer positions shuffle. A miss reveals the spaces, then the count. Replaying the example preserves the current round.
- **Hear.** Listen repeats the prompt. This local HTML study uses browser speech synthesis in English where available. Before release, replace synthetic narration with reviewed Koda voice clips and make timings follow the actual clip. Test with audio off, with a slow voice and without network access.
- **Check transfer.** The replay starts at 9, 7 and 4. For production add a fresh example with a different object and scattered gaps. Record independent first attempts separately from prompted retries. Never award progress for the example.
- **Scope.** Open the HTML directly in a browser inside the checkout. No sign-in, database or app registration is required. This preview does not save progress. Use the real early round lifecycle for the production skill.

## Grade placement

Use the skill ID `kindergarten-math` with a visible name of Kindergarten Math and an age range of [5, 6]. Show it under Math. An optional Kindergarten collection can group the four subject cards later. Make Pre-K refreshers available without locking new learners out.

| Age | Existing grade | Intended behavior once published |
|---|---|---|
| 4 | Pre-K | Default to Pre-K. Test that early recommendations respect enrollment eligibility. |
| 5 | Pre-K | Recommend Kindergarten Math when ready. Preserve Pre-K access and existing work. |
| 6 | Grade 1 | Offer Kindergarten review alongside Grade 1. Keep the child's existing starting point. |
| 7 | Grade 2 | Allow voluntary review. Keep Grade 2 as the default. |

Koda’s [age chips](../../src/lib/ages.ts) group ages four and five. The editor must preserve an exact lower bound of five on save. Verify the Studio round trip because selecting both whole chips would include age four. [Curriculum grade selection](../../src/curriculum/index.ts) uses integer grades and KH tags. Avoid adding a new integer or assigning a false Grade 1 tag. The [enrollment API](../../server/app/routers/skill_registrations.py) checks minimum age separately from recommendations. Test actual learner accounts, including a returning account that already has a Pre-K registration.

## What the matrix covers

The [IXL US Kindergarten Math listing](https://www.ixl.com/math/kindergarten) and its [skills view](https://www.ixl.com/math/kindergarten/skills) organize 369 skills across alphabetic sections. This first pass maps the 52 section codes A through ZZ to Koda actions. The rows are original summaries and proposals. A section match is not proof that every individual item is covered. Review each skill within a section before signing off. The existing [Pre-K Math lesson IDs](../../src/skills/prek-math/lessons.json) identify optional reusable foundations.

The [main plan](../KINDERGARTEN_SKILL_PLAN.md) has five goals per unit, in order. M3.4 means the fourth teaching goal of unit M3. Practice follows each unit with a separate course reference. Reuse the same lesson for varied representations only when the learner action is equivalent.

**Scope changes exposed by the mapping**

- Make counting through 30 explicit before crossing decades to 100. Include one more and one less at both ends of a decade.
- Keep position and same/different as short picture reviews. Use Pre-K assets without requiring another skill to be installed.
- Give M10 a separate money extension for recognizing currency and comparing spending with saving. Tokens alone cannot assess currency knowledge. Decide on the currency set before art production.
- Validate the 50-lesson estimate after reviewing individual objectives. Keep optional extensions out of the advertised lesson total until scheduled.

## Visual and instructional rules for all ten units

Use the [shared early pictures](../../src/skills/kit/early/Picture.tsx) before requesting art. Keep the market, garden and workshop consistent. Reserve movement for showing relationships. Never move countable objects during an independent prompt. Pair English speech with a simple action and an always-visible replay control. Give the child time to think.

| Unit | Scene and animation | First instruction |
|---|---|---|
| M1 | Garden birds settle before counting. Tapped birds receive a marker. | Tap each bird once. |
| M2 | Fruit baskets line up in pairs after the choice. | Which basket has more? |
| M3 | Mangoes land in the remaining ten-frame spaces. | How many more make ten? |
| M4 | A ribbon wraps ten sticks. Loose ones stay visible. | Make fourteen with a ten and some ones. |
| M5 | A frog hops on a number trail after the child chooses. | Which number comes after twenty-nine? |
| M6 | Two groups of ducks swim together and stop. | How many ducks are together now? |
| M7 | A few apples roll into a shopping bag. | How many apples are left? |
| M8 | Two triangles slide together along a shared edge. | Make a square with these triangles. |
| M9 | Each vote moves into exactly one picture-graph cell. | Which fruit got the most votes? |
| M10 | A shopkeeper exchanges counters one at a time. | Which toy can you buy with four tokens? |

## Production handoff

Start with five M3 goals and a mixed practice. Reuse EarlyStage, the mixer, shared pictures, standard recording registration and useEarlyRound. Verify reduced motion, keyboard activation, a narrow phone, replay during a round, offline audio and distinct answer options. Check each question against the displayed number of empty spaces. Use the same underlying ten-frame data for worksheets. No videos or copied IXL exercises are required.
