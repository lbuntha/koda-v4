# Koda Talk and Writing Limits Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each plan carries a daily talk-minutes and written-questions limit per child, enforced on the server, shown to children in plain words, with Gemini usage visible to the owner.

**Architecture:** Two new fields on plan documents flow out through `/billing/me`. A `koda_usage` collection (one doc per learner per local day) is claimed/ticked by the tutor server (`server.ts`) through service-token routes on the API. The app reads what is left from `/koda/usage/today` and shows a chip and one limit card inside the Ask Koda and voice panels.

**Tech Stack:** FastAPI + Motor (server/app), Express + ws + @google/genai (server.ts, tutor/), React + Vitest (src/).

**Spec:** `docs/superpowers/specs/2026-12-11-koda-talk-and-writing-limits-design.md`

## Global Constraints

- Plan fields: `kodaTalkMinutesPerDay: int | null`, `kodaWritingPerDay: int | null`. `null` = no limit, `0` = not in plan. Negative values rejected (422).
- Starting values, written only where a plan row lacks the field: `free` → talk `0`, writing `10`; `family` → talk `5`, writing `50`. Never overwrite a value an operator set.
- Staff (`system:write`) are never limited: both limits reported as `null`.
- Per child per local day. `localDay` = UTC now shifted by the client's `tzOffsetMinutes`, clamped to [-840, 840].
- Counter unreachable from the tutor server: talk refused, writing allowed.
- Talk wrap-up: tell Gemini to say goodbye at `secondsLeft − 15` (immediately if `secondsLeft ≤ 15`); close with `{type:"limit_reached", kind:"talk"}` at 0. Tick every 15 s and on close.
- Written chat and live voice are gated by these limits, not by `ai.koda`. `ai.koda` keeps gating TTS speech, drawing reading, painting.
- Every new string: keys in `src/lib/i18n/locales/en.json` and `km.json`; Khmer natural, not literal. No yellow/amber. Shared `UI*` primitives and theme tokens. No price ever shown to a child.
- Lint is strict (`npm run lint`, 0 new errors; the one pre-existing `LibraryPage.test.tsx` error is not ours). `ruff check` on touched Python, `ruff format` only on named files.
- Scoped vitest while iterating; full suites at the final gate. Server pytest serial, inside `docker compose exec -T api`.

## Review Focus

1. **Midnight crossing mid-call** — a talk session that starts 23:58 and ends 00:03 counts against the day it started (the `talk/start` day is stored on the session and every tick uses it). Test in Task 2.
2. **Parent session acting for a child** — a family (parent) token with a `learnerId` of another family's child is refused 403; with no `learnerId` and no learner on the token, usage is keyed to `family:<familyId>`. Test in Task 2.
3. **Two devices at once** — two writing claims racing at limit−1 leave exactly one allowed (atomic `$inc` with a `$lt` filter). Test in Task 2.
4. **Operator lowers a limit below today's use** — `left` reports `0`, never negative, and claims are refused. Test in Task 2.
5. **Voice panel opened with 0 talk on the plan** — the panel never opens a socket; the card offers "Type to Koda" when writing is allowed. Test in Task 5.

---

### Task 1: Plan fields and entitlements

**Files:**
- Modify: `server/app/plan_defaults.py` (DEFAULT_PLANS, EDITABLE_PLAN_FIELDS, new `KODA_LIMIT_DEFAULTS`)
- Modify: `server/app/repos/plans.py` (`seed_default` fills missing limit fields)
- Modify: `server/app/routers/billing.py` (`PlanOut`, `PlanIn`, `PlanCreate`, `EntitlementsOut`, `_plan_out`, `add_plan`)
- Modify: `server/app/services/entitlements.py` (`entitlements` returns both limits)
- Test: `server/tests/test_plan_seeding.py`, `server/tests/test_billing.py`

**Interfaces:**
- Produces: plan docs carry `kodaTalkMinutesPerDay`, `kodaWritingPerDay`; `/billing/me` JSON adds `kodaTalkMinutesPerDay: number | null`, `kodaWritingPerDay: number | null`; `entitlements(db, family_id, staff=...)` dict has the same keys. `KODA_LIMIT_DEFAULTS: dict[str, dict[str, int | None]]` keyed by plan id.

