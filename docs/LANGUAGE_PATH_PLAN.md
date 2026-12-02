# Language Path: one model for learning any language

Status (2026-12-01): approved; phases 1–4 built (server, app reads units, Studio, vowel stops + unit 9 drafts for the owner to check). Phase 5 (English) next.

## Why

The Khmer Path works, but its shape stops at the 33 consonants. The letters,
their 8 groups and their order are written in code (`src/khmerPath/letters.ts`).
Adding vowels, feet, words and sentences, or an English course, would each need
a programmer.

The owner wants one clear model that any language can use, with three parts:
**reading** (spelling is part of reading), **writing**, and checks along the way.
All content lives in the Studio, so a course grows by adding units, not code.

## The model

```
Course   Khmer, English, … one per language
  Unit   a book chapter: "ក ខ ច ឆ", "Vowels 1", "Words with ា"
    Stop one thing to learn: a letter, a vowel, a word family
      Steps   chosen from one shared set, in order
```

**Steps** (the same set for every language):

| Step | What the child does | Counts as |
|---|---|---|
| Meet | sees it, hears it, sees a word with it | reading |
| Find | picks it out from others they have met | reading |
| Write | traces it (Trace sets, the ladder decides "can write") | writing |
| Read | taps sounds, reads words and picks the picture | reading |
| Spell | builds a word from its pieces | reading |
| Sentence | reads a sentence and answers it | reading |

A **check** is a stop at the end of a unit. It uses Find, Sentence and Spell
over everything in the unit.

A stop lists only the steps it needs. A vowel stop might be Meet, Find, Write,
Read. A word-family stop might be Read, Spell. A story stop might be Sentence
only. Each step's content is what Phases A–C already store: sounds, words with
pictures and tiles, sentences, recordings.

## Same rules everywhere (already built for Khmer)

- Every item has its own **OK**. Changing the text clears it. Only the owner
  publishes, and only when every item is OK. Children read a frozen copy.
- **Offline first.** What a phone has downloaded works without internet;
  updates come in the background, with a deadline.
- **Progress never goes down.** A stop is learned once its core steps are done.
  A step added later is offered next, but never removes a tick.
- **Logged** as reading or writing in the learning journal and parent reports.
- **Pictures:** Koda icons, or uploaded by the owner. **Voices:** recorded
  or uploaded later, optional until then.

## Scale

- A course index (its units, titles, how many stops) is small and comes first.
  A unit's content is downloaded when the child reaches it, and kept on the
  phone. A phone never downloads a course it is not learning.
- Every stop has a stable id (`ka`, `en-a`, `km-vowel-aa`). Progress is
  keyed by it, so adding or reordering units never breaks a child's record.
- The Studio lists units, and opens one unit at a time, so it stays fast with
  thousands of stops.
- Find questions choose look-alikes from the course's own symbols, not a
  Khmer-only list, so English gets b/d/p/q the way Khmer gets ច/ជ.

## What happens to the Khmer Path

- The 8 groups become **units 1–8** of the Khmer course. Stop ids stay the
  same, so no child loses progress.
- `letters.ts` becomes seed data only; the Studio is the source.
- Then the course grows in MoEYS Grade 1 order, one unit at a time:
  vowels → feet (subscripts) → independent vowels and signs → words →
  sentences → short stories (linked to Library books).

## English, the second course

