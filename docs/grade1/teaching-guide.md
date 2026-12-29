# Teaching Grade 1 in Koda

[Curriculum map](../GRADE_1_SKILL_PLAN.md) · [First Math unit](math-step-1.md) · [Code and design](build-guide.md) · [Other subject pilots](subject-pilots.md)

**Design question for each lesson** — What can the child do tomorrow with a new example, after the demonstration and highlights have disappeared?

## Start where the child is

Embed one invitation in the opening demonstration. Let the child try the controls before interpreting mistakes. These observations guide support. They carry no placement score and never lock a subject.

| Subject | Invite the child to try | When it is difficult | When it is easy |
|---|---|---|---|
| Math | Put eight plants in a tray, fill it and add two more. | Touch each plant once. Fill five, then ten. Open the tray to confirm its contents. | Start with a teen number. Change the number of tens while keeping the ones fixed. |
| English | Listen to “mat,” move a counter for each sound, then build it from letters. | If the child can segment but cannot build, teach the missing letter link. If segmenting is hard, blend two familiar sounds together first. | Change one letter and read a new line containing the resulting word. |
| Science | Watch two same-size pads touch equal spills. Point to the smaller puddle. | Replay at the same speed and align the two final views. Teach the words “more” and “less” by pointing. | Choose which condition to keep the same for another comparison. |
| Social Studies | Match the gate in a picture to its map symbol and take one step toward it. | Pair the overhead view with the familiar scene. Practice the key before asking for directions. | Change the start point and add a blocked path. |

If a child succeeds after hearing simpler English, keep the underlying challenge and simplify the language. If tapping succeeds after dragging failed, keep the tap route. Design Math, Science and Social Studies so a child who cannot yet read can finish using voice, gestures and models. Provide equivalent visual signals when audio is unavailable. Leave listening-specific goals pending until they can be heard.

## A possible first week

Each row is an invitation for a separate visit. Choose a subject according to the child’s current path. A shared story, drawing or brief conversation can be done outside the app. The week illustrates pacing, with no required streak or extra scored entries.

| Visit | New work | Return to an earlier idea | Short language opportunity |
|---|---|---|---|
| 1 | Fill the last places in a tray. | Recall a group of five from Kindergarten. | Hear a short garden story and draw what happened first. |
| 2 | Move a counter for each sound in a word. | Fill a different tray without the hand animation. | Label the drawing with a known letter or dictate a word. |
| 3 | Test two materials on equal spills. | Build a new word with familiar sounds. | Finish “I saw …” by pointing, speaking or drawing. |
| 4 | Find the garden gate using a map key. | Choose a material for a new spill before seeing the outcome. | Tell a partner how to find the gate. |
| 5 | Build 14 using a full tray and singles if ready. | Follow a changed map or revisit the most difficult earlier idea. | Reread a familiar line, then try a fresh line with known spellings. |

### Keep reading, writing and listening separate

| What we want to know | Child action | What counts as support |
|---|---|---|
| Can the child understand the story? | Listen and order events, then point to evidence. | Narration is part of a listening task. It gives no independent decoding evidence. |
| Can the child read a new word? | Read an unfamiliar printed word and choose its spoken match among close alternatives. | Reading the target aloud for the child makes the attempt assisted. Keep picture clues hidden. |
| Can the child spell it? | Hear a familiar word in context and construct it using a full set of plausible letter choices. | Highlighting only the needed tiles gives away the spelling. |
| Can the child compose? | Plan with a drawing, produce a message, reread and improve it. | Mark adult transcription, dictation or tile support. Assess the idea separately from handwriting and spelling. |

For each reader, inventory the spellings already taught, any explicitly introduced irregular words and words an adult must supply. For example, use “Pip can sit.” only once the child knows those letter sounds and has met the name Pip. Offer a new line such as “Pip can nap.” once those letters are ready. Keep listening stories richer than the child’s current independent reading level.

For an original writing sample, ask the reviewer to notice one strength and suggest one improvement. A story needs two connected events. A fact note needs an accurate detail. An opinion needs a reason. A child can communicate a strong idea with emerging spelling. Avoid automatic right/wrong grading for free writing, oral expression and handwriting.