- [ ] **Step 1: Write failing tests**
  - `test_seed_fills_missing_koda_limits_without_overwriting`: insert a `family` row without the fields → after `seed_default` it has `5`/`50`; set talk to `20`, seed again → still `20`.
  - `test_free_plan_starts_with_no_talk`: fresh seed → `free` has talk `0`, writing `10`.
  - `test_operator_edits_koda_limits`: PATCH `/billing/plans/family` with `{"kodaTalkMinutesPerDay": null, "kodaWritingPerDay": 30}` → GET shows `null`, `30`; `-1` → 422.
  - `test_me_reports_koda_limits`: free family → `0`/`10`; staff → `null`/`null`.
- [ ] **Step 2: Run** `docker compose exec -T api python -m pytest -q tests/test_plan_seeding.py tests/test_billing.py -k koda` → FAIL.
- [ ] **Step 3: Implement.** `seed_default`: after insert/feature merge, `$set` each `KODA_LIMIT_DEFAULTS[planId]` key only when the row lacks it (`{"field": {"$exists": False}}` filter per key). Pydantic fields `int | None = Field(default=None, ge=0, alias=...)`; PATCH must distinguish "absent" from explicit `null` (use `model_dump(exclude_unset=True)`).
- [ ] **Step 4: Run** the same command → PASS.
- [ ] **Step 5: Commit** `Plans: daily Koda talk and writing limits`.

### Task 2: Usage counter (API)

**Files:**
- Create: `server/app/repos/koda_usage.py`, `server/app/routers/koda_usage.py`
- Modify: `server/app/main.py` (register router), `server/app/indexes.py` (`koda_usage` indexes)
- Test: `server/tests/test_koda_usage.py`

**Interfaces:**
- Consumes: `entitlements(...)` limit keys (Task 1); service-token check as in `routers/system.py::resolve` (factor it into `app/security/service_token.py::require_service_token(x_service_token) -> None` and use it in both).
- Produces (all under `/v1/koda/usage`, JSON camelCase):
  - `POST /writing` body `{learnerId?: str, tzOffsetMinutes: int}` → `{allowed: bool, left: int | null, reason: "used_up" | "not_in_plan" | null}`. Service token required.
  - `POST /talk/start` body same → `{allowed, secondsLeft: int | null, reason, sessionDay: str}`. Service token required.
  - `POST /talk/tick` body `{learnerId?, sessionDay: str, seconds: int (0..120), tokensIn: int, tokensOut: int}` → `{secondsLeft: int | null}`. Service token required.
  - `POST /tokens` body `{learnerId?, tzOffsetMinutes, kind: "writing", tokensIn, tokensOut}` → `204`. Service token required.
  - `GET /today?tzOffsetMinutes=&learnerId=` → `{talkSecondsLeft: int | null, writingLeft: int | null, talkInPlan: bool, writingInPlan: bool}`. Ordinary auth.
  - `GET /summary?days=30` (`system:write`) → `{plans: [{planId, learners, talkMinutes, writing, talkTokensIn, talkTokensOut, writingTokensIn, writingTokensOut}]}`.
- Doc shape: `_id = f"{key}:{localDay}"`, `key` = token `learnerId`, else body `learnerId` (must be in `learners_repo.for_family(caller.family_id)` → else 403), else `family:<familyId>`; fields `talkSeconds, writingCount, talkTokensIn/Out, writingTokensIn/Out, familyId, planId, localDay`.

- [ ] **Step 1: Write failing tests** (one per line, names as given):
  - `test_writing_claims_until_limit`: free plan (10) → 10 allowed with `left` 9..0, 11th `{allowed: False, reason: "used_up"}`.
  - `test_writing_not_in_plan_when_zero`.
  - `test_racing_claims_at_last_question_allow_one` (two concurrent `asyncio.gather` claims at 9 used → exactly one allowed).
  - `test_limit_lowered_below_use_reports_zero_left`.
  - `test_talk_start_and_ticks_count_down` (family 5 min → start 300 s, tick 60 → 240).
  - `test_talk_tick_uses_session_day_across_midnight`.
  - `test_staff_unlimited` (`left`/`secondsLeft` `None`, always allowed).
  - `test_other_familys_learner_refused_403`.
  - `test_missing_service_token_refused_403` for every POST.
  - `test_today_reports_left_for_active_child`.
  - `test_summary_rolls_up_by_plan` and `test_summary_needs_operator`.
