# Language courses, phase 2: content for any language — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop content stores text plus help per learner language (no English base), every stop carries its own title, symbol and letter kind (the 33 consonants included), and today's data moves over with no lost progress, so a new language needs only Studio work.

**Architecture:** One item shape on the server (`text`, `help{lang}`), accepted from the old shape (`km`/`en`/`say`/`hint`/`name`/`meet.symbol`) by a pure converter run on input and once over the stored rows at API start. Children's read routes add the old fields back as mirrors so phones on an older app keep working; the new app normalises whatever it gets (server or offline cache) through one client converter. The Studio edits only the new shape.

**Tech Stack:** FastAPI + Pydantic v2 + Motor (server/app), React + TypeScript + Vitest (src/khmerPath), tsx for the seed converter.

**Spec:** docs/superpowers/specs/2026-12-02-language-courses-design.md

## Global Constraints

- Stop and unit ids never change; children's progress (`koda_khmer_path_v1__*`) is untouched.
- "Khmer plays exactly as before" in this phase: the child path still shows English help (`help.en`) as today. Showing help by app language is phase 3.
- A course's `help` is a list of language codes (`^[a-z]{2,3}$`), may be empty; the Khmer course seeds `["en"]`.
- Tile rules: `khmer` (spellingUnits(normalizeKhmer(text))), `letters` (one grapheme per tile, `Intl.Segmenter`), `typed` (no Split button).
- Changing an item's text or any of its help turns its OK off; a recording change does not.
- No yellow, no emoji; new UI strings get keys in en.json and km.json.
- Never `git checkout` a tracked file; commit only files this plan touches.
- Deploy to the VPS only when the owner asks; back up path_* first.

## Review Focus

1. **A phone with old cached content (km/en fields) opens the path offline after the app updates** → it renders exactly as before. Test in Task 4.
2. **An older app reads the new server** → `/paths/{course}/units/{unit}` and `/khmer-path/stops` still carry `km`/`en`/`say` and `meet.symbol`/`meet.hint`/`meet.name`. Test in Task 2.
3. **The boot move runs twice, or on a row an editor saved in the new shape** → no change the second time, `updatedAt` untouched, untouched rows still count as untouched for the seed refresh. Test in Task 3.
4. **An editor opens a stop saved in the old shape before the move ran** (local dev, stale tab) → the Studio shows it in the new shape and saving writes the new shape. Test in Task 5.
5. **A consonant stop an editor already changed** (local `ka` was edited) → the move fills only `symbol`/`kind` where empty and never overwrites their word, hint or sounds. Test in Task 3.

---

### Task 1: The item converter (server)

**Files:**
- Create: `server/app/path_items.py`
- Test: `server/tests/test_path_items.py`

**Interfaces:**
- Produces:
  - `to_new(draft: dict) -> dict` — pure, idempotent. Maps per item `km→text`, `en→help.en.meaning`, `say→help.en.sayAs`; `meet.hint→meet.help.en.hint`, `meet.name→meet.help.en.sayAs`; `meet.symbol→draft.symbol` (only if `draft.symbol` empty); keeps `ok`, `audio`, `picture`, `tiles`, all other keys. Drops empty help entries (`{"en": {}}` → no `en`).
  - `with_legacy(content: dict) -> dict` — adds `km`, `en`, `say` to each word/sentence and `symbol`, `hint`, `name` to `meet` from `text`/`help.en`/`draft.symbol`; never removes new fields.

- [ ] **Step 1: Write the failing tests**

