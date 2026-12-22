# Addition learning-kit review

Reviewed 22 December 2026 against the local Koda learning-kit checklist and Counting. Scope includes all 52 teaching lessons and 12 practice sets. This is a review of implementation and content. No child learning outcomes were measured.

## Update after the Doubles pilot

All 52 teaching lessons now have two worked examples in English and Khmer. The retry card keeps the live answer blank. Guided help returns the question to the child. The 12 practice sets now include all 52 methods, with paired questions for two-step stories and age filtering when the learner’s age is known. All 12 activities have worksheet support.

The [voice scripts](../output/addition-voice-lines.csv) are ready for recording. Remaining checks include listening with beginning readers, testing both languages on more screen sizes, and reviewing how mixed practice contributes to mastery. The findings and age table below describe the original review before these changes.

## Original decision

Addition has broad coverage and uses the shared round controls. It does not yet meet the full kit. Prioritize a clear example, an independent retry and a transfer question before expanding the catalog. No age bands, lesson IDs, learner progress or app behavior changed in this review.

## Findings in priority order

1. **First retries can reveal the answer.** In a rendered doubles round I entered 7 for 4 + 4. The feedback showed “4 and 4 is 8.” and “Try again”. The static example also used 4 + 4. See [FactDeck](../src/skills/addition/activities/FactDeck.tsx#L483), [retryMessage](../src/skills/kit/teaching.ts#L29) and [models](../src/skills/addition/internal/examples.ts#L21). Similar answer-bearing messages occur in StoryBoard, BondTree, FrameFill, BlockYard and PlaceValueDesk. First point to the mistake, then offer a different worked problem. If Koda demonstrates the actual answer, record support and require a fresh independent problem before treating the method as learned.
2. **The worked example often explains the interface instead of the math.** [Example construction](../src/skills/addition/internal/examples.ts) uses the lesson objective as the question and reuses activity instructions for all three steps. A child hears “A double is the same number twice” without hearing the actual question. “Tap” and “type” can refer to controls absent from the example. [The dialog](../src/skills/kit/chrome/SkillGuide.tsx#L94) reads text while the intermediate visuals are hidden from assistive technology. Write dedicated English and Khmer example narration, including the numbers and the reason for each move. Register the exact lines for recording. Check them without looking at the screen.
3. **Some models teach a different task.** The [open line](../src/skills/addition/activities/JumpLine.tsx#L226) offers one jump of 2–9, but its example splits 13 into 10 and 3. Use 26 + 4 with one arc ending at 30. Save the split jump for tens then ones. The [comparison intro](../src/skills/addition/lessons.json#L2818) asks for a combined total while the story asks for the larger quantity. For the six story types, give an actual short story and an aligned bar model. Replace “89 ≫ 60” with a spoken judgment such as “89 is too high. We expected about 60.”
4. **Guided help can become a sequence of taps.** [Teaching helper](../src/skills/addition/internal/teaching.tsx#L12) speaks only on start, first tap and finish. A whole group of dots is one button. Later taps can repeat the same instruction. Unhandled modes return the input values, so a story can lose the relationship between the people and quantities. Walk the actual frame, objects, number line, bars or columns one meaningful move at a time. Include the carried digit and its place. Keep the final response for the child.
5. **Mixed practice can be too advanced and can blur mastery.** Eight sets contain content above the set's youngest age. Practice number lines can reach hundreds from age six. The 12 sets cover 51 of 52 teaching modes. Multi-step stories are missing. Preserve both halves of each story when adding them. A mixed round currently has one concept key, so review per-question attribution before using that score to skip lessons. See [practice contract](../src/skills/addition/addition.practice.test.tsx#L86). The placement search assumes increasing difficulty. Check a child who knows ten-frames but has never used an open line, since the latter appears before make-five and make-ten.
6. **Difficulty is only loosely adaptive.** [Pacing](../src/skills/addition/internal/pace.ts) chooses by sum or item count from two valid draws. This preserves constraints but cannot distinguish 1 + 9 from 5 + 5 when making ten. Use method-specific difficulty, such as distance to ten, number of carries or missing-part position. Keep the seeded bypass. Verify with controlled questions at equal totals.
7. **Small targets and incomplete paper support.** [Finger controls](../src/skills/addition/activities/CountTray.tsx#L568) start at 28 × 32 CSS pixels at the default 16px root. Use at least 48 × 48 and stack hands when needed. [Worksheet registrations](../src/skills/addition/index.ts) include figures for six activities. Count-all and combine return no printed prompt, and StrategyPicker returns null. Provide group pictures and printable route comparisons before claiming full coverage.

## What a clear example looks like

For the break-apart lesson, show one change at a time. Keep the same counters in the same positions as the child moves between steps. Mark the two moved counters with an outline as well as color. Replay each line on request.

| Screen | What the child sees | What Koda says |
|---|---|---|
| Question | A ten-frame holding eight and five loose counters | “We have eight and five more. How many altogether?” |
| Find the gap | Highlight the two empty spaces | “Eight needs two more to make ten.” |
| Split five | Move two loose counters into the gaps. Leave three outside. | “Take two from the five. Three are left.” |
| Combine | A full frame and three loose counters, then 10 + 3 = 13 | “Ten and three make thirteen. So eight plus five is thirteen.” |
| Your turn | A fresh frame showing 8 + 4, with the solution hidden | “How many will fill the frame? How many will be left?” |

If the live question is 8 + 5, use a different example. For a child who cannot read yet, test whether they can follow by listening. For older children, ask why the total stayed the same when two counters moved.

## Checklist

| Kit area | Assessment |
|---|---|
| Age and sequence | See all 64 entries below. Age alone cannot establish readiness. |
| Screen and touch | Partial. Verify all activities at 320 and 390px in both languages, including wrapped text and the last button. |
| Wording and localization | English and Khmer steps exist. Check example clarity and have a fluent Khmer educator review the spoken lines. |
| Standard settings | Shared manifest features and settings are declared. Check live overrides after deployment. |
| Shared rounds | All 12 activities use the kit. 50 teaching lessons have five questions. Two use six to keep paired tasks together. Consider two pairs instead of three. |
| Practice | Independent mode is wired. Sets range from 6 to 14 questions. Counting also uses longer practice. Offer short resumable blocks, particularly for younger children. |
| Together | Shared retry entry point is present. Method coverage needs work. |
| Adaptation | Custom two-draw pacing differs from Counting. Verify improvement by method. |
| Interests | Object preferences are wired in CountTray. Check story context and avoid changing numerical difficulty. |
| Mastery | All lessons have concept keys. Mixed-mode attribution needs verification. |
| Voice | Scripts exist. Test actual clips, pronunciation, and fallback in both languages. Automated tests did not play real audio. |
| Worksheets | Partial visual and printable coverage. |
| Placement | Shared switch and enough lessons are present. Validate placement against non-monotonic lesson difficulty. |

## How to check learning speed

Measure time and number of attempts until the child solves two different, unseen questions independently. Check one more unseen problem the next day. Compare within the same method and starting skill. Track requests for help, exits and wrong taps. Faster tapping or an immediate correct retry after seeing the answer is insufficient evidence of learning.

## Age review

The table is an instructional screening, not a certification of national alignment. The historical [Cambodian mathematics syllabus](https://api.weteka.org/public/orgs/63fc7c5751508ff62e6ce857/pdf/1ea8c43c-0ce6-4aa2-bfa6-d50d66f252b8.pdf#page=11) introduces joining real objects with small totals. [England’s primary guidance](https://assets.publishing.service.gov.uk/media/60095297e90e073ed0cf386c/Maths_guidance_introduction.pdf#page=10) sequences composing ten, crossing ten and larger calculations. [California grade two](https://www2.cde.ca.gov/cacs/id/web/303) includes unknowns and two-step word problems. These are broad reference points. Current Cambodian grade-by-grade alignment remains unverified. “Fits” means plausible with the listed support. “Check” flags a specific readiness or design issue.

| Lesson | Ages | Fit | Reason or support |
|---|---|---|---|
| Add by Counting All | 5–6 | Fits | Count real objects before reading the equation. |
| Put Them Together | 5–6 | Fits | Keep the same objects visible when groups join. |
| Count On | 5–7 | Check | Start within ten before crossing ten. |
| Start with the Bigger Number | 6–7 | Fits | Use unequal groups so the larger start is clear. |
| Adding Zero | 5–7 | Fits | Show an empty group alongside a full one. |
| Adding One | 5–7 | Check | Check counting beyond ten before starting at 15. |
| Use Your Fingers | 5–7 | Check | Enlarge finger controls for small hands. |
| Five Frame | 5–6 | Fits | Use a single row of five. |
| Ten Frame | 5–7 | Fits | Keep two rows of five aligned. |
| Number Bonds | 5–7 | Fits | Show the two parts and the whole together. |
| The Number Path | 5–7 | Check | Start with small hops within ten. |
| The Open Number Line | 7–9 | Check | Match the example to the single jump. |
| Base-Ten Blocks | 6–8 | Check | Check tens and ones before two-digit sums. |
| The Place-Value Chart | 6–8 | Fits | Line up each digit with its place. |
| Doubles | 6–8 | Fits | Build equal rows before recalling facts. |
| Near Doubles: One More | 6–8 | Fits | Start from a secure double. |
| Near Doubles: One Less | 6–8 | Fits | Show one counter taken away from a double. |
| Make Five | 5–7 | Check | Introduce alongside five-frame before larger numbers. |
| Add to Make Ten | 5–7 | Check | Introduce alongside ten-frame before near doubles. |
| Reach the Next Ten | 6–8 | Fits | Show the next ten as a visible endpoint. |
| Reach the Next Hundred | 7–9 | Fits | Check hundreds and tens first. |
| Break One Number Apart | 6–8 | Fits | Use a full frame and visible leftovers. |
| Split Both Numbers | 7–9 | Fits | Split into tens and ones with place labels. |
| Use a Fact You Know | 6–8 | Fits | Use a previously mastered fact. |
| Fact Families | 6–8 | Check | Check subtraction readiness for the reverse facts. |
| Switch the Numbers | 6–8 | Fits | Swap the same two groups without changing the total. |
| Friendly Pairs | 6–8 | Fits | Use a visual pair that fills ten. |
| Give and Take Back | 7–9 | Fits | Show the overshoot and jump back. |
| Adding Tens | 6–8 | Fits | Use rods before symbols. |
| Adding Hundreds | 7–9 | Fits | Use hundred flats before symbols. |
| Tens, Then Ones | 7–9 | Fits | Keep separate tens and ones jumps. |
| Hundreds, Tens and Ones | 7–9 | Fits | Line up hundreds, tens and ones. |
| Expanded Form | 7–9 | Fits | Use place labels beside each expanded part. |
| Partial Sums | 7–9 | Fits | Keep partial totals visible to reduce memory demand. |
| Left to Right | 8–9 | Fits | Keep the running total visible initially. |
| Trade Ten Ones | 6–8 | Check | Require ten ones for one rod before abstract carrying. |
| Trade Ten Tens | 7–9 | Fits | Check ten rods can be exchanged for one flat. |
| Two Carries | 8–9 | Fits | Show each carry in its new column. |
| The Written Method | 7–9 | Fits | Check one physical exchange before written carrying. |
| Three or More | 6–9 | Check | Start with three small numbers for younger learners. |
| Compatible Numbers | 7–9 | Fits | Mark one friendly pair at a time. |
| Keep a Running Total | 7–9 | Fits | Record each subtotal before continuing. |
| About How Many | 8–9 | Fits | Show both neighboring round numbers. |
| Could That Be Right? | 8–9 | Check | Explain too high or too low in everyday words. |
| The Missing Part | 6–8 | Fits | Move from a covered part to a blank equation. |
| Getting More | 6–8 | Check | Offer simple joining stories earlier without running totals. |
| Two Kinds, One Total | 6–8 | Fits | Use two labeled parts and one whole. |
| How Many More? | 7–9 | Fits | Show the starting amount and highlight the change. |
| Where Did It Start? | 7–9 | Fits | Hide only the starting quantity. |
| How Many Altogether? | 7–9 | Check | Correct the audio to ask for the larger amount. |
| Two Steps | 8–9 | Check | Keep changes paired and include in independent practice. |
| Which Way Is Best? | 8–9 | Check | Compare two visible routes using the same numbers. |
| Practice: Frames | 5–7 | Fits | Methods start within the band. Check readiness before mixing. |
| Practice: Counting Trays | 5–7 | Check | Later starting ages within this set — Start with the Bigger Number |
| Practice: Number Bonds | 6–9 | Check | Later starting ages within this set — Split Both Numbers |
| Practice: The Number Line | 6–9 | Check | Later starting ages within this set — The Open Number Line, Reach the Next Hundred, Give and Take Back, Tens, Then Ones |
| Practice: Base-Ten Blocks | 6–9 | Check | Later starting ages within this set — Adding Hundreds, Trade Ten Tens |
| Practice: Written Strategies | 7–9 | Check | Later starting ages within this set — Left to Right |
| Practice: Facts | 6–9 | Fits | Methods start within the band. Check readiness before mixing. |
| Practice: Chains | 6–9 | Check | Later starting ages within this set — Compatible Numbers, Keep a Running Total |
| Practice: The Written Method | 7–9 | Check | Later starting ages within this set — Two Carries |
| Practice: Estimating | 8–9 | Fits | Methods start within the band. Check readiness before mixing. |
| Practice: Story Problems | 6–9 | Check | Later starting ages within this set — How Many More?, Where Did It Start?, How Many Altogether? |
| Practice: Choosing | 8–9 | Fits | Methods start within the band. Check readiness before mixing. |

## Wrong-answer card from the Counting screenshot

Keep the friendly mascot, short heading, prominent retry and optional example. [FroggySkip](../src/skills/counting/activities/FroggySkip.tsx#L504) uses the same line for every incorrect missing-number choice. A child can follow “Find two pads in a row with numbers. How big is the hop?” more easily if the card also shows the relevant pads. For 2, 4, □, 8 show a curved arrow from 2 to 4, then a second arrow ending at the blank. Leave the blank empty. Avoid requiring the child to remember a sequence hidden behind the dialog.

For addition doubles, keep 4 + 4 visible and show two aligned rows of four dots. Ask “Count the top row. Keep counting on the next row.” Offer a separate worked example with 3 + 3. After another miss, let the child tap dots in order. Return to the original problem without filling in the total.