- [ ] **Step 2: Run** `docker compose exec -T api python -m pytest -q tests/test_koda_usage.py` → FAIL.
- [ ] **Step 3: Implement.** Writing claim = `find_one_and_update({_id, writingCount: {$lt: limit}}, {$inc: {writingCount: 1}}, upsert=True)`; a duplicate-key error on upsert means the limit was reached. `localDay(tz)` helper in the repo. Talk ticks `$inc` seconds; `secondsLeft = max(0, limit*60 − talkSeconds)`.
- [ ] **Step 4: Run** → PASS; also `tests/test_system_settings.py` (service-token refactor).
- [ ] **Step 5: Commit** `Koda usage: per-child daily counter for talk and writing`.

### Task 3: Tutor server — written answers

**Files:**
- Create: `tutor/kodaUsage.ts`, `tutor/kodaUsage.test.ts`
- Modify: `server.ts` (`/api/tutor/respond`)

**Interfaces:**
- Produces in `tutor/kodaUsage.ts`:
  - `claimWriting(auth: string | undefined, body: {learnerId?: string; tzOffsetMinutes: number}): Promise<{allowed: boolean; reason: "used_up" | "not_in_plan" | null}>` — network/5xx → `{allowed: true, reason: null}`.
  - `startTalk(auth, body): Promise<{allowed: boolean; secondsLeft: number | null; reason: "used_up" | "not_in_plan" | "unavailable" | null; sessionDay: string}>` — network/5xx → `{allowed: false, reason: "unavailable"}`.
  - `tickTalk(auth, body: {learnerId?; sessionDay; seconds; tokensIn; tokensOut}): Promise<number | null>` (seconds left; on failure returns the last known value passed by caller — signature takes `fallback: number | null`).
  - `reportWritingTokens(auth, body): Promise<void>` (fire-and-forget, never throws).
  - `wrapUpDelaySeconds(secondsLeft: number): number` = `max(0, secondsLeft − 15)`.
  - All take the API base URL and service token from the same env `server.ts` uses (`API_URL`, `TUTOR_SERVICE_TOKEN`), passed in via `createKodaUsage(apiUrl, serviceToken)` returning the functions.
- The app sends `learnerId` and `tzOffsetMinutes` in the `/api/tutor/respond` body and on the `/api/live` query string (`learnerId`, `tz`).

- [ ] **Step 1: Failing tests** in `tutor/kodaUsage.test.ts` with a stubbed `fetch`: `claimWriting` maps 200 refusals and fails open on network error; `startTalk` fails closed with `"unavailable"`; `wrapUpDelaySeconds(60) === 45`, `(10) === 0`; every call sends `X-Service-Token` and the caller's `Authorization`.
- [ ] **Step 2: Run** `npx vitest run tutor/kodaUsage.test.ts` → FAIL.
- [ ] **Step 3: Implement** the module; in `/api/tutor/respond` replace the `planAllows("ai.koda")` check with `claimWriting`; refused → `res.status(429).json({ code: "koda_limit", kind: "writing", reason })`; after the Gemini reply call `reportWritingTokens` with `response.usageMetadata.promptTokenCount` / `candidatesTokenCount`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `Ask Koda: writing counts against the plan's daily questions`.

### Task 4: Tutor server and client socket — talk time

**Files:**
- Modify: `server.ts` (`/api/live` connection handler), `src/utils/geminiLiveAudio.ts`
- Test: `src/utils/geminiLiveAudio.test.ts` (create if absent)

**Interfaces:**
- Consumes: `startTalk`, `tickTalk`, `wrapUpDelaySeconds` (Task 3).
- Produces: server→app messages `{type:"limit_reached", kind:"talk", reason: "used_up"|"not_in_plan"|"unavailable"}` (then close) and `{type:"talk_left", seconds: number | null}` after start and each tick. `LiveVoiceCallbacks` gains `onLimitReached?(reason: "used_up" | "not_in_plan" | "unavailable"): void` and `onTalkLeft?(seconds: number | null): void`; `limit_reached` does **not** also fire `onError`.

