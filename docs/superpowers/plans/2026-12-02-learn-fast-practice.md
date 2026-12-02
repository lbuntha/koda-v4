# Learn fast: practice to mastery — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every language path stop is learned by practising to a mastery score of 100, with mixed questions, a "why" card after mistakes, a Challenge Zone and a Mastered screen with the unit's prize; the Studio shows what each stop's practice can use.

**Architecture:** A pure engine (`practice/mastery.ts`: score rules, question queue, saved scores) and a pure question builder (`practice/questions.ts`: questions, why cards, Studio report) built from what a stop already has (`PathLetter`s + `StopContent`). One screen (`practice/PracticeRound.tsx`) and a Mastered screen (`practice/Mastered.tsx`) replace the Find and Read rounds inside `KhmerPathPage`; progress keeps its keys (`find`, `read` are marked on mastery).

**Tech Stack:** React + TypeScript, vitest + Testing Library, Koda UI primitives (`components/ui`, `themeSystem`), i18n `src/lib/i18n` (en + km).

**Spec:** docs/superpowers/specs/2026-12-02-learn-fast-practice-design.md (approved mock: public/previews/learn-fast-mock.html)

## Global Constraints

- Score: right +15, wrong −8; at or above 80 (Challenge Zone) right +10, wrong −10; clamp 0–100; mastered at 100.
- A missed question comes back two questions later.
- "Hear" questions only when `settings.canHear(letter)` / the word has `audio` or the device can speak the language. A Khmer child is never asked to listen to silence.
- Progress keys unchanged: mastery marks `find` and (when the stop has reading) `read`. A stop already done stays done.
- `pc.logs === false` (Studio preview): no saved score, no `Missed`, no learning log, no XP.
- XP follows the skills' rule (owner, 2026-12-02: "xp should follow skill"): stars and XP only from `scoreRound({ correctFirstTry, total })` over the whole practice (first-try right ÷ questions answered), recorded through `KhmerPathRecorder.complete` (the same `completeLesson` tracker as skills), shown with `UIXpReward`. The meter's +15/−8 are mastery points, never XP. No flat XP amounts anywhere.
- No yellow, no emoji (icons from lucide / Koda art). Use `themeSystem` + `UI*` primitives. Strings in en + km catalogs.
- Phone first: everything fits a 390px wide screen.

## Review Focus

1. A letter stop with no words, no picture and no voice (a Khmer letter on a phone with no Khmer voice) → still reaches 100 with "same" questions.
2. A check stop whose sentences have no questions → scored on its letters and words; the sentences are shown to read, unscored.
3. Re-opening a mastered stop → practice starts at 0 again, the stop stays done; leaving mid-way and coming back → the meter resumes at the saved score.
4. Studio preview → nothing saved, nothing logged, no XP.
5. A Challenge build with extra tiles / a gap with look-alike choices → the answer appears exactly once and the extra tiles are never part of it.

---

### Task 1: Mastery engine

**Files:**
- Create: `src/khmerPath/practice/mastery.ts`
- Test: `src/khmerPath/practice/mastery.test.ts`

**Interfaces:**
- Produces:
  - `MASTERED = 100`, `CHALLENGE_AT = 80`
  - `scoreAfter(score: number, right: boolean): number` (challenge decided by `score >= CHALLENGE_AT`)
  - `interface QueueState<Q extends { key: string; challenge: boolean; scored: boolean }> { normal: Q[]; challenge: Q[]; pool: { normal: Q[]; challenge: Q[] }; served: number; last: string | null }`
  - `startQueue<Q>(normal: Q[], challenge: Q[], seed: number): QueueState<Q>`
  - `nextQuestion<Q>(s: QueueState<Q>, score: number): { q: Q; s: QueueState<Q> }` — challenge list when `score >= CHALLENGE_AT` and challenge pool non-empty, else normal; an empty list refills from its pool, seeded shuffle, never the same `key` twice in a row; an unscored question (`scored: false`) is served once per round and not refilled.
  - `missedAgain<Q>(s: QueueState<Q>, q: Q): QueueState<Q>` — inserts `q` at index 2 of the list it came from.
  - `PracticeScores.get(course: string, stopId: string): number`, `.set(course, stopId, score)`, `.reset()` (tests) — localStorage `koda_path_practice_v1:<learner>` keyed by `progressId(course, stopId)`, same learner keying as `missed.ts`.

