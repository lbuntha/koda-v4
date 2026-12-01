# Khmer Path — Khmer reading and writing for children who think in English

Status: **decisions made 2026-12-01; Phase 0 next.**

## Who it is for

Phnom Penh children, about 6–10, at English-medium or international schools.
They speak some Khmer at home but cannot read or write it, and their parents
have no time to teach them. This is the parent worry no school fixes, and the
first thing Koda can offer that a private school does not.

The promise to a parent, in one line: **"10 minutes a day, and your child reads
and writes Khmer. You see which letters they know."**

## What already exists (reuse, do not rebuild)

| Piece | Where | State |
|---|---|---|
| Letter tracing, 6 writing steps, "can write" with 3- and 10-day re-checks | `src/trace/` | Built. Only one Khmer set locally (ក ខ ច ឆ) |
| Khmer spelling tiles (consonant · foot · vowel) and the spelling coach | `src/library/data/khmer.ts`, `khmerCoach.ts`, `tiles.ts` | Built |
| Books with read-aloud, page turns, Khmer font | `src/library/` | Built. 3 Khmer books published locally |
| 3,200-line bank of original Khmer Grade 1 stories | `docs/library-preview/khmer-grade1-stories.json` | Written, mostly not made into books |
| Teaching order of the MoEYS Grade 1 book, letter by letter | `docs/khmer-g1-lessons-map.md` | Done (the 131 drafts made from it were deleted 2026-11-21; backups kept) |
| A spoken clip per letter or spelling unit | `library_unit_voices`, Voice Studio | Built. 3 clips locally |
| Skill round chrome, XP, Today plan, parent emails | `src/skills/kit`, Home, notifications | Built |

So what is missing is not tools but **a path**: one ordered route through these
pieces, a way to learn letter *sounds* (nothing teaches "this shape says /k/"
yet), and the content itself.

## The child's side

One card on Home and in Learn → Read: **"Khmer — letter 7 of 33"**, with one big
Play button (no choosing, as the Today plan does). Each letter is one short
"stop" of about 5–8 minutes, always in the same order, so a child who cannot
read the instructions still knows what comes next:

1. **Meet it** — the letter appears large, Koda says its name in Khmer, and an
   English hint says what it sounds like ("ក sounds like the *k* in *kite*").
   One Khmer word with a picture that starts with it (ក → កូនមាន់, chick).
2. **Hear and find** (new) — Koda says a sound; the child taps the right letter
   among 3–4. Then a picture is shown; the child taps the letter it starts with.
3. **Write it** — the existing Trace ladder for that letter (watch → big →
   guided → faded → copy).
4. **Spell it** — 2–3 short words from the letters learned so far, with the
   existing tiles.
5. **Read it** — a 4–6 page book that uses only letters already learned
   (decodable), read aloud on tap.

After every 3–4 letters, a **check stop** mixes them up (as the MoEYS book's
review pages do). The Today plan gets a "Khmer" step when the path is on.

The child's language: the app's own words (buttons, "Tap the letter…") follow
the app language, so English for these children. Letter names, words and books
are always Khmer, with Khmer audio. The English sound hints can be switched off
for children who speak Khmer well.

## The parent's side

- **A letter board** on the child's report: all 33 consonants (then vowels), each
  marked *can read*, *can write*, or *not yet*. Readable in 5 seconds.
- One line in the daily and weekly updates: "Dara learned ខ and ច this week.
  Can read 6 letters, can write 4."
- A **start check** (3 minutes, the first time): shows letters in order until the
  child misses three, then starts the path there, so a child who knows some
  Khmer does not start at ក and get bored.

## Scope of the first release

Grade 1 only, the MoEYS order from `khmer-g1-lessons-map.md`:
**33 consonants**, then the **shifters ៉ ៊** and **finals**. About 60 stops plus check stops. Grades 2–3 (more feet,
independent vowels, longer books) come after parents have used it.

## Phases (build one, owner checks it in the app, then the next)

**Phase 0 — The path and its data** · small
- `src/khmerPath/` (its own module, like `src/library/`): the stop list as data,
  each stop pointing at existing items by id (trace item, spelling words, book).
- The Home / Learn card and the path screen (letters as a winding row, done ones
  ticked). Progress synced like the other docs (`khmerPath` sync kind).
- The trace step uses the owner's 33-letter set, so every stop can already
  be traced; the other steps are filled for the first series' first letters
  (ក ខ ច ឆ) so a whole stop can be checked end to end.

**Phase 1 — "Hear and find" game** · medium
- One new activity using the skill round chrome: sound → letter, picture →
  first letter, and in later stops letter → word. Works offline; clips are
  cached. Its own tests, like every skill.

**Phase 2 — Start check and the parent letter board** · medium
- The 3-minute placement check; the letter board on the report; the line in the
  daily/weekly email (and in Telegram when that exists).

**Phase 3 — Content for all 33 consonants** · large, mostly content
- Trace items for each consonant: Koda's on-device auto-strokes propose the
  order, **the owner confirms each one in Trace Studio** (stroke order is not
  something to guess).
- Meet-it words and pictures (SVG art, no emoji, no yellow), English sound
  hints, spelling words, and one decodable book per 2–3 letters made from
  `khmer-grade1-stories.json`.
- A native speaker checks every word, split and hint before publishing.
- Voice clips: listed per letter; **the owner makes them** in Voice Studio.

**Phase 4 — Shifters and finals** · large, content
- The same stops for ៉ ៊ and the final consonants, in book order. Independent
  vowels and feet follow in a later plan.

Phases 0–2 are code and can be checked with the 4 letters that exist. Phase 3
is where most of the time goes, and it can start in parallel (tracing letters in
Trace Studio needs no new code).

## Decisions (owner, 2026-12-01)

1. **Order: the MoEYS Grade 1 book's teaching order** (`khmer-g1-lessons-map.md`):
   - ក ខ ច ឆ · ដ ឋ ណ · ត ថ ប ផ · ស ហ ឡ អ (first series)
   - គ ឃ ង ជ ឈ ញ · ឌ ឍ ទ ធ · ន ព ភ ម · យ រ ល វ (second series)
   - then the shifters ៉ ៊, finals, independent vowels, feet and stacked
     syllables, as the book does.

   The owner's trace set `km-a3-consonants-preview` (33 consonants, published
   2026-12-01) is in alphabet order; it stays that way, and the path visits its
   items in book order.
2. **Content starts fresh.** The deleted km-g1 drafts are not restored; words,
   sentences and books are new, written in the book's order only.
3. **English sound hints are on** for children whose app language is English.
4. **The admin or publisher checks the Khmer** before a stop goes live, so each
   stop has a draft/published state and a checker sees it before children do.

Scope of the first release changes to match the book: 33 consonants, then the
shifters ៉ ៊ and finals (Phase 4). Dependent vowels appear inside words from the
start, as in the book, rather than as their own stops.

## Not in this plan

Course Studio (the bigger tool in `LEARN_KHMER_MVP_PLAN.md`) is not needed for
this: the path is plain data pointing at items made in the studios that exist.
It can still be built later for other courses. Grades 2–6 Khmer, Cambridge
mapping and Telegram are separate plans.