- [ ] **Step 1: Failing test**: feeding `handleServerMessage({type:"limit_reached", kind:"talk", reason:"used_up"})` calls `onLimitReached("used_up")`, not `onError`; `{type:"talk_left", seconds: 40}` calls `onTalkLeft(40)`.
- [ ] **Step 2: Run** `npx vitest run src/utils/geminiLiveAudio.test.ts` → FAIL.
- [ ] **Step 3: Implement.** In `/api/live`: replace `planAllows("ai.koda")` with `startTalk`; refused → send `limit_reached`, close. Otherwise remember `sessionDay`, start a 15 s interval calling `tickTalk` with seconds since last tick and token deltas from Gemini `usageMetadata` (accumulate from `onmessage`), send `talk_left`; schedule wrap-up at `wrapUpDelaySeconds(secondsLeft)` by sending Gemini text: "Our time is up for today. Say a warm goodbye in one short sentence and remind the child they can talk again tomorrow." Close at the deadline (+4 s grace for the goodbye audio) with `limit_reached` `used_up`. Final tick on close. Unlimited (`null`) → ticks only.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `Voice coach: talk time counts against the plan and ends with a goodbye`.

### Task 5: App — access, what's left, and the limit card

**Files:**
- Modify: `src/lib/billing.ts` (Entitlements fields), `src/lib/koda.ts` (`kodaAccess`), `src/lib/tutorApi.ts` (send learner + tz; map 429), `src/components/KodaAskModal.tsx`, `src/components/LiveVoiceCoachModal.tsx`, `src/components/UpgradePrompt.tsx` (move hard-coded `kept`/`ask` to i18n), `src/lib/i18n/locales/en.json`, `km.json`
- Create: `src/lib/kodaUsage.ts` (`useKodaUsage`), `src/components/KodaLimitCard.tsx`, `src/components/KodaLeftChip.tsx`
- Test: `src/lib/koda.test.ts`, `src/lib/kodaUsage.test.ts`, `src/components/KodaLimitCard.test.tsx`

**Interfaces:**
- Consumes: `/billing/me` limit keys (Task 1), `/koda/usage/today` (Task 2), socket messages (Task 4).
- Produces:
  - `Entitlements.kodaTalkMinutesPerDay: number | null`, `kodaWritingPerDay: number | null` (missing in a cached payload → `null`).
  - `kodaAccess("voice")` → `blockedBy: "plan"` when talk is `0`; `kodaAccess("chat")` → `"plan"` when writing is `0`; `"speech"`/`"whiteboard"` keep `Billing.has(AI_FEATURE)`.
  - `askKodaInWriting` error union gains `"limit"`; 429 `koda_limit` → `{ text: null, error: "limit", degraded: false }`.
  - `useKodaUsage(): { talkSecondsLeft: number | null; writingLeft: number | null; talkInPlan: boolean; writingInPlan: boolean; refresh(): void }` — fetched on panel open with a 4 s deadline; offline/failed → all `null`, in-plan from entitlements (the server still enforces).
  - `KodaLimitCard({ moment, writingLeft, onTypeInstead, onSeePlans })`, `moment: "talk_used_up" | "talk_not_in_plan" | "writing_used_up" | "koda_not_in_plan" | "talk_unavailable"`. "Type to Koda" only when `onTypeInstead` is given; "See plans" only when `onSeePlans` is given (caller passes it only if `can("family:update")`).
  - `KodaLeftChip({ talkSecondsLeft?, writingLeft? })` renders nothing for `null`.
- Copy (English; Khmer written naturally for each key), i18n namespace `app.kodaLimits`:
  - `talkLeft`: "{n} min of talking left today" (seconds rounded up to whole minutes; under 60 s: "Less than a minute of talking left")
  - `writingLeft`: "{n} questions left today"
  - `talkUsedUpTitle` "That's all the talking for today." / body "Koda can talk again tomorrow."
  - `typeInstead` body "You can still type to Koda." / button "Type to Koda"
  - `allUsedUpTitle` "That's all for Koda today." / body "Come back tomorrow — your lessons are all still here."
  - `writingUsedUpTitle` "You've asked Koda {n} questions today." / body "Ask more tomorrow!"
  - `talkNotInPlanTitle` "Talking with Koda comes with a paid plan."
  - `kodaNotInPlanTitle` "Koda comes with a paid plan." / body "Ask your grown-up about it. Your lessons are all still yours."
  - `talkUnavailableTitle` "Koda can't talk right now." / body "Try again soon, or type to Koda."
  - buttons `okay` "Okay", `seePlans` "See plans"

