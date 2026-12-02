# Language courses, phase 3: the child's path for any language

Owner, 2026-12-02: "make sure that this feature is natural for other languages
as well. It would be the best learning platform to help people study it fast."
Builds on docs/superpowers/specs/2026-12-02-language-courses-design.md (phase 2
built: any-language items, 6-step Studio, AI voices and pictures).

Why (owner, 2026-12-02): "Khmer learning resource is limited." There are few
places and materials to learn Khmer, so Koda's Khmer course is the main
product, not a sample, and the work must make good Khmer content quick to
make. Most phones have no Khmer voice and AI is weaker at Khmer, so Khmer
never relies on the device voice and a Khmer reader checks everything AI makes.

## Intent

A child (or any learner) opens Learn, picks a course, and plays it the same way
whatever the language: meet a letter or sound → find it → write it → read words
→ check. Nothing on the child's side may assume Khmer. A new language is added
in the Studio, never in code. Khmer children see no change.

## What "natural for any language" means (the scripts we must handle)

| Kind of writing | Examples | What the path must do |
|---|---|---|
| Alphabet | English, French, Spanish | letters and letter groups ("sh"), capital + small pairs |
| Letters with marks on a carrier | Khmer, Thai, Lao, Hindi | a mark shown on a dotted circle ◌ |
| Syllable blocks | Korean, Japanese kana | a block or kana is a symbol; tiles are its parts |
| Characters | Chinese, Japanese kanji | a character is a symbol; "sounds like" carries pinyin |
| Right-to-left | Arabic | the page turns right-to-left for that text |
| Tones | Chinese, Thai, Vietnamese | the voice matters most: hear buttons everywhere |

All of these are settings or content, not code per language.

## Approaches

- **A. Make the existing path course-driven (chosen).** The Khmer path's
  screens become one path that reads the course: language, direction, kinds of
  letter, help languages. Khmer keeps working through the same screens.
  One path to improve, and every language gets each improvement.
- B. A new path beside the Khmer one. Two screens to keep in step; rejected.
- C. A small module per script. Needs code for every language; against
  "scale without code"; rejected.

## Design (my calls, for the owner to correct)

1. **One path, any course.** The path takes a course id. Its language sets
   reading aloud, the `lang` attribute (so the right font is used), and the
   text direction (`dir="rtl"` for right-to-left languages). A mark
   (a symbol that starts with a combining character, by Unicode, not by a
   Khmer list) is drawn on ◌ in every language.
2. **Kinds of letter come from the course.** Find's wrong answers come from
   the same kind (course `classes` and each stop's `kind`); a course with no
   kinds mixes freely. Khmer's two series and its vowels keep working.
3. **Help in the learner's language.** The learner reads help in one of the
   course's help languages: the app's language if the course has it, else the
   course's first. "Sounds like", hint and meaning show in it, and the
   meaning's voice plays (saved for offline with the unit). A course with no
   help shows the symbol, the word, the picture and the voice only.
4. **Write step for any language.** Tracing sets are matched by the course's
   language. A stop with nothing to trace skips Write, as today.
5. **Progress per course.** Progress is kept under the course
   (`course/stop`). Khmer keeps its current keys, so no child loses progress.
   Practice is logged under one skill per course (Khmer keeps
   `koda-khmer-path`); parents' journal and review read any course.
6. **Learn card.** While Khmer is the only live course the card stays
   "Learn Khmer". With two or more live courses it reads "Learn" and opens a
   course choice (owner decision 2026-12-01).
7. **Study fast.**
   - One big Play button that always continues where the learner stopped.
   - Each unit check brings back the letters this learner got wrong before
     (short, spaced review), not only the unit's own letters.
   - A hear button on every symbol, word and sentence; voices first, the
     device voice only as a fallback.
8. **Preview in the Studio** uses the real child screens in a mode that
   records nothing (replaces phase 2's read-only card).
9. **A test course to prove it.** A small English course ("Letters and
   sounds": a few letters and a digraph, words with pictures, one check) is
   seeded, **not live**, so the owner can play a second language in the app.
   Its content is Koda's own.

10. **Never silent in Khmer.** Every symbol, word and sentence a stop shows has
    its own clip, saved offline with the unit (help-meaning voices too). The
    Studio's Publish step warns when a stop in a course whose language the
    device cannot speak is missing a voice.
11. **AI drafts, a reader checks (proposed; owner to confirm).** In a stop's
    Content step, "Suggest words" and "Suggest sentences" ask AI for a few
    short words or sentences that use only the letters taught so far, with
    help in each help language. They arrive with OK off; nothing goes live
    until a reader turns OK on. Billed AI, run only when the owner presses it.

## Non-goals

- No new kinds of step (meet, find, write, read, spell, sentence stay).
- No full English or French curriculum (only the small test course).
- No AI tutor on the path; help stays the content the Studio wrote.
- No deploy to the VPS until the owner asks.

## Anti-goals (a failure even if it works)

- Any Khmer child losing progress or seeing a different path.
- Adding a language needing a code change.
- A course in one language showing another language's font, direction or
  voice.

## Left to the builder

File layout (the module stays `src/khmerPath/` for now; renaming is later),
how progress keys are migrated, the exact review pick for checks (newest
mistakes first, a few per check).