These routines draw on the What Works Clearinghouse guides for [early reading](https://ies.ed.gov/ncee/wwc/PracticeGuide/21) and [elementary writing](https://ies.ed.gov/ncee/wwc/PracticeGuide/17). The model-to-number progression and varied story structures draw on its [elementary mathematics intervention guide](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/WWC-PraxGuide-Elementary-Math-Summary-508c.pdf). The example schedule is a Koda proposal.

## Turn a mistake into the next teaching move

| Child’s response | Check before assuming the cause | Show one helpful thing | Fresh independent question |
|---|---|---|---|
| Builds 43 for 34 | Ask the child to open one tray and count it. | Keep the tens grouped. Touch each tray once while counting by tens. | Build 25. |
| Writes 8 in 6 + 2 = 5 + □ | Check whether the child understands that both sides have a value. | Build two equal rows and hide a part of one. | Complete 4 + 3 = 6 + □. |
| Adds because a story says “more” | Ask the child to identify the larger group. | Align the rows and cover the unknown shorter row. | “Kim has nine. Kim has two more than Sam. How many does Sam have?” |
| Gives four sounds for “ship” | Check whether the child is counting letters. | Slide sh together over one sound counter. | Map the sounds in “shop.” |
| Chooses a word using the picture | Repeat with the picture covered. | Blend each sound and then reveal the picture. | Read a new word with the same pattern. |
| Judges absorbency by size alone | Check whether the two samples were equal in area and thickness. | Restart with matched samples and equal spills. Compare the water left. | Predict with another pair using the evidence just collected. |
| Follows the old route on a new map | Ask the child to point to the new destination symbol. | Match one symbol to the key. Keep the route hidden. | Reach a different destination with two valid paths. |
| Treats an opinion as a fact | Ask what the photo actually shows. | Compare “There are two boats” with “This is the best boat.” | Select the claim a new photo supports. |

For Math stories vary the unknown across final amount, change and starting amount. Also vary the unknown in comparisons. Use the same numbers in different structures so the operation must come from the story. For English keep spoken alternatives in the same voice with equal pauses. For Science a surprise during exploration is useful evidence. Never score the first prediction.

## Progress across visits

Use the existing [mastery calculation](../../src/lib/learning/mastery.ts), [recommendations](../../src/lib/learning/recommend.ts), [daily lesson choices](../../src/curriculum/dailyLessons.ts) and [challenge rules](../../src/curriculum/challenge.ts). Keep these as the source of truth if thresholds change.

| Evidence | Teaching response |
|---|---|
| One successful round | Acknowledge the action. At the current 80% recommendation threshold, 3/3 qualifies and 2/3 falls short. Offer the next available lesson when eligible. |
| A miss on one structure | Give a targeted example. Offer a fresh return visit. Leave other subjects available. |
| Strong performance across visits | For a concept, Koda currently requires at least eight answered questions, 85% unaided first-try accuracy, a completed lesson and practice on two distinct days for mastery. |
| Persistent difficulty | Use the existing warm-up recommendation. Change representation, check language and controls, and return to the same goal with smaller numbers or fewer steps. |

**Worked example.** On the first day a child builds three numbers correctly. On a later day they get two of three right on the first try. The cumulative result is five of six. A third round with three new, unaided correct responses brings the result to eight of nine, about 89%. With the same concept key, a completed lesson and two days of evidence, this meets the current mastery criteria. Three perfect answers on one day never establish retention.

Use new forms on return visits. Keep practice scores separate when the tracker has only a single mixed score. A five-question mixed result cannot establish five individual concept results. Check that scored evidence reaches the intended concept before promising parent reports. Avoid chaining every lesson to mastery of the previous one. Reserve prerequisites for knowledge genuinely needed to perform the next task.

## Four end-of-year demonstrations

Use these as transfer activities after the relevant unit or optional family activities. They add no required lessons. Each stands alone.

| Subject | What the child makes | Evidence a reviewer can see | Change for the next visit |
|---|---|---|---|
| Math | A picture graph of three groups of garden produce | One mark per item, correct totals and an accurate comparison after moving an item | Change which group starts largest. |
| English | A short note explaining a choice of plant | A clear choice, a relevant reason and a revision the child can point to | Write to a different reader about a new choice. |
| Science | A model cover inspired by an animal shell | A prediction, a fair comparison and a change supported by the result | Change one material and retest. |
| Social Studies | A two-event display using a dated photo and a short account | Events in order, a supported claim and one question the sources leave open | Replace a source and reconsider the claim. |

## Before calling a lesson ready

Write down the exact action named by the title, the examples and their answers, the likely misconception, one clue, a new transfer task, and the later review. Include narration, offline fallback and accessible controls. A second reviewer should try to solve the task from accidental clues alone. If location, size, color, animation, audio length or option wording gives it away, revise it. Observe a child with the adult silent before claiming independent use.
