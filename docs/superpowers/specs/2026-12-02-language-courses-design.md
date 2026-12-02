# Language courses: one clean model for any language

Status: design, waiting for the owner's approval (2026-12-02).
Builds on docs/LANGUAGE_PATH_PLAN.md (course → unit → stop → steps, built) and
Language Studio phase 1 (course settings, commit 1955441).

## Why

Koda's language learning started as the Khmer Path: Khmer letters for
English-speaking children. It grew into the MoEYS Grade 1 Khmer course for
Cambodian children, but its content is still shaped by the start: every word
has an `en` meaning, a "sounds like" for English readers and a "hint for
English speakers", and the 33 consonants live in the app's code.

The owner wants to **start from Khmer and scale to other languages**: a new
language should be a new course made in the Language Studio, not new code.
English is no longer the base language. The learner's own language is.

## Who it serves

1. **First:** Cambodian children, grades 1–3, learning to read and write Khmer
   in the MoEYS Grade 1 book's order. Voice matters most: many cannot read
   hints yet, and many phones have no Khmer voice.
2. **Later, the same model:** children learning a language they do not speak
   (e.g. English for Cambodian children, Khmer for diaspora children). They
   also need meanings, pictures and pronunciation help in their own language.

## Goals

- One content model for any language written with letters (alphabets, and
  scripts like Khmer, Thai, Lao that build syllables from letters and marks).
- No base language: help (meaning, hint, sounds-like) is stored per learner
  language, and each course chooses which help languages it offers.
- One Khmer course serves both a Cambodian child (letter, picture, voice) and
  an English-speaking child (also "frog" and the English hint).
- Every letter, including the 33 consonants, is ordinary course content
  edited in the Studio. `letters.ts` becomes seed data only.
- The child's path plays any live course. Children's progress is never lost.

## Non-goals

- Languages written mainly with characters (Chinese, Japanese kanji): they need
  a different kind of course; later, if ever.
- Automatic translation of meanings. Editors write them (Gemini voices stay
  opt-in per press, as now).
- Cambridge tags (owner: later). Group play, leaderboards for courses.

## Anti-goals (a failure even if it works)

- A child loses ticks or XP because ids or stored fields changed.
- A Cambodian child is shown English hints they cannot read.
- Adding a language needs a code change.
- The Khmer course plays differently or worse for children during the move.

## Approaches considered

| | How | Trade-off |
|---|---|---|
| **A. Help per language (chosen)** | Each word/sentence/letter has `help: { en: {...}, km: {...} }`. The course lists its help languages. The child sees help in their app language, if offered. | One copy of content; a slightly richer item shape. |
| B. One help language per course | Each course has a single helper language. | Simpler fields, but a second, copied Khmer course for English speakers; every fix twice. |
| C. Separate content per audience | Courses per (language, audience). | Most duplication; drifts apart. |

Chosen by Claude on the owner's hand-off ("so what you do?"), after the owner
agreed English should not be the base.

## The model

### Course (built in phase 1, one change)

```
id, language, title{lang}, tiles (khmer | letters | typed),
letter kinds [{id, name{lang}}], published, order,
help: [lang, …]          // replaces the single `helper`; may be empty
```

A Khmer course for Cambodian children may offer no help languages at all, or
`["en"]` so English-speaking children get help too.

### Unit (unchanged)

`title{lang}`, `order`, `stops[]`, `tags[]` (MoEYS now, Cambridge later), live or not.

### Stop

```
id                      // never changes: children's progress is kept under it
title{lang}             // editable; seeded from today's names ("Book lesson 42")
symbol                  // what is learned: ក, ា, កក, sh — empty for a check
kind                    // letter kind id (Khmer "1"/"2"), optional
steps[]                 // meet, find, write, read, spell, sentence (unchanged)
note                    // editors only
meet:  { name, word: Word | null, help{lang: {hint, sayAs}} }
sounds: [{ text, audio }]
words: Word[]   build: Word[]   sentences: Sentence[]
```

### Items

```
Word     { text, tiles[], picture, audio, help{lang: {meaning, sayAs}}, ok }
Sentence { text, audio, help{lang: {meaning}}, question, choices, answer, pictures, ok }
```

- `text` replaces `km`. `help.en.meaning` replaces `en`. `help.en.sayAs`
  replaces `say`. The letter's `hint` moves to `meet.help.en.hint`.
