# Kindergarten in Koda

[Step 1 · Math placement and coverage](kindergarten/math-step-1.md) · [Play Mango Market](kindergarten/market-day.html)

**English only · recommended ages 5–6 · updated 29 December 2026 after comparing all four subjects with IXL**

Build four skills through Koda’s existing skill framework. A child starts with a familiar picture, hears a question, makes something happen, then tries the idea in a new setting. Each subject should work independently. A child who can count but is still learning English should be able to enjoy math.

## Where we are

Updated 29 December 2026. 157 of 219 teaching lessons and 26 of 36 practices are built.

| Subject | Teaching lessons | Practices | Status |
|---|---|---|---|
| Math | 63 of 63 | 10 of 10 | **Built.** On the live site as a draft (v0.3.0) |
| Social Studies | 47 of 47 | 8 of 8 | **Built and reviewed.** On the live site as a draft (v0.1.0) |
| English Language Arts | 62 of 62 | 10 of 10 | **Built.** Draft (v0.1.0), on this computer; not on the live site yet |
| Science | 47 of 47 | 8 of 8 | **Built and reviewed.** On the live site as a draft (v0.1.0) |

Kindergarten is its own grade on the live site, between Pre-K and Grade 1.

**Left to do before publishing Math and Social Studies**

| Who | Task |
|---|---|
| Owner | Try each subject with a child and note what was unclear |
| Owner | In Admin → Subjects on the live site, put Kindergarten Math under Math, Kindergarten Social Studies under Social Studies, Kindergarten Science under Science and Kindergarten English under English (add any subject that is missing) |
| Owner | Record every Kindergarten voice in the Studio on the server. Each skill lists its own lines there; until then Koda uses the automatic voice |
| Owner | Check the Vann Molyvann question (Social Studies, Lesson 48). The Khmer New Year question is confirmed |
| Owner | Record all the voices later: 118 lines for Math and 498 for Social Studies. Until then Koda uses the default voice of the device |
| Claude | Fix what the child found unclear |
| Owner | Publish in the Studio |

## Market Day: one setting for four subjects