- [ ] **Step 1: Write the failing tests** (`mastery.test.ts`)

```ts
it("adds 15, takes 8, and in the Challenge Zone 10 either way, kept within 0–100", () => {
  expect(scoreAfter(0, true)).toBe(15);
  expect(scoreAfter(5, false)).toBe(0);
  expect(scoreAfter(79, true)).toBe(94);
  expect(scoreAfter(80, true)).toBe(90);
  expect(scoreAfter(85, false)).toBe(75);
  expect(scoreAfter(95, true)).toBe(100);
});
it("serves challenge questions from 80, normal ones below", ...);        // keys from each list
it("brings a missed question back two questions later", ...);            // [a,b,c,d]: miss a → b, c, a
it("refills an empty list without repeating the last question", ...);
it("shows an unscored question once per round", ...);
it("keeps a stop's score per course on this device", ...);               // set("en","ens",40); get → 40; get("km","ens") → 0
```

- [ ] **Step 2:** `npx vitest run src/khmerPath/practice/mastery.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement `mastery.ts` (seeded shuffle as in `find.ts`).
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `Practice: the mastery engine (score, queue, saved scores)`.

### Task 2: Questions from a stop, why cards, Studio report

**Files:**
- Create: `src/khmerPath/practice/questions.ts`
- Test: `src/khmerPath/practice/questions.test.ts`
- Modify: `src/khmerPath/find.ts` (export `LOOKALIKES` as `lookalikesOf(letter: string): string[]` and the seeded `shuffle`)

**Interfaces:**
- Consumes: `PathLetter`, `distractors`, `RoundSettings` (find.ts); `StopContent`, `PathWord`, `PathSentence` (content.ts); `pictureChoices`, `mixedTiles` (read.ts).
- Produces:
  - `type PracticeKind = "hearLetter" | "same" | "picture" | "readPick" | "gap" | "build" | "answer" | "read"`
  - `interface Why { parts: string[]; hi: number; say: string; letter: PathLetter | null; word: PathWord | null }`
  - `type PracticeQuestion = { key: string; kind: PracticeKind; challenge: boolean; scored: boolean; why: Why } & (`
    `{ kind: "hearLetter" | "same" | "picture"; answer: PathLetter; choices: PathLetter[] }`
    `| { kind: "readPick"; word: PathWord; choices: string[] }` (picture names)
    `| { kind: "gap"; word: PathWord; at: number; choices: string[] }`
    `| { kind: "build"; word: PathWord; tiles: string[] }` (shuffled; challenge adds 2 wrong tiles)
    `| { kind: "answer" | "read"; sentence: PathSentence })`
  - `practiceFor(input: { targets: PathLetter[]; content: StopContent | null; all: PathLetter[]; met: ReadonlySet<string>; settings: RoundSettings; canHearText(text: string, clip?: string | null): boolean; review?: PathLetter[] }): { normal: PracticeQuestion[]; challenge: PracticeQuestion[] }`
  - `practiceReport(input same as practiceFor minus review): { kinds: PracticeKind[]; tips: ("picture" | "recording" | "question" | "words")[] }`

Rules: per target letter — `hearLetter` (if `canHear`), `same`, `picture` (if `showsWord` and `word.picture`); per content word — `readPick` (picture), `gap` (≥2 tiles; the missing tile is the one containing the target's symbol, else the last; 3 choices: the tile + 2 others from the stop's tiles/look-alikes), `build` (≥2 tiles); per sentence — `answer` if `choices.length >= 2 && answer`, else unscored `read`. Challenge: `same` with 3 wrong letters, `gap` with look-alike choices, `build` + 2 wrong tiles (look-alikes of its tiles, else tiles of other words), every `answer`. `why.parts` = the word's tiles (or `[letter]`), `hi` = index of the target piece.

- [ ] **Step 1: Failing tests**, with fixtures from `PATH_LETTERS` (ក …) and an English `ck` stop:

```ts
it("makes every kind a stop's content allows, and hears only what the device can say", ...);
it("a Khmer letter with no words, picture or voice still has scored questions (same)", ...);   // Review Focus 1
it("a sentence with no question is shown to read, unscored", ...);                             // Review Focus 2
it("fills the gap at the stop's own piece: du_ → ck among 3 choices, once", ...);               // Review Focus 5
it("a challenge build has two extra tiles that are never part of the word", ...);                // Review Focus 5
it("the why card lights the piece that matters: s·o·ck, hi 2", ...);
it("the Studio report names what would add questions", ...);   // no picture, no voice → tips ["picture","recording"]
```

- [ ] **Step 2:** `npx vitest run src/khmerPath/practice/questions.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS, and `npx vitest run src/khmerPath` still green (find.ts exports).
- [ ] **Step 5:** Commit `Practice: questions, why cards and the Studio report from a stop's content`.

