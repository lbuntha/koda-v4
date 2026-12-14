# Smart Koda + 3D Home Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Koda's room suggestions come from a rule-based, reusable "suggestion brain" (plan, rest, schedule, preferences, rules), and Koda's 3D Home can become the child's Home tab behind an Admin switch.

**Architecture:** A pure kit function `suggest(context, offers)` walks an ordered ladder of needs and returns the first one a place can serve. `src/world/kodaSuggest.ts` builds that context from the app's stores (study gate, child settings, Today's plan, break tracking). `KodaHomePage` replaces its random idea with the brain. `App.tsx` shows `KodaHomePage` on the Home tab for children when the Admin switch is on, WebGL2 works, and the device hasn't chosen plain view.

**Tech Stack:** React + TypeScript (Vite), vitest + Testing Library, FastAPI system defaults (Python).

**Spec:** `docs/superpowers/specs/2026-12-14-smart-koda-3d-home-design.md`

## Global Constraints

- **Start only after the other session has committed its 32 schedule/preferences/interests files** (`git status` shows none of them modified). This plan imports `studyDay`, `nextOpeningHour`, `reminderHour`, `schoolShift`, `goals`, `useInterests` and edits `App.tsx`, `en.json`, `km.json`.
- Every new string in `en.json` and `km.json`; Khmer natural, as a Cambodian child would say it.
- No yellow, no emoji. Phone first: check at 390 px in the running app (signed-out harness on http://127.0.0.1:3001, never the owner's child account).
- Kit code (`src/skills/kit/world3d/`) imports nothing from `src/lib` or `src/world`: data in, data out.
- No AI, Gemini or TTS. Everything works offline.
- Tests: `npx vitest run --maxWorkers=3 <paths>`; type check `NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.json` (ignore `previews/`).
- Commit only this plan's files; push/deploy only when the owner says.

## Review Focus

1. A child with **no limits, no plan and no settings** (fresh account): the brain must still suggest something (`studyTime` or `fun`), never throw — test in Task 1.
2. **Allowed hours that wrap midnight** (e.g. 20→7) and the closing-hour/bedtime rule — test in Task 2.
3. **Time up while the room is open** (minutes run out mid-visit): next bubble must be `timesUp`, never a study offer — test in Task 3.
4. **Switch on but WebGL2 missing**: the Home tab must show today's Home, not a blank room — test in Task 4.
5. **"Not now" then reopening the room** within 10 minutes: the declined need stays quiet (memory kept per learner in sessionStorage) — test in Task 2.

---

### Task 1: The suggestion brain (kit)

**Files:**
- Create: `src/skills/kit/world3d/brain/suggest.ts`
- Modify: `src/skills/kit/world3d/index.ts` (export it)
- Test: `src/skills/kit/world3d/brain/suggest.test.ts`

**Interfaces:**
- Produces:
```ts
export type Need = "timesUp" | "finishSoon" | "fixMistakes" | "rest" | "studyTime" | "bedtime" | "interest" | "fun";
export interface Offer { id: string; needs: readonly Need[]; topics?: readonly string[] }
export interface SuggestMemory { last: string | null; shown: number; declined: Partial<Record<Need, number>> }
export interface SuggestContext {
  nowMs: number; hour: number;
  minutesLeft: number | null;   // null = no cap
  timeUp: boolean;              // day's minutes spent or outside allowed hours
  opensAt: number | null;       // hour Koda opens again (for timesUp)
  closesAt: number | null;      // today's closing hour, null = none
  plan: { total: number; done: number; fixesLeft: number } | null;
  studiedSinceBreak: number;    // minutes
  studyHour: number | null;
  likes: readonly string[];     // interests + practice goals
  memory: SuggestMemory;
}
export interface Suggestion { need: Need; offer: string; values: Record<string, string> }
export const DECLINE_MS = 600_000, MAX_PER_VISIT = 4, REST_AFTER_MIN = 15, FINISH_SOON_MIN = 5;
export const EMPTY_MEMORY: SuggestMemory;
export function suggest(ctx: SuggestContext, offers: readonly Offer[]): Suggestion | null;
export function remember(memory: SuggestMemory, s: Suggestion): SuggestMemory;          // last = `${need}:${offer}`, shown + 1
export function decline(memory: SuggestMemory, need: Need, nowMs: number): SuggestMemory;
```

- [ ] **Step 1: Write the failing tests** — one `it` per rule, using a `base` context (hour 16, no cap, not time up, plan `{total:4, done:1, fixesLeft:0}`, studiedSinceBreak 0, studyHour null, likes [], EMPTY_MEMORY) and Home-like offers `[{id:"plan",needs:["finishSoon","fixMistakes","studyTime"]},{id:"play",needs:["rest","timesUp"]},{id:"bed",needs:["bedtime","timesUp"]},{id:"shelf",needs:["interest"],topics:["animals"]},{id:"wardrobe",needs:["fun"]},{id:"outside",needs:["fun"]}]`:
  - `timesUp` wins over everything: `{timeUp:true, opensAt:16, plan fixesLeft 2}` → `{need:"timesUp", offer:"play", values:{hour:"16"}}`; and never an offer whose needs lack `timesUp`.
  - `finishSoon`: `minutesLeft:5` → need `finishSoon`, offer `plan`, values `{n:"5"}`; `minutesLeft:6` → not `finishSoon`.
  - `fixMistakes`: `fixesLeft:2` → `{need:"fixMistakes", offer:"plan", values:{n:"2"}}`.
  - `rest`: `studiedSinceBreak:15` → `rest`/`play`; 14 → not `rest`.
  - `studyTime`: `studyHour:17, hour:16` → not `studyTime`; `hour:17` → `studyTime`/`plan`; `studyHour:null` → `studyTime`.
  - `bedtime`: plan done, `hour:19, closesAt:20` → `bedtime`/`bed`; `hour:17, closesAt:18` → not `bedtime` (before 18:00).
  - `interest`: plan done, `likes:["animals"]` → `{need:"interest", offer:"shelf", values:{topic:"animals"}}`; `likes:[]` → `fun`.
  - Fresh child (Review Focus 1): `plan:null`, everything else empty → never throws, returns `fun` (the plan needs `finishSoon`/`fixMistakes`/`studyTime` are skipped when `plan` is null).
  - Anti-nag: `decline(EMPTY_MEMORY,"studyTime",t)` then `nowMs:t+DECLINE_MS-1` → not `studyTime`; at `t+DECLINE_MS` → `studyTime`. After `remember` with `fun:wardrobe`, next `fun` is `outside`. `shown: MAX_PER_VISIT` → `null`, but `timeUp:true` still returns `timesUp`.
- [ ] **Step 2: Run** `npx vitest run src/skills/kit/world3d/brain` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement `suggest` etc.** Ladder in the spec's order; a need is eligible only if its condition holds, it isn't declined within `DECLINE_MS`, and some offer lists it; pick the first such offer whose `${need}:${id}` ≠ `memory.last` (fall back to the first if all equal); for `interest` prefer an offer whose `topics` intersects `likes` (value = first matching like, else the first like). Plan-based needs require `plan` non-null and `done < total`.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(world3d): Koda's suggestion brain — rules ladder, offers, anti-nag`.

### Task 2: Context from the app (`kodaSuggest.ts`)

**Files:**
- Create: `src/world/kodaSuggest.ts`
- Test: `src/world/kodaSuggest.test.ts`

**Interfaces:**
- Consumes: Task 1 types; `studyGateNow(now)` (`left`, `closed`, `hours`), `nextOpeningHour(settings, now)` and `SessionTimeAPI.spentToday(learner, now)` from `src/lib/sessionTime.ts`; `ChildSettingsAPI.for(learner)`, `studyDay(settings, now)`, `ChildSettings` from `src/lib/childSettings.ts`; `storedPlanFor`, `planEventsSince`, `stepDoneAnywhere` from `src/lib/todayPlan.ts`; `LearningLog.all`, `localDayOf` from `src/lib/learning/learningLog.ts`.
- Produces:
```ts
export const SHIFT_STUDY_HOUR: Record<"morning" | "afternoon" | "fullDay", number>; // 14, 8, 17
export function studyHourFor(settings: ChildSettings, now: Date): number | null;   // studyDay(...).reminderHour ?? shift hour ?? null
export function closingHour(hours: AllowedHours | null): number | null;           // hours?.to ?? null
export function markBreak(learner: string, now?: Date): void;                     // sessionStorage `koda.suggest.break.<learner>` = spentToday
export function studiedSinceBreak(learner: string, now?: Date): number;           // spentToday − mark (mark missing → spentToday)
export function loadMemory(learner: string): SuggestMemory;                       // sessionStorage `koda.suggest.memory.<learner>`, EMPTY_MEMORY on miss/garbage
export function saveMemory(learner: string, memory: SuggestMemory): void;
export function suggestContext(input: { learner: string; now: Date; likes: readonly string[]; memory: SuggestMemory }): SuggestContext;
```

- [ ] **Step 1: Write the failing tests**:
  - `studyHourFor`: `reminderHour:18` → 18; `reminderHour:null` (reminders off) with `schoolShift:"morning"` → 14; no reminder, `afternoon` → 8; `fullDay` → 17; `flexible`/unset → null; a weekend rule with `reminderHour:10` on a Saturday → 10.
  - `closingHour`: `{from:16,to:20}` → 20; wrapping `{from:20,to:7}` → 7; null → null.
  - Break: spent 10 → `markBreak` → spent 22 → `studiedSinceBreak` = 12; no mark → equals spent.
  - Memory round-trip through sessionStorage; garbage JSON → `EMPTY_MEMORY`; declined need survives `saveMemory`/`loadMemory` (Review Focus 5).
  - `suggestContext` with a stored plan of 3 steps, 1 done, 1 fix not done → `plan:{total:3,done:1,fixesLeft:1}`; no stored plan → `plan:null`; gate closed → `timeUp:true` and `opensAt` from `nextOpeningHour`.
- [ ] **Step 2: Run** `npx vitest run src/world/kodaSuggest.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** in `src/world/kodaSuggest.ts`; `hour = now.getHours()`, `minutesLeft = gate.left`, `closesAt = closingHour(studyDay(settings, now).allowedHours)`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(world): Koda's suggestion context — plan, time, schedule, breaks`.

### Task 3: Smart bubbles in Koda's Home

**Files:**
- Modify: `src/world/home/KodaHomePage.tsx` (replace `Idea` / `quiet.current` random pick; lines ~33–165)
- Modify: `src/lib/i18n/locales/en.json`, `km.json` (`world.home.idea` → add `world.suggest.*`)
- Test: `src/world/home/kodaHomePage.test.tsx`

**Interfaces:**
- Consumes: Task 1 `suggest`, `remember`, `decline`; Task 2 `suggestContext`, `loadMemory`, `saveMemory`, `markBreak`; `useInterests(learner)` (`src/lib/interests.ts`); `ChildSettingsAPI.for(learner).goals`.
- Produces: `HOME_OFFERS: Offer[]` exported from `KodaHomePage.tsx` — plan (`finishSoon`,`fixMistakes`,`studyTime`; only when `onPlanStep`), focus (`studyTime`), play (`rest`,`timesUp`), bed (`bedtime`,`timesUp`), shelf (`interest`, topics = all interests), wardrobe/characters (`fun`), outside (`fun`, `interest`; only when `onOutside`).

- [ ] **Step 1: Write the failing tests** (existing harness in `kodaHomePage.test.tsx`; fake timers; stub stores as the file already does):
  - On arrival with 2 fixes waiting, after 1.5 s the bubble reads the English `world.suggest.fixMistakes` text with "2", and "Let's go!" opens Today's plan.
  - Gate closed (`timeUp`) → bubble is `world.suggest.timesUp` naming the opening hour, and its button goes to the bed (never Today's plan) — Review Focus 3.
  - "Not now" on a `studyTime` bubble, then a quiet beat → a different need (not `studyTime`).
  - Taking `rest` (play mat) or `bedtime` calls `markBreak`.
  - After `MAX_PER_VISIT` bubbles, a quiet beat shows nothing.
- [ ] **Step 2: Run** `npx vitest run src/world/home` — Expected: FAIL.
- [ ] **Step 3: Implement**: on room ready show a first suggestion after 1500 ms; on `onQuiet` ask again; store memory with `saveMemory`; bubble title `t("world.suggest."+need, values)` (topic value through `t("topics.name."+topic)`, hour through `hourLabel`); Yes → offer's spot / plan / `askWhere()`; Not now → `decline`. Strings (en; write natural km beside each):
  - `timesUp`: "That's all for today. See you at {hour}!"
  - `finishSoon`: "Only {n} minutes left. Let's finish today's plan!"
  - `fixMistakes`: "{n} mistakes are waiting for us. Let's fix them!"
  - `rest`: "Great work! Let's rest a little on the play mat."
  - `studyTime`: "It's study time! Shall we do today's plan?"
  - `bedtime`: "It's getting late. Time for bed?"
  - `interest`: "You like {topic}! Want to find more?"
  - `fun`: keep today's per-offer lines (`world.home.idea.wardrobe` etc.).
- [ ] **Step 4: Run** `npx vitest run --maxWorkers=3 src/world src/skills/kit/world3d src/lib/i18n` — Expected: PASS (i18n test checks km has every key).
- [ ] **Step 5: Check in the browser** at 392 px (harness renders `KodaHomePage` signed out): arrival bubble appears within ~2 s, text fits on two lines in English and Khmer, glass `GlassBubble`.
- [ ] **Step 6: Commit** `feat(world): smart Koda in the room — suggestions from plan, time and preferences`.

### Task 4: Koda's 3D Home as the child's Home (Admin switch)

**Files:**
- Modify: `server/app/system_defaults.py` (new row after `plan.freeMinutes`)
- Create: `src/world/homeView.ts`
- Modify: `src/App.tsx` (Home tab ~line 1370; `koda-home` tab ~line 1520)
- Modify: `src/world/home/KodaHomePage.tsx` (`onPlainView?` prop → glass "Plain view" button in the top bar `action`)
- Modify: `src/components/Home.tsx` (`onOpenKodaRoom?` prop → "Koda's room" button in the child header)
- Modify: `en.json`, `km.json` (`world.home.plainView` "Plain view", `world.home.kodaRoom` "Koda's room")
- Test: `src/world/homeView.test.ts`, `server/tests/test_system_defaults.py` (or the existing defaults test file)

**Interfaces:**
- Produces:
```ts
export const HOME_3D_SETTING = "world.home3d";
export function homeIs3D(input: { childLayout: boolean; setting: unknown; webgl: boolean; choice: "room" | "plain" | null }): boolean;
export function homeViewChoice(learner: string): "room" | "plain" | null;   // localStorage `koda.home.view.<learner>`
export function chooseHomeView(learner: string, view: "room" | "plain"): void;
export function useHomeIs3D(learner: string | undefined, childLayout: boolean): boolean; // System.snapshot + supportsWebGL + choice, re-renders on change
```
- Server row: `{"settingId": "world.home3d", "group": "Koda World", "label": "Koda's room is the child's Home", "description": "Children see Koda's 3D room as their Home, with a Plain view button back to the usual Home. Phones that cannot draw 3D keep the usual Home.", "type": "bool", "value": False, "order": 91}`.

- [ ] **Step 1: Write the failing tests**:
  - `homeIs3D`: true only for `{childLayout:true, setting:true, webgl:true, choice:null|"room"}`; false when `childLayout:false` (parent), `setting:false|undefined`, `webgl:false` (Review Focus 4), or `choice:"plain"`.
  - `chooseHomeView`/`homeViewChoice` round-trip per learner; garbage → null.
  - Server: the defaults list contains `world.home3d` with `type "bool"` and `value False`.
- [ ] **Step 2: Run** `npx vitest run src/world/homeView.test.ts` and `docker compose exec api pytest -q server/tests/<defaults test> -k home3d` — Expected: FAIL.
- [ ] **Step 3: Implement** `homeView.ts`; in `App.tsx`, when `activeTab === "home"` and `useHomeIs3D(session?.learnerId, childLayout)` render the same `KodaHomePage` element as the `koda-home` tab (extract it to one `const kodaHome = …` so both tabs share it) with `onBack` omitted and `onPlainView={() => chooseHomeView(id, "plain")}`; otherwise `<Home … onOpenKodaRoom={setting on && webgl ? () => chooseHomeView(id, "room") : undefined} />`. `KodaHomePage` hides its back button when `onBack` is missing (`WorldScreen` already takes `onBack`; make it optional there if needed).
- [ ] **Step 4: Run** the Step 2 commands plus `npx vitest run --maxWorkers=3 src/world src/components/Home src/lib/i18n` and the type check — Expected: PASS / no errors outside `previews/`.
- [ ] **Step 5: Check in the browser** at 392 px: with the setting stubbed on, the Home tab shows the room, "Plain view" switches to today's Home, "Koda's room" switches back; with WebGL2 unavailable the Home tab is today's Home. After deploy the API restart re-seeds the new setting row (`docker compose restart api` locally).
- [ ] **Step 6: Commit** `feat(world): Koda's room as the child's Home behind an Admin switch, plain view kept`.
