# Language Path Phase 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The child's path plays any course (language, letter kinds, help) from the course's settings; Khmer plays exactly as before; the Studio previews with the real screens and can draft words and sentences with AI.

**Architecture:** The path page stops reading Khmer constants and takes a `CourseView` (settings + units + content lookup) built by whoever opens it: Learn builds it from downloaded live content, the Studio from drafts. Progress and downloaded content are kept per course; Khmer keeps its current storage keys. AI drafting is one new tutor-server route reusing the Library's AI plumbing.

**Tech Stack:** React/Vite/TS (vitest, Testing Library), Express tutor server (`server.ts`), FastAPI/Motor (pytest in the `api` container).

**Spec:** docs/superpowers/specs/2026-12-02-language-path-phase3-design.md

## Global Constraints

- Khmer children: same stops, same progress, same screens. Progress keys and the `koda-khmer-path` skill id stay as they are for course `km`.
- Adding a language is Studio work only: no per-language branches in path code (Khmer's look-alike table and built-in letters stay as Khmer *data*).
- A course in one language never shows another language's `lang`, direction or voice.
- Every fetch keeps a deadline and a stored answer (offline-first).
- App labels go in every i18n catalog (en + km); content is never translated by code.
- No yellow/amber; no emoji; UI* primitives and theme tokens.
- AI (text, voice, pictures) runs only when the owner presses a button; anything AI made arrives with OK off.
- Do not push, deploy, or call Gemini yourself. Never `git checkout` a tracked file; stage only files this plan touches.
- Server tests: `C=$(docker compose ps -q api); docker exec -w /srv $C python -m pytest -q -p no:cacheprovider <files>` (serial, small groups, never beside a full vitest run). App: `npx vitest run src/khmerPath src/lib/i18n`, `npx tsc --noEmit`, `npm run lint`.

## Review Focus

1. **A Khmer child with progress from before the update** opens the path → same done count, same next letter (no key moved). Test in Task 2.
2. **A child whose app is in Khmer opens the Khmer course** → no English hints (as today), because a learner reading the course's own language needs no help. Test in Task 3.
3. **Two courses that both have a stop `check-1`** → content and progress never mix. Tests in Tasks 1 and 2.
4. **A course with no help languages** → the meet screen shows symbol, word, picture and hear button, with no empty hint lines. Test in Task 3.
5. **A phone holding content stored before this update** (`koda_path_content_v1` without courses) opens offline → Khmer still plays. Test in Task 1.

---

### Task 1: Courses on the device

**Files:**
- Create: `src/khmerPath/course.ts`, `src/khmerPath/course.test.ts`
- Modify: `src/khmerPath/readContent.ts`, `src/khmerPath/letters.ts` (glyph), `src/library/voice.ts`

**Interfaces:**
- Produces (course.ts):
  - `interface CourseInfo { id: string; language: string; help: string[]; classes: {id: string; name: Record<string,string>}[]; tiles: string; title: Record<string,string> }`
  - `interface CourseView extends CourseInfo { units: PathUnit[] | null; contentOf(stopId: string): PublishedStop | undefined }`
  - `helpLangFor(course: Pick<CourseInfo,"language"|"help">, uiLang: string): string | null` — `uiLang` if the course has it as help; `null` if `uiLang === course.language`; else `help[0] ?? null`.
  - `textDir(lang: string): "ltr" | "rtl"` — `Intl.Locale(lang).getTextInfo?.()` / `.textInfo`, else `["ar","he","fa","ur"]`.
  - `KHMER_COURSE: CourseInfo` (km, help ["en"], tiles "khmer", classes 1/2) — what the path uses before the index downloads.
- Produces (readContent.ts): `ReadContent.courses(): CourseInfo[]` (live courses, stored), `ReadContent.get(stopId, course = "km")`, `ReadContent.all(course = "km")`, `useCourseView(courseId: string, reached, reachedKey): CourseView`. Stored shape gains `courses: CourseInfo[]` and content keyed by course; the old shape and `koda_khmer_path_read_v1` load as course `km`.
- Produces (voice.ts): `sayAny(text: string, lang: string, clipId?: string): Promise<boolean>` (clip first; `en`/`km` go through `say`; else a device voice whose `lang` starts with `lang`) and `canSpeakAny(lang: string): boolean`.
- Produces (letters.ts): `glyph` puts ◌ before any symbol starting with a combining mark (`/^\p{M}/u`), every script.

- [ ] **Step 1: Failing tests** in `course.test.ts`:
  - `helpLangFor({language:"km",help:["en"]},"en") === "en"`; `(…,"km") === null`; `({language:"en",help:["km","fr"]},"fr") === "fr"`; `(…,"de") === "km"`; `({language:"fr",help:[]},"en") === null`.
  - `textDir("ar") === "rtl"`, `textDir("km") === "ltr"`.
  - `glyph("ा") === "◌ा"` (Hindi), `glyph("ា") === "◌ា"`, `glyph("sh") === "sh"`.
  - Review Focus 3: `ReadContent.replace` stops for `km` and `en` both with id `check-1` → `ReadContent.get("check-1","en")` is the English one, `get("check-1")` the Khmer one.
  - Review Focus 5: an old stored value (`{index:{km:[…]}, units:{"km-u1":{stops:[…],at}}}`, no `courses`) in `koda_path_content_v1` → after module reload `ReadContent.get("ka")` returns it and `ReadContent.units("km")` the units.
- [ ] **Step 2:** Run `npx vitest run src/khmerPath/course.test.ts` — FAIL (module missing).
- [ ] **Step 3:** Implement. `refresh(course)` stores every live course's settings from `/paths/courses` (already returned) and fetches only that course's near units. `ReadContent.replace(stops, units?, course = "km")` keeps its signature.
- [ ] **Step 4:** Run `npx vitest run src/khmerPath` — PASS (existing tests unchanged).
- [ ] **Step 5:** Commit "Language path: courses and their content kept per course on the device".

### Task 2: Progress per course

**Files:**
- Modify: `src/khmerPath/progress.ts`, `src/khmerPath/learning.ts`, `server/app/repos/events.py:238`, `src/lib/learning/review.ts:117`, `src/components/journal/LearningJournal.tsx:43`
- Create: `src/khmerPath/missed.ts`
- Test: `src/khmerPath/units.test.ts` (or a new `progress.test.ts`), `server/tests/test_events*.py` (the file that covers `WRITE_SKILLS`)

**Interfaces:**
- Produces: `progressId(course: string, stopId: string): string` — `stopId` for `km`, `${course}:${stopId}` otherwise. `KhmerPathProgress.forCourse(course): { all(): PathRecord; mark(stopId, step, at?) }` where `all()` returns records keyed by bare stop id (only that course's).
- Produces: `pathSkillId(course): string` — `"koda-khmer-path"` for `km`, `` `koda-path-${course}` `` otherwise; `KhmerPathRecorder(kind, stopId, course = "km")`.
- Produces (missed.ts): `Missed.mark(course, letterId)`, `Missed.clear(course, letterId)`, `Missed.recent(course, n): string[]` (newest first), per learner in localStorage `koda_path_missed_v1:<learner>`; not synced (ruling: review is a nudge, losing it on a new device costs nothing).
- Server: any skill id starting `koda-path-` counts under Write, like `koda-khmer-path`. Journal/review: same treatment by prefix.

- [ ] **Step 1: Failing tests:**
  - Review Focus 1: a record `{ka:{meet,find,trace}}` stored under today's key → `forCourse("km").all().ka` has the three stamps and `doneCount` matches the old call.
  - Review Focus 3: `forCourse("en").mark("check-1","find")` → `forCourse("km").all()["check-1"]` is undefined; `forCourse("en").all()["check-1"].find` is set.
  - `Missed`: mark a, mark b → `recent("en",3)` is `["b","a"]`; clear a → `["b"]`; course `km` unaffected.
  - Server: `test_a_language_course_counts_under_write` — an event with `skillId "koda-path-en"` lands in Write like `koda-khmer-path`.
- [ ] **Step 2:** Run them — FAIL.
- [ ] **Step 3:** Implement; `KhmerPathProgress.all()/mark()` stay as the `km` view so current callers keep working.
- [ ] **Step 4:** Run `npx vitest run src/khmerPath src/components/journal src/lib/learning` and the events test — PASS.
- [ ] **Step 5:** Commit "Language path: progress and practice kept per course".

### Task 3: One path screen for any course

**Files:**
- Modify: `src/khmerPath/KhmerPathPage.tsx`, `FindRound.tsx`, `ReadRound.tsx`, `find.ts`, `path.ts`, `letters.ts` (`PathLetter.kind?: string`)
- Test: `src/khmerPath/khmerPath.test.tsx`

**Interfaces:**
- Consumes: Task 1 `CourseView`, `helpLangFor`, `textDir`, `sayAny`, `canSpeakAny`; Task 2 `forCourse`, `pathSkillId`.
- Produces: `<KhmerPathPage course?: CourseView …>` (default: the live Khmer view, so `App.tsx` keeps working); a `record?: { all(): PathRecord; mark(...) }` prop that defaults to `forCourse(course.id)` (Task 6 passes an in-memory one).
- `stopLetter` reads `kind` from content (`c.kind`), help in the learner's help language (`helpOf(meet, lang)`), and `withPublished`/built-in `PATH_LETTERS` apply only when `course.id === "km"`.
- `distractors`: same kind when both letters have one (`kind ?? String(series)` for built-ins; `""` mixes with all); look-alikes only from the Khmer table (data).
- `traceItemsFor(bundles, letters, language)` matches bundles by `course.language`.
- Every `lang="km"` / `say(…, "km", …)` on the child's side uses `course.language`; the page root gets `dir={textDir(course.language)}` on course text.

- [ ] **Step 1: Failing tests** (render with an English `CourseView` built from `ReadContent.replace(..., "en")`: course `en`, help `["km"]`, stops `en-s` symbol `s` kind `consonant`, `en-a` kind `vowel`, meet words `sun` / `ant` with `help.km.meaning`):
  - the meet screen's big letter has `lang="en"`; its hint area shows the `km` meaning when the UI language is `km`.
  - Review Focus 2: Khmer course, UI `km` → no `“kaw”` name and no hint line (as today); UI `en` → shown.
  - Review Focus 4: course `fr` with `help: []` → meet shows the symbol, the word and the hear button and no element with the hint test id.
  - Find for `en-s` offers no `vowel` letter as a wrong choice when a consonant exists.
  - Tapping "hear" calls `sayAny` with `"en"` (spy on the voice module); the meet word's meaning button plays its `help.km.audio` with `"km"`.
  - Every existing Khmer path test passes unchanged.
- [ ] **Step 2:** `npx vitest run src/khmerPath/khmerPath.test.tsx` — new tests FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npx vitest run src/khmerPath` — PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit "Language path: one path screen for any course".

### Task 4: Study fast — review in checks, never silent offline

**Files:**
- Modify: `src/khmerPath/find.ts` (`findRound`), `KhmerPathPage.tsx` (check stop), `FindRound.tsx` (mark/clear missed), `readContent.ts` (`mediaOf`)
- Test: `src/khmerPath/units.test.ts` / `read.test.ts` / `khmerPath.test.tsx`

**Interfaces:**
- `findRound(targets, all, met, settings, review: readonly PathLetter[] = [])` — a check round adds each review letter once (at most 3, from `Missed.recent(course, 3)`, only letters met before this unit and not already in it).
- `FindRound` marks `Missed.mark` on a wrong first tap and `Missed.clear` when a review letter is found first time.
- `mediaOf` also returns every `help.*.audio` clip of words, meet words and sentences.

- [ ] **Step 1: Failing tests:** `findRound` with `review=[x]` on a check has `x` as an answer exactly once and still every target; with `review=[]` the round equals today's (snapshot of answer ids). `mediaOf` of a stop whose word has `help.en.audio "c-9"` includes `"c-9"`. In the page: a wrong first tap on `kha` in its find round, then opening a later unit's check, shows `kha` as one question.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npx vitest run src/khmerPath` — PASS.
- [ ] **Step 5:** Commit "Language path: checks bring back missed letters; help voices kept offline".

### Task 5: Learn card and course choice

**Files:**
- Modify: `src/khmerPath/KhmerPathEntry.tsx`, `src/components/SkillCatalogPage.tsx:289`, `src/App.tsx` (khmerPathOpen → open course id), i18n catalogs (`languagePath.title` "Learn" / "រៀនភាសា", `languagePath.choose`)
- Create: `src/khmerPath/lastCourse.ts`
- Test: `src/khmerPath/khmerPath.test.tsx` (entry tests)

**Interfaces:**
- `LastCourse.get(): string` (default `"km"`), `LastCourse.set(id)` — per learner.
- `KhmerPathEntry({ onOpen(course: string) })`: one live course (or none downloaded) → today's card, opens `"km"`; two or more → title "Learn", the last course's next symbol and progress, Play opens it, and one button per other live course (its title in the UI language, else its language name) opens that one.
- `App.tsx` keeps `khmerPathOpen` as `string | null` and passes `useCourseView(id, …)` into `KhmerPathPage`.

- [ ] **Step 1: Failing tests:** with only `km` live the card text is "Learn Khmer" and Play calls `onOpen("km")`; with `km` and `en` live and `LastCourse` `en`, the title is "Learn", Play calls `onOpen("en")`, and a button named by the Khmer course's title calls `onOpen("km")`.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement; opening a course sets `LastCourse`.
- [ ] **Step 4:** `npx vitest run src/khmerPath src/components/SkillCatalogPage* src/lib/i18n` — PASS.
- [ ] **Step 5:** Commit "Learn: a course choice once a second course is live".

### Task 6: Studio — real preview, play a course, voice warning

**Files:**
- Modify: `src/khmerPath/studio/StopSteps.tsx` (Preview and Publish steps), `KhmerPathStudio.tsx` (a "Play this course" button), i18n
- Create: `src/khmerPath/studio/draftCourse.ts`
- Test: `src/khmerPath/studio/studio.test.tsx`

**Interfaces:**
- `draftCourseView(course: CourseSettings & {id, title}, units, drafts: Record<string, StopDraft>): CourseView` — drafts as published content (normalised), every stop shown as checked (author).
- `memoryRecord(): { all(); mark() }` — progress in memory only; Preview and Play pass it and a recorder that logs nothing (`KhmerPathPage` prop `practiceOnly`).
- Preview step: `<KhmerPathPage course={draftCourseView(... this stop only ...)} practiceOnly …>` opened on this stop; nothing written to `KhmerPathProgress` or the learning log.
- Publish step: when `!canSpeakAny(course.language)` and `missingVoices(...)` is non-empty, a warning "Children's phones cannot read {language} aloud. Make or record the {n} missing voices before publishing." (i18n key `khmerPathStudio.flow.silentWarn`). Publishing stays allowed.

- [ ] **Step 1: Failing tests:** in the Preview step the real meet screen shows (the hear button by its label) and after playing through `localStorage` has no `koda_khmer_path` key change and `LessonTracker` was not called; Publish shows the warning for a `km` stop with a missing voice when `canSpeakAny` is mocked false, and not when it is true.
- [ ] **Step 2:** Run `npx vitest run src/khmerPath/studio` — FAIL.
- [ ] **Step 3:** Implement; remove phase 2's read-only preview card.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5:** Commit "Language Studio: preview and play with the real path, warn before a silent stop".

### Task 7: AI drafts words and sentences

**Files:**
- Modify: `server.ts` (new route `POST /api/path/suggest`, added to `STUDIO_AI_ROUTES`), `src/khmerPath/studio/StopSteps.tsx` (Content step buttons), i18n
- Create: `src/khmerPath/studio/aiSuggest.ts`, `src/khmerPath/studio/aiSuggest.test.ts`

**Interfaces:**
- Route body `{ provider?, language, help: string[], kind: "words"|"sentences", taught: string[], have: string[], count ≤ 8 }`; same auth, `can-author` check and `systemAllows("ai.libraryDrafts")` as `/api/library/word-notes`; uses `askLibraryAi` + `extractJson`; returns `{ items: {text: string, help: Record<string,{meaning?: string, sayAs?: string}>}[] }`.
- `usesOnly(text: string, taught: readonly string[]): boolean` — every `\p{L}` character of `text` (case-folded) appears among the `\p{L}` characters of the taught symbols; marks and spaces/punctuation are free.
- `suggest(kind, stop, course, taught): Promise<PathWord[]>` — calls the route, keeps items that pass `usesOnly` (words only; sentences are kept as given) and are not already in the stop, returns them with `ok: false`.
- Content step: "Suggest words" / "Suggest sentences" buttons; results append to the list; error text shown inline; billed, so nothing runs on its own.

- [ ] **Step 1: Failing tests:** `usesOnly("sat", ["s","a","t"])` true; `usesOnly("sun", ["s","a","t"])` false; `usesOnly("កា", ["ក","ា"])` true; `usesOnly("ខា", ["ក","ា"])` false; `suggest` with fetch mocked to return `sat`, `sun`, and one already in the stop → only `sat`, with `ok:false`. Studio: pressing "Suggest words" (aiSuggest mocked) appends the word with its OK switch off.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement (the route: a brief telling the model the language, the taught symbols, the help languages, short everyday words for a young child, JSON only).
- [ ] **Step 4:** `npx vitest run src/khmerPath/studio`; `npx tsc --noEmit` — PASS.
- [ ] **Step 5:** Commit "Language Studio: AI suggests words and sentences for a reader to check".

### Task 8: An English test course

**Files:**
- Modify: `server/app/path_seed.json` (course `en`, `published: false`, `language "en"`, `help ["km"]`, `tiles "letters"`, classes `consonant`/`vowel`; units `en-u1` [en-s, en-a, en-t, en-p, check-1], `en-u2` [en-i, en-n, en-sh, check-2]; a `stops.en` list of drafts in the new item shape), `server/app/main.py` (ensure the seed's stops per course with `paths_repo.ensure_stops`)
- Test: `server/tests/test_paths.py`

**Interfaces:**
- Stop drafts: `symbol`, `kind`, `title {en}`, `meet {help:{km:{sayAs, hint}}, word:{text, help:{km:{meaning}}, picture}}`, `words` built only from taught letters (sat, at, pat, tap, sap, tip, nap, pin, ship…), `ok: false` everywhere (a reader checks the Khmer help). Pictures: art ids that exist in `src/rebus/icons` (check each), else none.
- `ensure_stops` is create-if-absent: Studio edits survive restarts.

- [ ] **Step 1: Failing test** `test_the_english_test_course_is_seeded_not_live`: after the seed runs, `/paths/courses` (reader) has no `en`; `/paths/studio/courses` has `en` with `help == ["km"]`; `en-sh` draft has `symbol == "sh"`; every word in `en-u1` uses only s/a/t/p.
- [ ] **Step 2:** Run it — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `test_paths.py test_path_items.py` — PASS; `docker compose restart api` then the log shows the seed once and a second restart seeds nothing.
- [ ] **Step 5:** Commit "Language courses: a small English test course, not live".

### Task 9: Phase gate

- [ ] Server: paths, path_items, khmer_path, khmer_path_studio, events tests (serial). App: `npx vitest run` (full, alone), `npx tsc --noEmit`, `npm run lint`.
- [ ] In Chrome (localhost:3001, desktop and a 390px frame): Learn shows "Learn Khmer" (only km live); the Khmer path is unchanged (ក meet → find; progress count as before). Studio → English course → "Play this course" plays `s` meet/find with Khmer help when the UI is Khmer; Preview step shows the real screen and records nothing; "Suggest words" is visible (not pressed: billed).
- [ ] Update `docs/LANGUAGE_PATH_PLAN.md` status and memory; commit. Do not deploy.