- `ok` stays per item. Help in a language is part of the item: changing it
  turns OK off, like changing the text.

### What the child sees

- The letter or word, its picture and its voice: always.
- Help (meaning, hint, sounds-like): only in the child's app language, and
  only if the course offers that language. Otherwise none, never a fallback
  to another language.

## Studio

- Course settings: "Help languages" becomes a multi-choice (phase 1 has a
  single "language for meanings and hints"; it becomes the first of the list).
- Stop editor: fields are labelled by language ("Khmer", "Meaning in English").
  One small help block per help language; none when the course has none.
- Every stop has a Title field and a Symbol field; consonants edit like vowels.
- A "Split" button fills a word's tiles by the course's tile rule.
- Recording and Gemini voices: unchanged, in the course's language.

## Voices and pictures: made by AI tools in the Studio (owner, 2026-12-02)

The owner wants the Studio's AI tools to make voices and pictures, each run
only when an editor presses a button (Gemini and ChatGPT are billed per call).

- **Voices of the course language:** per item (built), per stop (built), and a
  new **Make missing voices for this unit** that walks the unit's stops.
- **Voices of the help:** a meaning can be heard in the learner's language
  (`help.{lang}.audio`), made by AI or recorded, so a child who cannot read yet
  hears "ឆ្មា" for "cat". Made per item and with the same missing-voices buttons.
- **Pictures:** the picture button gains **Make with AI** (Gemini or ChatGPT,
  the Library's `generateBookImage`, a square crop), prefilled with the word and
  its meaning; the result is a library photo, reused by any course. A
  **Make missing pictures** button per stop fills words with no picture.
- Everything made by AI arrives unchecked: its item's OK turns off until a
  person looks at it.

## Studio flow like the Library Studio (owner, 2026-12-02)

Approach A (chosen over "lessons as Library books", which does not fit stops,
and "one shared studio frame", which would rework the Library Studio while it
has the owner's uncommitted work): the Language Studio takes the Library
Studio's look and step flow and reuses its separate parts (recorder,
`batchPictures.ts`, `imageGenerationApi.ts`, `UIStepper`, the front page's
search and filters). The Library Studio itself is not changed.

- A stop opens as steps: ① Content (symbol, title, words, sentences, tiles)
  → ② Help (per help language) → ③ Pictures → ④ Voice → ⑤ Preview (as the
  child sees it) → ⑥ Publish (checks, OK marks, publish).
- A unit's stop list gets search and filters: not checked, ready, live,
  missing voices, missing pictures.

## Child path

- One path screen driven by the course (language, font, letter kinds, help).
- The Learn card reads "Learn Khmer" while Khmer is the only live course, and
  "Learn" with a course choice once there are more (decided 2026-12-01).
- Offline download per unit, as now.

## Moving today's data (safe by design)

- On API start, once: each stop's items get `text`/`help.en` from `km`/`en`/`say`;
  old fields are kept until the new app is live everywhere, then removed in a
  later release. Stop and unit ids never change.
- The 33 consonants are written into their stops (symbol, name, kind, hint,
  word) from `letters.ts`, only where the stop has none yet.
- The app reads both shapes during the move, so an older phone with old
  content still works offline.
- The VPS path data is backed up before deploying (as for the Grade 1 course).

## Phases (owner checks each in the app)

1. Done: course settings, New course, language list (1955441).
2. Content model and move: the new item shape, help per language, stop title
   and symbol, consonants into content, both shapes readable. Studio edits the
   new shape. Khmer plays exactly as before.
3. Child path for any course: path screen from course settings; course choice
   in Learn when more than one is live.
4. Deploy to the VPS with a backup, when the owner asks.

## Calls made by Claude (check these)

- The Khmer course offers help in English (`help: ["en"]`), so today's English
  meanings and hints keep working for children whose app is in English; a child
  whose app is in Khmer sees no help.
- Trace items match a stop by its symbol, for any language that has a trace set.
- Find rounds keep wrong answers to the same letter kind, then the same unit.

## Left to the builder

- Exact Studio layout of the help blocks; the "Split" button's placement.
- How long both shapes are read before the old fields are dropped.
- Test coverage per phase (scoped vitest while building, full gates at the end).