```python
def test_old_items_become_text_and_help_and_back():
    old = {"meet": {"symbol": "ា", "name": "aa", "hint": "a long a", "word": {"km": "កា", "en": "", "say": "kaa", "tiles": ["ក", "ា"], "ok": True}, "ok": True},
           "words": [{"km": "ខែ", "en": "moon", "say": "", "tiles": [], "audio": "a" * 64, "ok": False}],
           "sentences": [{"km": "ចៅខំ។", "en": "", "question": "", "choices": [], "answer": "", "ok": True}], "build": [], "sounds": ["កា"]}
    new = to_new(old)
    assert new["symbol"] == "ា" and "symbol" not in new["meet"]
    assert new["meet"]["help"] == {"en": {"hint": "a long a", "sayAs": "aa"}}
    assert new["meet"]["word"] == {"text": "កា", "help": {"en": {"sayAs": "kaa"}}, "tiles": ["ក", "ា"], "ok": True}
    assert new["words"][0] == {"text": "ខែ", "help": {"en": {"meaning": "moon"}}, "tiles": [], "audio": "a" * 64, "ok": False}
    assert new["sentences"][0]["text"] == "ចៅខំ។" and new["sentences"][0]["help"] == {}
    assert to_new(new) == new
    back = with_legacy(new)
    assert back["words"][0]["km"] == "ខែ" and back["words"][0]["en"] == "moon" and back["meet"]["symbol"] == "ា" and back["meet"]["hint"] == "a long a"
    assert back["words"][0]["text"] == "ខែ"
```

- [ ] **Step 2: Run, expect FAIL** — `docker exec -w /srv $(docker compose ps -q api) python -m pytest -q -p no:cacheprovider tests/test_path_items.py` → ImportError.
- [ ] **Step 3: Implement `to_new` and `with_legacy` in `server/app/path_items.py`.**
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `server/app/path_items.py server/tests/test_path_items.py` — "Language courses: one item shape, from and back to the Khmer-first one".

### Task 2: Server models, checks and routes on the new shape

**Files:**
- Modify: `server/app/routers/khmer_path.py` (Word, Sentence, Meet, StopDraft, `_content`, `problems`, `photos_in`, `published_stops`)
- Modify: `server/app/routers/paths.py` (CourseIn `help`, `_course_out`, `unit_content`)
- Modify: `server/app/repos/paths.py` (`published_symbols` reads `published.symbol`)
- Test: `server/tests/test_khmer_path_studio.py`, `server/tests/test_paths.py`, `server/tests/test_khmer_path.py`

**Interfaces:**
- Consumes: `to_new`, `with_legacy` (Task 1).
- Produces:
  - `Help = dict[LANG, HelpText]`, `HelpText{meaning: str = "", sayAs: str = "", hint: str = ""}` (each ≤ LONG).
  - `Word{text, tiles, picture, audio, help, ok}`, `Sentence{text, help, question, choices, answer, pictures, audio, ok}`, `Meet{word: Word|None, help, ok}`.
  - `StopDraft` adds `title: dict[LANG, str≤80]`, `symbol: str≤12`, `kind: str≤16 pattern ^[a-z0-9-]*$`; a `model_validator(mode="before")` runs `to_new` so old-shape bodies are accepted.
  - `CourseIn.help: list[LANG]` (≤8) replacing `helper`; `_course_out` returns `help = row.help or [row.helper or "en"]`.
  - Child routes (`/paths/{course}/units/{unit}`, `/khmer-path/stops`) return `with_legacy(content)` per stop.
  - `problems` messages use `text` ("ខែ is not marked OK.") — same wording as today.

- [ ] **Step 1: Update tests first.** In `test_khmer_path_studio.py` the existing "is not marked OK" assertions stay; add:

```python
async def test_an_old_shape_body_is_saved_in_the_new_shape(client, db): ...
    # PUT /khmer-path/studio/stops/ka with {"words":[{"km":"ខែ","en":"moon","ok":True}], "meet": {"symbol":"ក","hint":"k","word":None,"ok":True}}
    # → r.json()["draft"]["words"][0] == {"text":"ខែ","help":{"en":{"meaning":"moon"}},"tiles":[],"picture":None,"audio":None,"ok":True}
    # → r.json()["draft"]["symbol"] == "ក"
```
In `test_paths.py`: the published unit content for `ka` has `words[0]["km"] == words[0]["text"]`; the course index `symbols` comes from `published.symbol`; `PUT /paths/studio/courses/fr` with `{"language":"fr","help":["km","en"]}` returns `help == ["km","en"]`; a course row saved with only `helper:"km"` returns `help == ["km"]`.

- [ ] **Step 2: Run, expect FAIL** — `… pytest -q tests/test_paths.py tests/test_khmer_path_studio.py tests/test_khmer_path.py`.
- [ ] **Step 3: Implement** the models, `_content` (cleans `ok` inside `help` items too; keeps `title`, `symbol`, `kind`), `problems`, `photos_in`, the two child routes, `published_symbols`, `CourseIn`/`_course_out`.
- [ ] **Step 4: Run, expect PASS; `ruff check app tests` clean.**
- [ ] **Step 5: Commit** — "Language courses: the server speaks the new item shape, and the old one to older apps".

