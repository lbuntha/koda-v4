# Learn fast: practice to mastery (steps 0–3)

Owner, 2026-12-02: IXL is the model for how a child learns ("great features or
flow for kids to learn language"); "contents, UI/UX to learn them fast". The
owner approved the mock-up `public/previews/learn-fast-mock.html` ("I love it,
especially UI/UX") and asked that it apply to Khmer too, with the Language
Studio showing what each stop needs.

## Intent

A stop is learned by practising to a mastery score of 100, not by getting
through a fixed list once. Mistakes teach (a short "why" card), the last stretch
is harder (Challenge Zone), and finishing feels like a win (Mastered, a piece of
the unit's prize). One engine and one set of screens for every course.

## Design (approved through the mock-up)

1. **Flow of a letter stop:** Meet → **Practice** (replaces Find and Read) →
   Write (tracing, when published) → Mastered. A check stop: **Practice** over
   the unit's letters and its words and sentences (replaces Find and Read).
2. **Score:** starts at the stop's saved score (0 the first time). Right +15,
   wrong −8; from 80 the Challenge Zone: right +10, wrong −10. Kept between 0
   and 100. Mastered at 100. The score is saved per stop on the device, so a
   child who leaves comes back to the same meter.
3. **Questions, made from what the stop already has** (no new content needed):
   hear the letter → pick it; find the same letter among look-alikes; the meet
   word's picture → which letter; read a word → pick its picture; fill the
   missing piece of a word; build a word from its tiles; read a sentence →
   answer (when it has a question). A sentence without a question is shown to
   read and hear, without points. "Hear" questions only when the device can say
   it (a recording, Sound names, or a voice for the language).
4. **Mixed order:** kinds alternate; a missed question comes back two questions
   later; the pool repeats, shuffled, until 100.
5. **Challenge Zone questions:** build with two extra wrong tiles, fill the gap
   with look-alike choices, find the same with three wrong letters, sentence
   questions. A stop with none of these uses its normal questions at +10/−10.
6. **Why card** after a wrong answer: the word (or letter) split into its
   pieces with the one that matters lit up, a hear button, and one line — the
   learner's help (hint or meaning) in their help language; a reader of the
   course's own language (Khmer children) gets the piece's sound name instead.
   "Got it" goes on.
7. **Mastered:** stars and XP exactly as skills give them (owner: "xp should
   follow skill"): `scoreRound` on first-try accuracy over the practice, the
   same tracker and reward display; the meter's points are not XP; the unit's prize picture with one piece uncovered per mastered
   stop of the unit, "Next" to the next stop.
8. **Language Studio:** Preview and Play this course show the new rounds. The
   Publish step shows a **practice check**: which question kinds the stop can
   make, and what would add more (a picture, a recording, a sentence question).

## Anti-goals

- A child losing progress: a stop already done stays done; mastery is added.
- A Khmer child asked to listen to silence.
- New content needed before a course works.

## Left to the builder

Seeded order of questions, the prize picture per unit (the unit's first
picture word, else a star), file layout within `src/khmerPath/practice/`.