### Task 3: The practice screen

**Files:**
- Create: `src/khmerPath/practice/PracticeRound.tsx`, `src/khmerPath/practice/WhyCard.tsx`
- Modify: `src/lib/i18n/locales/en.json`, `km.json` (new `practice.*` keys)
- Test: `src/khmerPath/practice/practice.test.tsx`

**Interfaces:**
- Consumes: Task 1 engine, Task 2 questions, `usePathCourse()`, `sayLetter`/`sayText`/`sayIn`, `KhmerPathRecorder`, `Missed`, `scoreRound`, `SoundNames.spoken`.
- Produces: `PracticeRound: React.FC<{ stopId: string; title: string; questions: { normal: PracticeQuestion[]; challenge: PracticeQuestion[] }; log: { kind: RoundKind; stopId: string }; onBack(): void; onMastered(result: { stars: 1 | 2 | 3; xp: number; mistakes: number }): void }>`

UI as the mock: top bar (back, symbol, meter `role="progressbar"` with `aria-valuenow`, score number), "Challenge zone" label from 80, floating +n/−n, one question card, choices grid (pictures via `WordPicture`/`SvgAsset`, letters large in the course `lang`/`dir`), build slots + tiles, gap slots. A wrong answer → `WhyCard` (bottom sheet: parts with the lit piece, hear button, the line: `pc.help` ? (letter → `letter.hint`; word → `helpOf(word, pc.help).meaning`) : `SoundNames.spoken(pc.id, parts[hi])`; "Got it"). Score starts at `PracticeScores.get` (0 if it was 100), saved after each answer when `pc.logs`. On mastery: `scoreRound({ correctFirstTry, total: answered })` (unscored "read" questions not counted) → `recorder.complete(stars, xp)` → `onMastered({ stars, xp, … })`; no other XP. Logs answers through the recorder (`taskKind: "path_" + kind`); `Missed.mark/clear` on letter questions, only when `pc.logs`.

- [ ] **Step 1: Failing tests** (render with a `PathCourseProvider`, voice mocked):

```ts
it("fills the meter 15 a right answer and takes 8 for a wrong one", ...);        // aria-valuenow 0 → 15 → 7
it("shows the why card after a mistake, with the learner's help line", ...);    // English ck for a Khmer reader: Khmer hint
it("a Khmer reader of the Khmer course sees the piece's sound name, not English", ...);
it("says Challenge zone from 80 and finishes at 100", ...);
it("gives the skills' stars and XP: scoreRound over first-try answers, not the meter's points", ...);   // 6 right first try of 8 answered → scoreRound({6, 8})
it("comes back to the meter where the child left it", ...);                      // Review Focus 3
it("in the Studio preview saves nothing and logs nothing", ...);                 // Review Focus 4
```