### Task 3: Moving stored data and the seed

**Files:**
- Modify: `server/app/repos/paths.py` — add `migrate_items(db) -> int`, `fill_letters(db, course: str, seed: list[dict]) -> int`
- Modify: `server/app/main.py` — call both after `adopt_khmer_path_stops`, before `ensure_seed`
- Modify: `server/scripts/build_khmer_grade1_path.ts` — read either shape (normalise to old on load), write the new shape; consonant stops get `symbol`, `kind` ("1"/"2" from `series`), `title {km: letter}`, `meet.help.en {sayAs: name, hint}`, `meet.word {text, picture, help.en.meaning}` from `PATH_LETTERS`; `g1lNNN` stops get `title {en: "Book lesson N", km: "មេរៀនទី N"}` (N = book number = NNN+2, Khmer digits); vowel stops `title {km: symbol}`; checks `title {en: "Unit check", km: "ពិនិត្យ"}`.
- Regenerate: `server/app/khmer_path_seed.json`, `server/app/path_seed.json` (course gets `"help": ["en"]`, drop `helper`)
- Test: `server/tests/test_paths.py`

**Interfaces:**
- Consumes: `to_new` (Task 1).
- Produces: `migrate_items` converts `draft` and `published` of every `path_stops` row whose stored JSON contains a `km` item key, with `update_one` that does **not** set `updatedAt`; returns rows changed. `fill_letters` sets `draft.symbol`/`draft.kind`/`draft.title` (and the same on `published` if live) only where empty, from the seed.

- [ ] **Step 1: Write the failing test**

```python
async def test_the_move_converts_once_keeps_untouched_rows_untouched_and_never_overwrites_edits(db):
    await _seed(db)
    t = (await repo.get_stop(db, "km", "kha"))["updatedAt"]
    await db.path_stops.update_one({"id": "kha"}, {"$set": {"draft.words": [{"km": "ខែ", "en": "moon", "ok": False}], "draft.symbol": ""}})
    await db.path_stops.update_one({"id": "ka"}, {"$set": {"draft.symbol": "", "draft.meet": {"symbol": "", "hint": "mine", "word": None, "ok": True}}})
    assert await repo.migrate_items(db) >= 1 and await repo.migrate_items(db) == 0
    kha = await repo.get_stop(db, "km", "kha")
    assert kha["draft"]["words"][0]["text"] == "ខែ" and kha["updatedAt"] == t
    await repo.fill_letters(db, "km", STOPS)
    ka = (await repo.get_stop(db, "km", "ka"))["draft"]
    assert ka["symbol"] == "ក" and ka["kind"] == "1" and ka["meet"]["help"]["en"]["hint"] == "mine"
```
Plus: every seed stop validates as `StopDraft`; every consonant in the seed has `symbol` and `kind`.

- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the two repo functions, wire `main.py` (log counts), update the converter, regenerate the seeds from the scratchpad originals (`cp …/scratchpad/{khmer_path_seed,path_seed}.json server/app/`), run it twice and confirm identical md5.
- [ ] **Step 4: Run tests, expect PASS; restart the local API; log shows the move counts; second restart shows 0.**
- [ ] **Step 5: Commit** — "Language courses: move stored stops to the new shape; consonants become content".

### Task 4: The app reads both shapes