Same model, different content: letters A–Z (name and sound, "a as in
apple"), phonics (sh, ch, th), short words (cat, sit), common words,
sentences. The English trace sets already exist (A–Z, a–z, 0–9).

## Phases (one at a time, owner checks each in the app)

1. **Server:** courses and units on the server. Stops belong to a unit, and
   each stop has its list of steps. The Khmer 8 groups move in as units 1–8.
   Children's `/khmer-path/stops` keeps working until phase 2 ships.
2. **App:** the path reads its units from the server instead of `letters.ts`.
   Unit content is downloaded per unit and kept offline. It looks the same to
   the child as today.
3. **Studio:** pick a course; add, rename and reorder units; add stops and
   choose their steps. Publishing works the same, per stop and per unit.
4. **Khmer unit 9, vowels:** I draft the content, the owner checks it in the
   Studio, then asks me to seed it to the VPS.
5. **English course:** units for letters and phonics; I draft, the owner
   checks.

### Status, 2026-12-02: learn fast, practice to mastery (steps 0–3, local, not deployed)

Plan: docs/superpowers/plans/2026-12-02-learn-fast-practice.md. Every course's
stop is now practised to 100 (src/khmerPath/practice/): +15 / −8, Challenge Zone
from 80 (+10 / −10), a why card after each mistake, the question back two later,
the meter kept per stop on the device. Practice replaces the Find and Read rounds
(FindRound/ReadRound deleted); questions come from what a stop already has.
Mastered shows the skills' stars and XP (`scoreRound`) and the unit's prize
picture. The Studio's Publish step lists a stop's practice kinds and what would
add more. Checked in Chrome at 390px: English ck and Khmer ក via Play this course.
Next (step 4): content — look-alikes and sentence questions per stop; step 5:
review in Today + mastery in the parent report.

### Status, 2026-12-02: phase 3 built, the child's path for any language (local, not deployed)

Design: docs/superpowers/specs/2026-12-02-language-path-phase3-design.md; plan:
docs/superpowers/plans/2026-12-02-language-path-phase3.md (commits e5ae639..30b9df5).

- One path screen plays any course: its language (voice, `lang`, direction),
  the learner's help language (the app's language if the course has it; none
  for a reader of the course's own language; else the course's first), its
  kinds of letter (Find's wrong answers), its tracing set. Khmer plays as before.
- Progress per course (Khmer keeps its keys; others `course:stop`); practice
  logs as `koda-path-<course>` under Write.
- Checks bring back letters the learner missed before (up to 3, newest first).
  Help-meaning voices are saved offline with the unit.
- Learn: "Learn Khmer" while Khmer is the only live course; with two or more,
  "Learn", Play continues the last course, a button per other course.
- Studio: Preview and "Play this course" use the real path, recording nothing;
  a warning before publishing a stop whose voices are missing when phones
  cannot speak the language; "Suggest words / sentences" (billed AI, only
  taught letters, every suggestion unchecked).
- Seeded, not live: "Letters and sounds", English for Khmer-speaking children
  (s a t p, i n sh), Khmer help written by Claude: a Khmer reader checks it.

### Status, 2026-12-02: language courses phase 2 built (local, not deployed)

Design: docs/superpowers/specs/2026-12-02-language-courses-design.md; plan:
docs/superpowers/plans/2026-12-02-language-courses-phase2.md.

- One item shape for every course: `text` plus help per learner language
  (`help.en.meaning`, `sayAs`, `hint`, `audio`). No English base. A stop has a
  `title` per language, a `symbol` and a letter `kind`. A course has `help`
  languages (none, one or several) instead of one helper language.
- Stored stops move to the new shape when the API starts (once; untouched rows
  stay untouched). The 33 consonants carry their symbol, kind and title as
  content. Older apps still get `km`/`en`/`say` beside the new fields.
- The path reads either shape (offline caches on phones keep working).
- Language Studio: a stop opens as steps (Content → Help → Pictures → Voice →
  Preview → Publish); unit list has search and filters; AI voices for a whole
  unit or a stop, AI pictures per word or all missing; anything AI made needs
  its OK again.
- Next: phase 3, the child path for any course (help language chosen by the
  course, Preview from the real round), then the VPS deploy when asked
  (back up path data first).

## Decisions (owner, 2026-12-01)

1. **One card.** It reads "Learn Khmer" while Khmer is the only course, and
   "Learn" with a course choice once there are more.
2. **MoEYS order, combined with Cambridge.** The Khmer course follows the MoEYS
   Grade 1 book order. Every unit carries **curriculum tags**: which MoEYS
   lesson and which Cambridge objective it covers. Tags are one shared shape
   (`framework`, `stage`, `code`, `label`), so the later Cambridge plan for
   math and science reuses it, and parents and schools see both.
3. **Editors edit, the owner publishes**, as now: units, stops and items alike.

## Not in this plan

- Cambridge curriculum tags for math and science. That is the next separate
  plan, after this one.
- AI pictures in the Studio. The owner makes pictures elsewhere and uploads
  them.