- [ ] **Step 2:** `npx vitest run src/khmerPath/practice/practice.test.tsx` → FAIL.
- [ ] **Step 3:** Implement; strings in both catalogs.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `Practice: the practice screen with the mastery meter and why card`.

### Task 4: Into the path, and the Mastered screen

**Files:**
- Create: `src/khmerPath/practice/Mastered.tsx`
- Modify: `src/khmerPath/KhmerPathPage.tsx` (the `find`, `read`, `check`, `checkRead` steps render `PracticeRound`; `LetterDone` becomes `Mastered`), `src/khmerPath/khmerPath.test.tsx` (rounds now practice), i18n catalogs
- Test: `src/khmerPath/khmerPath.test.tsx`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: `Mastered: React.FC<{ title: string; stars: 1 | 2 | 3; xp: number; mistakes: number; prize: { picture: string | null; pieces: number; open: number }; next: Stop | null; onNext(): void; onBack(): void }>`; prize per unit: picture = the unit's first stop's meet word picture (else lucide star), pieces = the unit's stop count, open = stops of the unit done. The reward is the skills' `UIXpReward` (stars + XP), the prize below it.

On mastery: `store.mark(id, "find")`; also `"read"` when `canShow(stop, "read")`; award XP; then `advance(stop, "read")` (Write next when there is tracing, else Mastered; a check goes on to the next stop after its Mastered). Opening a stop whose `find` is done but `read` is not → practice (as today's "read only" re-entry).

- [ ] **Step 1: Failing tests** in `khmerPath.test.tsx`:

```ts
it("a letter goes meet → practice to 100 → mastered, and marks find and read", ...);
it("a mastered stop opened again practises from 0 and stays done", ...);    // Review Focus 3
it("a check practises the unit's letters, words and sentences", ...);
it("Mastered uncovers one piece of the unit's prize per mastered stop", ...);
```
  Update the existing Find/Read tests to answer practice questions until mastered (helper `practiseToMastery()`).

- [ ] **Step 2:** `npx vitest run src/khmerPath/khmerPath.test.tsx` → new tests FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npx vitest run src/khmerPath src/lib/i18n` → PASS.
- [ ] **Step 5:** Commit `Language path: practice to mastery replaces Find and Read; Mastered with the unit's prize`.

### Task 5: The Studio's practice check

**Files:**
- Modify: `src/khmerPath/studio/StopSteps.tsx` (Publish step: a "Practice" card), i18n catalogs
- Test: `src/khmerPath/studio/studio.test.tsx`

**Interfaces:**
- Consumes: `practiceReport` (Task 2), the draft as `StopContent` (via `draftContent` in `draftCourse.tsx`).

The card lists the kinds this stop's practice uses (named for people: "Hear the letter", "Build the word" …) and one line per tip ("Add a picture to a word", "Record the letter or its sound name", "Give a sentence a question", "Add words").

- [ ] **Step 1: Failing test:** `it("shows which practice questions a stop can make and what would add more", ...)` — a Khmer stop with a word without a picture and no voice → "Build the word" listed, tips "Add a picture to a word" and "Record the letter or its sound name".
- [ ] **Step 2:** `npx vitest run src/khmerPath/studio/studio.test.tsx` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `Language Studio: each stop's practice check`.

### Task 6: Phase gate

- [ ] `npm run lint` → 0 errors; `npx vitest run` (full) → all pass (report any failure by name).
- [ ] In Chrome (localhost:3001, desktop and a 390px frame): Khmer ក from the Learn card (meet → practice → a wrong answer's why card in Khmer → Challenge Zone → Mastered with prize); Studio → Letters and sounds → Play this course → `ck` the same; Studio Publish step shows the practice card; no console errors; Studio preview leaves no saved score (`koda_path_practice_v1:*` unchanged).
- [ ] Update the status in `docs/LANGUAGE_PATH_PLAN.md` and memory; commit `Learn fast: status in the plan`.