**Files:**
- Create: `src/khmerPath/items.ts`
- Modify: `src/khmerPath/content.ts` (types), `readContent.ts` (normalise on load from server and from cache), `path.ts` (`stopLetter` uses `content.symbol`/`kind`; a consonant id with published symbol uses it, else the built-in letter), `ReadRound.tsx`, `FindRound.tsx`, `KhmerPathPage.tsx`, `learning.ts`, `read.ts`
- Test: `src/khmerPath/items.test.ts`; existing `khmerPath.test.tsx`, `read.test.ts`, `units.test.ts`, `content.test.ts` keep passing unchanged (their fixtures are in the old shape — that is the Review Focus #1 test).

**Interfaces:**
- Produces:
  - Types `Help = Record<string, { meaning?: string; sayAs?: string; hint?: string }>`; `PathWord { text; tiles; picture?; audio?; help }`; `PathSentence { text; help; question; choices; answer; pictures?; audio? }`; `PathMeet { word; help }`; `StopContent` and `StopDraft` gain `title?: Record<string,string>`, `symbol?: string`, `kind?: string`.
  - `normalizeContent(raw: unknown): StopContent` and `normalizeDraft(raw: unknown): StopDraft` — the client twin of `to_new`.
  - `helpOf(item: { help?: Help }, lang: string): { meaning: string; sayAs: string; hint: string }` (empty strings when absent).
  - `splitTiles(text: string, rule: "khmer" | "letters" | "typed"): string[]`.

- [ ] **Step 1: Write the failing test** (`items.test.ts`): old-shape content normalises to the same object the server's `to_new` produces for the Task 1 fixture (copy it); normalising twice is unchanged; `helpOf(word, "en").meaning === "moon"`, `helpOf(word, "km")` all empty; `splitTiles("ចេក","khmer")` = `["ច","េ","ក"]`, `splitTiles("cat","letters")` = `["c","a","t"]`, `splitTiles("x","typed")` = `[]`.
- [ ] **Step 2: Run** `npx vitest run src/khmerPath/items.test.ts` → FAIL.
- [ ] **Step 3: Implement** `items.ts`; switch the types; make every reader use `text` and `helpOf(…, "en")` (phase 2 shows English help as today).
- [ ] **Step 4: Run** `npx tsc --noEmit` clean; `npx vitest run src/khmerPath` all pass with old-shape fixtures.
- [ ] **Step 5: Commit** — "Language courses: the path reads either item shape".

### Task 5: The Studio edits the new shape

**Files:**
- Modify: `src/khmerPath/studio/KhmerPathStudio.tsx` (StopEditor, stop list names), `CourseEditor.tsx` (help languages multi-choice), `studioApi.ts` (`CourseIn.help: string[]`; `unitStops` normalises drafts with `normalizeDraft`), locales en/km
- Test: `src/khmerPath/studio/studio.test.tsx`

**Interfaces:**
- Consumes: `normalizeDraft`, `helpOf`, `splitTiles` (Task 4); course settings from `useCourseLanguage()` widened to a `CourseSettingsContext` value `{ language, help: string[], tiles, classes }`.
- Produces (UI):
  - Stop header: **Title** (in the course language and each help language), **Symbol**, **Letter kind** (select from `classes`, hidden when none) — for every stop except checks (Title only).
  - Each word/sentence/meet: the text field labelled with the course language name; one compact help block per course help language (Meaning, Sounds like; Hint for the meet), labelled "Meaning in English", "Sounds like (for Khmer readers)" etc.; no help blocks when `help` is empty.
  - **Split** button beside Tiles when the rule is not `typed`.
  - Stop list name: `title[uiLanguage] || title[course language] || symbol || id` (replaces `stopName`'s id parsing).
  - CourseEditor: "Help languages" checkboxes from `LANGUAGES`, order kept as ticked.

- [ ] **Step 1: Write the failing tests:** an old-shape draft from `unitStops` opens and saves as `{text, help}` (Review Focus #4); a course with `help: ["en","fr"]` shows "Meaning in English" and "Meaning in French · Français" fields and none for a course with `help: []`; Split fills `ច · េ · ក` for "ចេក" under `khmer`; the stop list shows "Book lesson 42" from `title.en`.
- [ ] **Step 2: Run** `npx vitest run src/khmerPath/studio` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** tsc, `npx vitest run src/khmerPath src/lib/i18n`, `npm run lint` — all clean.
- [ ] **Step 5: Commit** — "Language Studio: edit text and help per language, titles, symbols and letter kinds".

### Task 6: AI voices and pictures in the Studio

**Files:**
- Modify: `src/khmerPath/studio/ClipControls.tsx` (`geminiClip(text, language)` already exists), `KhmerPathStudio.tsx` (UnitEditor: "Make missing voices for this unit"; help blocks get `ClipControls` for `help.{lang}.audio`), `PicturePicker.tsx` ("Make with AI" panel)
- Modify: `server/app/routers/khmer_path.py` — `HelpText.audio: CLIP | None`; `problems` unchanged (audio is optional)
- Test: `src/khmerPath/studio/studio.test.tsx`, `server/tests/test_khmer_path_studio.py`

**Interfaces:**
- Consumes: `generateBookImage(prompt, "portrait", provider, style)` and `cropToShape` from `src/library/imageGenerationApi.ts`, `uploadPhoto(blob)` from `src/library/photos.ts` (returns the photo key used as `picture`), `geminiClip` (Task 5 context gives the language).
- Produces (UI):
  - UnitEditor: **Make missing voices for this unit (N)** — loads each stop's draft, fills missing course-language and help-language voices with Gemini, saves each stop; shows "stop k of n"; stops on the first error and says which stop.
  - Help block: a voice control for the meaning, in that help language.
  - PicturePicker: **Make with AI** — prompt prefilled `"{text} ({meaning in the first help language})"`, provider Gemini/ChatGPT, style flat/painted/3d; preview, then **Use it** uploads and sets `picture`.
  - StopEditor: **Make missing pictures (N)** for words and the meet word with no picture.
  - Anything AI made sets the item's `ok` to false.

- [ ] **Step 1: Write the failing tests:** the unit button calls `geminiClip` once per missing item across two mocked stops and `saveStop` twice; a help meaning's voice is saved at `help.en.audio`; "Make with AI" → Use it sets `picture` to the uploaded key and `ok` false; server accepts and returns `help.en.audio`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/khmerPath`, `npm run lint`, server tests — PASS.
- [ ] **Step 5: Commit** — "Language Studio: AI voices for a whole unit and for help, AI pictures".

### Task 7: A Library-style step flow for stops

**Files:**
- Create: `src/khmerPath/studio/StopSteps.tsx` (the stepper and the six step panels, split out of StopEditor), `src/khmerPath/studio/stopFilters.ts` (pure: a stop's status and what it is missing)
- Modify: `src/khmerPath/studio/KhmerPathStudio.tsx` (UnitEditor list gets search + filter chips; StopEditor renders `StopSteps`)
- Test: `src/khmerPath/studio/stopFilters.test.ts`, `studio.test.tsx`

**Interfaces:**
- Consumes: `UIStepper` (`src/components/ui`), Task 5/6 editors, the child's `ReadRound`/meet view for ⑤ Preview (read-only, no progress written).
- Produces: `stopFacts(row: StudioStop | undefined, problems: string[] | undefined, course: CourseSettings) => { status: "empty" | "draft" | "ready" | "live" | "changed"; missingVoices: number; missingPictures: number }`; filters `all | notChecked | ready | live | missingVoices | missingPictures`, plus text search over title, symbol and words.

- [ ] **Step 1: Write the failing tests:** `stopFacts` counts missing voices (items with text and no audio, plus help meanings with no audio when the course has help) and missing pictures (words and meet word); the stop list filtered to "missing pictures" shows only those stops; the stepper moves ① → ⑥ and Publish shows the problems list.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Library Studio files are imported, never edited.
- [ ] **Step 4: Run** `npx vitest run src/khmerPath`, lint, tsc — PASS.
- [ ] **Step 5: Commit** — "Language Studio: stops in steps, like the Library Studio, with search and filters".

### Task 8: Phase gate in the running app

- [ ] Server: `pytest -q tests/test_path_items.py tests/test_paths.py tests/test_khmer_path_studio.py tests/test_khmer_path.py tests/test_menu.py` (serial, one file group at a time; never `-n`).
- [ ] App: `npx vitest run` (full suite, phase gate), `npm run lint`, `npx tsc --noEmit`.
- [ ] Restart the local API; in Chrome (tab on localhost:3001, signed in): Language Studio → Khmer → unit 1 → ក shows Symbol ក, kind Series 1, help in English with "kaw" / "k, like the k in skip" / "frog"; unit 12 → Book lesson 42 · កក; the child path (Learn → Learn Khmer) plays ក meet → find → write → read as before; repeat the path at 390px (iframe).
- [ ] Update `docs/LANGUAGE_PATH_PLAN.md` status and memory; commit. Do not deploy.