The first unit of each subject shares the same market, so a child recognizes the place. The build order is [below](#build-order). Each lesson still launches directly from its subject, saves through Koda’s existing tracker and works without completing any other subject.

| Subject | A child’s first activity | How we know the child learned it |
|---|---|---|
| Math | Put seven mangoes into a ten-frame crate. Fill the empty spaces. | With a different starting amount, choose how many are missing before filling the crate. |
| English Language Arts | Hear “bag.” Slide one tile for each sound, then build the word with b, a and g. | Change one sound to turn bag into bat. Read a new word without a picture hint. |
| Science | Compare paper, cloth and a waterproof sheet as rain falls on a basket. | Predict which cover keeps another basket dry, then check the result. |
| Social Studies | Follow a picture map from the fruit stall to the bakery. | Use a different map key to locate a destination without following the demonstration route. |

Reuse the shared Pre-K pictures first. Match their style when new artwork is needed. A market, school garden, rainy walk and neighborhood give artists a small set of scenes to reuse. Keep objects large and visually distinct. Show consequences directly, such as water soaking through paper. Avoid unrelated animation during a question.

## Artwork reuse across grades

The first source for Kindergarten is the [shared Pre-K picture collection](../src/skills/kit/early/pictures). Its 294 WebP files at planning time include letter and color variants. These pictures are shared in code, separate from the admin Art catalog.

1. Check each proposed object against the shared picture names before commissioning art. Render it with [Picture or SquarePicture](../src/skills/kit/early/Picture.tsx). Use LetterWord for English word tiles so letterforms match Pre-K and Trace.
2. Reuse the same picture across subjects by name. Keep one file per visual. Use Koda’s global Art catalog for suitable additional assets through SvgAsset. Avoid importing another skill’s private assets.
3. Add missing reusable 3D pictures once to the early kit using the existing Pre-K rendering workflow. Keep interactive overlays such as frames and route indicators separate from the object art.
4. Before release, check every picture reference, compare the Pre-K and Kindergarten renderings on a phone, and verify offline playback and asset availability with the Pre-K skills disabled.

## Reference and scope

IXL is the checklist for **topics**. Everything else is Koda’s own: questions, pictures, voice and demonstrations. Lists were read from the US pages on 29 December 2026.

| IXL Kindergarten | IXL skills | Koda units | Teaching lessons | Practices | Hands-on lessons ✋ |
|---|---:|---:|---:|---:|---:|
| [Math](https://www.ixl.com/math/kindergarten) | 369 | 10 | 63 | 10 | 13 |
| [Language arts](https://www.ixl.com/ela/kindergarten) | 209 | 10 | 62 | 10 | 16 |
| [Science](https://www.ixl.com/science/kindergarten) | 65 | 8 | 47 | 8 | 30 |
| [Social studies](https://www.ixl.com/social-studies/kindergarten) | 76 | 8 | 47 | 8 | 20 |
| **Total** | **719** | **36** | **219** | **36** | **79** |

IXL counts “count pictures”, “count cubes” and “count dots” as three skills. Koda teaches the idea once and changes the pictures inside the lesson, so fewer lessons can cover the same topics.

**What was read, and what was not.** Science and Social Studies were read in full. Math skill names were read for sections A to V; the later sections come from the planning matrix. English was read for sections A to JJ and the start of KK. About 27 later skills, under Vocabulary and Grammar, were not visible, so check E8 and E9 against the live page before claiming full coverage.

### What the comparison added

| Subject | Added after comparing | Left out on purpose |
|---|---|---|
| Math | Hear a number, make a set, fewer, same number, one more, one less, break apart 5 to 9, count to thirty, coins | Separate lessons for every picture type |
| English | Vowels and consonants, two words make one, changing first, middle and last sounds, final blends, real or make-believe, feelings, one and many | Letter-by-letter lessons A to Z: Pre-K Words and Trace teach them |
| Science | Magnets, hot and cold, fast and slow, five senses, plant needs, animals changing their home, soil, storms, length of day, car track | Sorting by shape and color: Pre-K Math has it. Named rare species |
| Social studies | City and countryside, rules and who is in charge, compass directions, land and water, not enough for everyone, trade, days and months, fact or opinion | 22 US biographies, the US flag and the Pledge. A US pack can come later |

## Better than IXL: how each lesson teaches

The 3D pictures bring a child in. Their real job is to make the idea clear **in one look**. Every lesson has to pass these rules before it is built.

1. **One idea, one picture.** Say in one sentence what the child should notice. If the 3D picture does not show it, change the picture.
2. **Koda shows it in about ten seconds.** One spoken sentence and one move of the hand, then it is the child’s turn. A tap skips it.
3. **Hands first, then the answer.** Lessons marked ✋ are done by moving things. The practice asks the same idea a new way, by choosing.
4. **The picture proves the answer.** When it is right, the scene shows why: the crate fills, the frog lands, the basket stays dry. The number or word appears after the action.
5. **A mistake shows the way.** Koda repeats the sentence and points at the next move. No red cross and no lost points.
6. **No guessing.** The right answer must not follow a pattern, such as always being the middle number. A test checks this.
7. **Nothing moves without a reason.** Things stay still while a child counts, reads or thinks.
8. **Few words.** One short sentence, always spoken. A child who cannot read can finish every Math and Science lesson.
9. **Light on a cheap phone.** Pictures are small ready-made images of 3D models, shared across subjects, and work offline.

**How we know it is clear:** watch five children aged 5–6 try a lesson. At least four should start without an adult’s help and get the last question right on the first try. If not, change the picture before adding words.

## Start from the existing Pre-K skills

The local lesson files for [Math](../src/skills/prek-math/lessons.json), [Words](../src/skills/prek-words/lessons.json) and [Art](../src/skills/prek-art/lessons.json) contain 79, 52 and 29 entries respectively, including practices. See [Pre-K coverage](PREK_COVERAGE.md).

| Already in Koda | Kindergarten progression |
|---|---|
| Count to 20, compare sets, add and take away with pictures | Explain teen numbers as ten and some more, make ten, connect actions to equations, solve a missing part. |
| Match letters, hear sounds, read short words | Segment and change sounds, spell from dictation and read short connected texts. |
| Sort by shape and color, build pictures, make patterns | Sort by two properties, explain the rule, compose shapes and test designs. |
| Wonder Lab for Grades 1–2 | Prepare younger learners through observation and prediction before the more detailed explanations. |

Offer short optional refreshers for returning learners. Do not require Pre-K completion. Reuse the Pre-K art tools throughout the four subjects. Keep handwriting in Trace and longer stories in Books.

**Kindergarten is its own grade.** Pre-K is age 4 (stored as -1), Kindergarten is age 5 (stored as 0) and Grade 1 is age 6. Names, pictures and numbers live in [grades.ts](../src/lib/grades.ts). Content still stores ages, so give a Kindergarten lesson ages 5–6. Grade 1 shows those lessons too, as a warm-up. A child saved as Pre-K before this change stays in Pre-K.

## Lesson map

✋ means the child does it by moving, placing or tapping things in the scene. ★ marks the Market Day pilot units. Each unit ends with one mixed practice of five questions that covers the whole unit over a few rounds.

### Kindergarten Math · kindergarten-math

| Unit | Teaching lessons, in order | What the 3D picture shows |
|---|---|---|
| M1 Number detectives · **built** | See dots at a glance · count scattered birds · hear a number · pack that many apples ✋ · zero · order numbers | The dots hide after a look, so the child sees “five” instead of counting. |
| M2 Compare and order · **built** | A carrot for each rabbit · which has more · which has fewer · the same number · greatest number · hop along the number line ✋ · who is third | The longer row has fewer animals. Length and number come apart. |
| M3 Make ten · **built** | Fill five ✋ · one more · one less · fill ten ✋ · two colors make ten · hidden part · partners for ten · break apart 5 to 9 | The child’s own mangoes drop into the gaps and the sum appears: 7 + 3 = 10. |
| M4 Teen numbers · **built** | Find the tens · ten and a few ✋ · almost twenty · match a teen · two full tens ✋ | One frame is always full. The second one shows the “few”. |
| M5 Number trails · **built** | Count on · count back · missing neighbors · on to thirty · jump by tens · cross to the next ten | The frog lands on the missing stone. |
| M6 Put together · **built** | Join the ducks ✋ · match a picture to a sum · count on from a number · add zero · turn the sum around · joining stories | The ducks swim together. The row of balls turns around and is still the same number. |
| M7 Take apart · **built** | Take some away ✋ · match a picture to a take-away sum · hop back · how many went · come or go? · going-away stories | The ones that left stay as pale shapes, so what went is still seen. |
| M8 Shape workshop · **built** | Count the sides · turned shapes · two pieces make one shape · will it roll? ✋ · the flat face of a solid · two equal halves | The plain shape shows the two pieces it is made of. |
| M9 Patterns and data · **built** | What comes next · fix the pattern · two clues: color and shape · which does not belong · make a graph ✋ · read the graph | Each fruit becomes one place in its column. |
| M10 Everyday math · **built** | Measure with blocks ✋ · heavy and light · which holds more · first, next, last ✋ · the hour hand · know the money · buy a toy ✋ | Blocks line up under the pencil. The heavy side of the seesaw goes down. |

### Kindergarten English Language Arts · kindergarten-english

**Built 29 December 2026.** The [draft skill](../src/skills/kindergarten-english) has 62 lessons, ten five-question practices and 622 examples. There are four ways to play: choose a card, build with tiles, clap or tap the count, and put a thing where the sentence says. When a lesson asks the child to listen, the screen says “Build the word you hear” and does not print the word; with the sound off, the full sentence is written out. The 989 lines to record are in [lines.json](../src/skills/kindergarten-english/lines.json) and show in the Studio. No audio was made. Letter sounds are listed as “B, as in ball”, because an automatic voice cannot say a bare sound.

| Unit | Teaching lessons, in order | What the 3D picture shows |
|---|---|---|
| E1 Alphabet detectives | Letter names · big and small partners ✋ · look-alike letters b d p q · alphabet order ✋ · vowels and consonants · where does a word end? | b and d turn around on the same stick, so the direction is what changes. |
| E2 Listen closely | Rhymes · the odd one out · clap the syllables ✋ · two words make one ✋ · first sound · last sound | Each clap drops one block, and the blocks are the syllables. |
| E3 Letters make sounds | Consonant sounds 1 · consonant sounds 2 · short a and i · short o and u · short e · the middle sound | The mouth picture and the letter light up at the same moment. |
| E4 ★ Build a word | Push the sounds together ✋ · pull a word apart ✋ · build the word you hear ✋ · change the first sound ✋ · change the last or middle sound ✋ · read a new word | Swap one tile and the 3D thing changes: bag becomes bat. |
| E5 Read short words | Short a words · short e words · short i words · short o words · short u words · finish the sentence ✋ | The picture appears only after the word is read. |
| E6 Two letters, one sound | sh · ch · th · ck, ll, ss at the end · two sounds at the start · two sounds at the end · short or long vowel? | Two tiles click into one tile and make one sound. |
| E7 Useful little words | See it, say it · find it in a sentence · build it ✋ · finish the sentence ✋ · read a question · do what it says ✋ | Read “Put the cup on the box”, then do it. |
| E8 What words mean | Words that belong together ✋ · action words · describing words · opposites · one and many · work out a new word | Opposites move: the balloon goes up, the ball comes down. |
| E9 Make a sentence | Naming words · choose the action word · put words in order ✋ · capital letters · full stop or question mark? · match a sentence to a picture | The scene plays exactly what the sentence says, silly orders too. |
| E10 First stories | Cover, title, writer · who and where · what happens next ✋ · problem and fixed · how do they feel? · real or make-believe · what is it mostly about? | The story pictures shuffle and the child puts them back in order. |

Use English for speech, prompts, hints and teaching text. Keep Koda’s interface language independent. Record each letter **sound** separately from its **name**, with no extra vowel after a consonant. A reading question never speaks the word before the child answers. Dictation does.

### Kindergarten Science · kindergarten-science

The [Science draft](../src/skills/kindergarten-science) has 359 examples. Each lesson has a demonstration and three scored questions. The 16 experiment lessons pair each scored question with a different, unscored trial. Each unit ends with a five-question practice. Start with **Keep the Basket Dry** at level 5.

Science uses Koda’s default English voice. The [recording list](../src/skills/kindergarten-science/recording-lines.csv) identifies 582 new lines and two shared with Math. No audio was generated. The storm lesson follows [National Weather Service guidance](https://www.weather.gov/safety/lightning-tips). Before publishing, check the spoken instructions and pictures with a child on a phone and run the automated checks off the Mac.

| Unit | Teaching lessons, in order | What the 3D picture shows |
|---|---|---|
| S1 ★ Investigate materials | Feel it: rough or smooth · what is it made of? ✋ · bend or stay stiff ✋ · soak up or stay dry? ✋ · choose the best cover ✋ · describe an object | Rain falls on three covers and the basket underneath gets wet or stays dry. |
| S2 Compare and change | Hot and cold · solid or liquid ✋ · ice melts ✋ · fast and slow · does it float? ✋ | The ice shrinks as the puddle grows: the same water. |
| S3 Push, pull and magnets | Push or pull ✋ · big push, small push ✋ · rough road, smooth road ✋ · what a magnet pulls ✋ · magnets that push apart ✋ · build a car track ✋ | The same push on two roads sends the car two distances. |
| S4 Light and sound | What gives light · make a shadow ✋ · move the lamp ✋ · what light goes through · sounds shake things ✋ · send a signal ✋ | Drag the lamp and the shadow stretches at once. |
| S5 Plants and animals | Living or not ✋ · what animals need · what plants need ✋ · parts of a plant ✋ · how animals use their bodies · babies and parents ✋ · five senses | Give water but no light and watch the plant droop. |
| S6 Homes in nature | Hot, cold or wet home ✋ · forest or sea ✋ · plants in dry and wet places · find food and shelter ✋ · animals change their home | The bird builds a nest and the tree looks different. |
| S7 Our Earth | Water, rock and soil ✋ · kinds of soil · things we use from nature · save water ✋ · reduce, reuse, recycle ✋ | Water runs fast through sand and slowly through clay. |
| S8 Weather and sky | What is the weather? · keep a weather chart ✋ · what to wear ✋ · rain, storm and staying safe · day sky, night sky · longer and shorter days · build some shade ✋ | The Sun moves and the shade moves with it. |

Every experiment follows the same three steps: guess, try it, then guess again with something new. Change one thing at a time. Only the second guess is scored.

### Kindergarten Social Studies · kindergarten-community

The [draft skill](../src/skills/kindergarten-community) has 47 lessons and eight five-question practices. Each lesson uses a separate demonstration and three scored examples. Start with **Read the Map Key** and **Follow a Route** in Maps and Places. They are teaching lessons 15 and 16, or levels 17 and 18 with the two earlier practices included.

The [scenarios](../src/skills/kindergarten-community/scenarios.ts) hold 273 examples. Koda shows the first one of each lesson; the child gets three of the others, and different ones next time.

**Changed in the review, 29 December 2026**

- Days and months each have their own picture, with the whole week or year on show, so a child does not have to read.
- Follow a Route is a walk along a road, one step at a time, with a wrong turn to avoid.
- Take Turns asks who still needs a turn. Where People Live compares six homes, from a floating home to an apartment.
- A doctor, a firefighter and a police officer joined the helpers, with a hospital and a fire station.
- Pictures no longer give the answer away, and a thirsty plant now looks wilted.
- Khmer New Year and Angkor Wat questions were corrected.

**Voice.** The owner will record all the voices later. The draft Mac voice was taken out, so until then Koda reads the lines with its automatic voice. 498 lines to record are listed in `output/kindergarten-social-studies-voice-lines.csv`.

| Unit | Teaching lessons, in order | What the 3D picture shows |
|---|---|---|
| C1 Our community | People who help · their tools ✋ · places we share · city and countryside ✋ · which place do I need? · who can help me? | Each helper’s tool shows its job when it is given to them. |
| C2 Rules and working together | Take turns ✋ · why we have rules · who is in charge here? · care for shared places ✋ · vote as a class ✋ · fix a disagreement | Take one rule away and see what goes wrong. |
| C3 ★ Maps and places | Left, right, next to, between ✋ · seen from above · read the map key ✋ · follow a route ✋ · north, south, east, west ✋ · draw the way | The camera rises over the market until it becomes the map. |
| C4 Land and water | Mountain, hill, plain · river, lake, sea · made by people or by nature ✋ · match a photo to the map ✋ · where people live and why | The same river in the 3D scene and as a blue line on the map. |
| C5 Market choices | Need or want ✋ · not enough for everyone · things and services ✋ · who makes it, who buys it ✋ · trade and money ✋ · spend or save ✋ · jobs people do | The jar fills week by week until the kite can be bought. |
| C6 Time and long ago | Days of the week ✋ · months of the year · before, after, next ✋ · then and now: home and school · then and now: travel and talking · a simple timeline ✋ | The same street now and long ago: spot what changed. |
| C7 Our wide world | Flags and symbols · famous places · New Year around the world · festivals of light, harvest and family · foods and clothes we share · people who changed things | Three homes, one festival each: what is the same? |
| C8 How do we know? | What can this photo tell us? · fact or opinion ✋ · which source helps? · ask a good question · check two sources | A magnifier finds the clue in the picture. |

Use world-wide examples with Cambodia among them. Show holidays and beliefs as things families do, without ranking them. Scenes about fairness need one clearly defensible answer, or they are not scored.

## How a Koda lesson should feel

1. Koda demonstrates once with an animated hand and one short spoken English instruction. Allow skipping and replay.
2. Start with three independent questions, following Pre-K. Move from a supported picture to a new example. Use five questions for mixed practice.
3. After a miss, show one useful clue. If needed, model the move and ask a fresh question. Keep first-attempt and assisted results distinct through the existing tracker.
4. Give a tap alternative to drag, large touch targets and visual feedback that does not depend on color. Let a child replay instructions without a time penalty.
5. End with a concrete result such as a packed crate or dry basket. Show parents the specific action learned and what to revisit.

## Build order

| Step | Work | Status |
|---|---|---|
| 1 | Math M1–M5: gaps filled, hands-on lessons, fair answers | Built, live as a draft, 29 December 2026 |
| 2 | Math M6–M7: put together, take apart | Built, live as a draft, 29 December 2026 |
| 3 | Math M8–M10: shapes, patterns and graphs, everyday math | Built, live as a draft, 29 December 2026 |
| – | Kindergarten as its own grade, between Pre-K and Grade 1 | Live, 29 December 2026 |
| 4 | English E1–E5, starting with the Build a word board | Built, 29 December 2026 |
| 5 | Science S1–S4, starting with the rain test | Built and reviewed, live as a draft |
| 6 | Social Studies C1–C4, starting with the picture map | Built and reviewed, 29 December 2026 |
| 7 | The remaining English, Science and Social Studies units | Social Studies C5–C8 and Science S5–S8 live as drafts. English E6–E10 built, 29 December 2026 |

After every step: the owner tries it with a child and then publishes. All the voices are recorded together later; new lessons use the device's default voice until then. Fix what was unclear before starting the next step.

**Shared hands-on boards.** Build each one once and reuse it.

| Board | First used in | Reused in |
|---|---|---|
| Put things in a box or take them out, then check | Math M1 (built) | Math M6, M7, M10 |
| Hop along a path | Math M2 (built) | Days of the week |
| Put in order | Math M10 (built) | English sentences and stories, Social Studies time |
| Sort into boxes | Pre-K (built) | All four subjects |
| Sound and letter tiles | English E4 | English E2, E6, E7 |
| Try it and see | Science S1 | Science S2–S8 |
| Picture map | Social Studies C3 | Social Studies C4 |

### Engineering and content checks

- Follow [the skill build template](SKILL_BUILD_TEMPLATE.md) and [development guide](SKILL_DEVELOPMENT.md). Start with [the early kit](../src/skills/kit/early/index.ts), its tap and sort activities, drag pieces, mixer and round lifecycle. Keep Kindergarten-specific assistance configurable so Pre-K behavior stays intact.
- Prototype reusable boards for frames, sound tiles, experiments and picture maps. Check existing counting and science activities before adding a new engine. Use unique skill and lesson IDs, contiguous local levels and validated prerequisites. Resolve correct subject assignments rather than copying Pre-K metadata.
- Use existing voice and artwork registration. Share repeated English prompts and art. Test audio replay, offline loading, no missing clips and correct name versus sound playback. Never score an unheard listening prompt as a wrong answer.
- Test generated questions for one defensible answer, plausible distractors, repeated examples and unintentional cues. Include first-try, hint, retry and resume tests. Provide print equivalents for suitable visual tasks and identify audio-dependent ones explicitly.
- Run skill registry, age, curriculum and teaching-content checks, focused interaction tests and production bundle checks. Verify the existing Pre-K skills still work. No new standalone language course, studio or progress service is proposed.