- [ ] **Step 1: Failing tests**:
  - `koda.test.ts`: talk `0` blocks voice with `"plan"` while chat stays allowed; writing `0` blocks chat only; `null` allows both.
  - `kodaUsage.test.ts`: a fetch that never answers resolves to nulls after the 4 s deadline (fake timers).
  - `KodaLimitCard.test.tsx`: `talk_used_up` with `onTypeInstead` shows the title and "Type to Koda"; without `onSeePlans` no "See plans" and no `$` anywhere in the text; `writing_used_up` interpolates `{n}`.
  - `LiveVoiceCoachModal` test (Review Focus 5): with talk `0` and writing allowed, opening the modal creates no `GeminiLiveVoiceSession` and shows "Type to Koda".
- [ ] **Step 2: Run** `npx vitest run src/lib/koda.test.ts src/lib/kodaUsage.test.ts src/components/KodaLimitCard.test.tsx src/components` → FAIL.
- [ ] **Step 3: Implement.** Ask panel: chip under the header; `"limit"` reply → card `writing_used_up` (or `all` variant when talk also gone). Voice panel: check `useKodaUsage` before auto-connect; `onLimitReached` → card; `onTalkLeft` updates the chip. "Type to Koda" uses the existing `onSwitchToText`.
- [ ] **Step 4: Run** → PASS; `npx vitest run src/lib/i18n` → PASS (every key in both catalogs).
- [ ] **Step 5: Commit** `Ask Koda: show what's left today and say plainly when it's used up`.

### Task 6: Admin — limits in the plan editor, usage and cost

**Files:**
- Modify: `src/components/account/BillingPage.tsx` (plan type, editor inputs, card badges, new usage section), `server/app/system_defaults.py` (four number settings), i18n catalogs
- Create: `src/components/account/KodaUsagePanel.tsx`
- Test: `src/components/account/KodaUsagePanel.test.tsx`, `server/tests/test_system_settings.py` (new defaults present)

**Interfaces:**
- Consumes: `GET /koda/usage/summary` (Task 2), plan fields (Task 1).
- Produces: system settings `ai.cost.talkInPerM`, `ai.cost.talkOutPerM`, `ai.cost.writingInPerM`, `ai.cost.writingOutPerM` (type `number`, USD per 1M tokens, default `0` = "not set", group "Ask Koda"). `estimateCost(row, prices) -> number | null` exported from `KodaUsagePanel.tsx` (`null` when all four prices are 0).
- Editor: two number inputs "Koda talk — minutes a day", "Koda writing — questions a day", hint "Empty = no limit · 0 = not in this plan"; empty input sends `null`. Plan card badges: "No talking" / "{n} min talk" / "Unlimited talk", same for questions.

- [ ] **Step 1: Failing tests**: `estimateCost` = (in×inPrice + out×outPrice)/1e6 summed over talk and writing; `null` with no prices; panel renders one row per plan with minutes, questions, tokens and "—" for cost when unpriced. Server: the four settings exist with value 0.
- [ ] **Step 2: Run** `npx vitest run src/components/account/KodaUsagePanel.test.tsx` and the pytest file → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `Admin: set Koda limits per plan and see usage and cost`.

### Task 7: Gate — verify in the running app, then ship on request

- [ ] `npm run lint` (only the known `LibraryPage.test.tsx` error), `npx vitest run`, `docker compose exec -T api ruff check app tests`, full serial pytest.
- [ ] `docker compose restart api` (seed fills plan limits), then in Chrome on localhost:3001 at 390 px and desktop: Admin → Billing shows both fields with Free 0/10, Family 5/50 and the usage panel; as a Free child, voice shows "Talking with Koda comes with a paid plan" + "Type to Koda"; asking 10 questions shows "10 questions left" counting down then the used-up card; with Family talk set to 1 minute, the voice coach says goodbye and the card appears.
- [ ] Partial-commit deploy check (import HEAD's server from a clean worktree), then deploy with `deploy/vps/push-from-mac.sh` and push GitHub **only when the owner says so**.
