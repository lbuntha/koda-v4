# Pre-K: every topic, and where Koda teaches it

The owner asked (2026-12-29) for Koda to cover every topic in IXL's Pre-K math and language lists.
**Topics only.** Lessons, words, pictures and questions are always our own. Several of their
"count dots", "count cubes" and "count shapes" skills are one lesson here, with things that change.

## Math

| Topic | Koda |
|---|---|
| Find and hear numbers to 10; count to 10; show a number; count out | Math for Little Ones, Count to 10 |
| One more, one less | same |
| More, fewer, same number | Compare |
| Colour, shape, size and longer patterns | Sort and patterns |
| Inside and outside, on and under, top and bottom, next to | Where is it? |
| Same, different, sort by colour, shape and kind | Same and different; Colours and shapes; Sort |
| Circle, square, triangle, rectangle; shapes in real things | Colours and shapes |
| Long and short, tall and short | Compare |

**Built 2026-12-29: Math for Little Ones, part 2 (26 lessons + 6 practices, lessons 48 to 79)**

| Unit | Lessons |
|---|---|
| More numbers | what number comes next; numbers in order; first, second, third; bigger or smaller number; dots to 10; count to 20; hear numbers to 20; one for each friend |
| More places | above and below; in front and behind; left, middle and right |
| More shapes | count the sides and corners; ball, box, can and cone; flat or solid; solid shapes in real things |
| More sizes | wide and narrow; heavy and light (a seesaw shows it); holds more, holds less |
| Put together, take away | together to 5; together to 10; take away to 5; take away to 10; little number stories |
| Money | riel notes; US coins; count one-cent coins |

The sum (2 + 1 = 3) shows only after the child has the answer. Written sums stay in Addition and Subtraction.

## Language (English only for now)

**Built 2026-12-29: Words for Little Ones, `prek-words` (46 lessons + 6 practices)**

| Unit | Lessons | Topics |
|---|---|---|
| Names of things | 6 | things at home, animals, food, colour words, number words, what goes together |
| Words that tell more | 5 | action words, describing words, opposites, one and many, feelings |
| Listen to the sounds | 8 | rhymes, which does not rhyme, clap the word, one clap or two, put sounds together, first sound, last sound |
| Letters | 10 | big letters (4), small letters (4), match big and small, letters that look alike |
| Letters make sounds | 8 | letter sounds (3), the sound in the middle (2), read a short word and find its picture (3) |
| First reading | 9 | same word, small words (4), words in a sentence, parts of a book, real or pretend, what happens next |

Place words (in, on, under, above, behind) are taught in Math for Little Ones. Written words are set in the
letters Trace teaches (`LetterWord`), all in one colour, so a letter is known by its shape.

Writing letters stays in Trace. The English course "Letters and sounds" is for older beginners.
Every picture is a clear 3D render, as in math.

## Art (English and Khmer)

**Built 2026-12-29: Art for Little Ones, `prek-art` (24 lessons + 5 practices)**

| Unit | Lessons |
|---|---|
| Colours | mix two colours, light and dark, which paint for this thing, warm and cool, paint it the same |
| Lines | straight, wavy, zigzag, round, finish the line |
| Shapes make pictures | house, fish, car, cat, flower |
| Patterns and prints | print a pattern, longer prints, butterfly, kite and beetle (both sides the same) |
| My own picture | any colours, funny face, dress Rabbit, make a place, draw it. Nothing here is wrong |

The boards (trace, build, paint, make, stick, draw) live in `src/skills/kit/early/art`, for any skill to use:
a skill gives its questions and its words (`prek-art/activities/boards.tsx` shows how). They are drawn in code,
so a new picture is a few lines in `shapes.ts` and nothing to download. Yellow is there only as paint.
