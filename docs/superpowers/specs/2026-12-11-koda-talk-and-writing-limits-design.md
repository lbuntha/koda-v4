# Koda talk and writing limits, per plan — design

2026-12-11 · approved by owner 2026-12-11

## Why

Koda's Gemini bill grows with use, and a family pays $5 a month. Talking (the
live voice coach) costs far more than typing — roughly $0.01–0.04 a minute
against about $0.003 a written question (estimates; to be confirmed from real
usage). The owner wants to decide, per plan, how much talking and how much
writing each child gets a day, and wants children told plainly how much is left
and what happens when it runs out.

The owner sets the numbers. This work makes them settable, enforced, and
visible.

## Goals

- Each plan has two limits, set in Admin → Billing → Edit plan:
  - **Koda talk — minutes per day** (live voice coach)
  - **Koda writing — questions per day** (written Ask Koda)
  - Empty = no limit. **0 = not in this plan.**
- Per child, per day; resets at the child's local midnight. One count across
  all of a family's devices.
- Enforced on the server, so a refresh, a second device or a modified app
  cannot get more.
- Children see how much is left and a clear, kind message when it is used up.
- Admin sees how much talking and writing each plan used and the Gemini tokens
  behind it, so the limits can be set from real cost.

## Non-goals

- Token limits shown to families. Tokens are counted for the owner only.
- Monthly allowances, rollover, or buying extra minutes.
- Changing the price or what else a plan includes.
- Limits on other AI (drawing reading, Studio tools, spoken replies via TTS).

## Anti-goals

- A child cut off mid-word. Koda says goodbye before the line closes.
- A price shown to a child. Children are told to ask their grown-up; only an
  adult who can change the plan sees "See plans".
- A limit a second device can dodge.

## Approaches considered

1. **Two fields on each plan, counted on the server — chosen.** Lives where the
   owner already sets what a plan includes; works for any future plan.
2. Two global numbers (free / paid) in Admin Settings — simpler screen, but
   every paid plan gets the same limit; a school or cheaper plan means rebuilding.
3. Counting on the device — each device gets its own allowance and clearing the
   app resets it; not a real limit. Rejected.

## How it works

### Plan fields

`kodaTalkMinutesPerDay: int | null` and `kodaWritingPerDay: int | null` on each
plan document, in `EDITABLE_PLAN_FIELDS`, shown in the plan editor as two number
boxes with the hint "Empty = no limit · 0 = not included". Starting values (the
owner will change them): **Free 0 minutes (no talking) / 10 questions, Family
5 minutes / 50 questions**, written only when a plan has no value yet.

Written chat and live voice are now governed by these two limits instead of the
`ai.koda` feature. `ai.koda` keeps gating the rest (Gemini spoken replies, which
fall back to the device voice; reading a drawing; painting). Staff are never
limited.

### Server counting (API, Mongo)

Collection `koda_usage`, one document per `(learnerId, localDay)`:
`talkSeconds, writingCount, talkTokensIn/Out, writingTokensIn/Out, familyId,
planId`. Indexed on `(learnerId, localDay)` and `(planId, localDay)`.

Routes, called by the tutor server with the service token plus the caller's own
token (the pattern `/system/settings/{id}/resolve` already uses):

- `POST /v1/koda/usage/writing` — claim one question. Atomically increments if
  under the limit; returns `{allowed, left}`. Refused → `{allowed:false,
  reason:"used_up"|"not_in_plan"}`.
- `POST /v1/koda/usage/talk/start` — returns `{allowed, secondsLeft}`.
- `POST /v1/koda/usage/talk/tick` — adds seconds talked (sent every 15 s and at
  the end, so a crash loses at most 15 s) and tokens.
- `POST /v1/koda/usage/tokens` — tokens for a written answer, after it returns.
- `GET /v1/koda/usage/today` — for the app: minutes and questions left for the
  active child, or `null` for no limit.

The child is the token's `learnerId`; a parent session acting for a child sends
the active learner id, which must belong to the caller's family. `localDay`
comes from the client's timezone offset, clamped to ±14 h of UTC.

If the counter cannot be reached: talk refuses ("Koda can't talk right now —
try again soon"), writing is allowed. Talking is the expensive one.

### Tutor server (`server.ts`)

- `/api/tutor/respond`: claim before calling Gemini; refused → HTTP 429
  `{code:"koda_limit", kind:"writing", reason}`; after the answer, report
  `usageMetadata` tokens.
- `/api/live`: `talk/start` after auth. At `secondsLeft − 15` send Gemini a
  system note to wrap up in one sentence; at 0 send the app
  `{type:"limit_reached", kind:"talk"}` and close. Tick every 15 s with seconds
  connected and the session's token counts.

### App

- Ask Koda and the voice coach read `/koda/usage/today` when opened and show a
  small chip: "1 min of talking left today", "8 questions left today". No chip
  when there is no limit.
- Limit reached or not in plan → one card inside the panel (not a modal over
  it), using shared UI and the same copy in every place:

| Moment | Child sees | Button |
|---|---|---|
| Talk used up, writing left | **That's all the talking for today.** Koda can talk again tomorrow. You can still type to Koda. | Type to Koda |
| Talk used up, no writing left | **That's all for Koda today.** Come back tomorrow — your lessons are all still here. | Okay |
| Writing used up | **You've asked Koda {n} questions today.** Ask more tomorrow! | Okay |
| Talk not in plan (0), writing allowed | **Talking with Koda comes with a paid plan.** You can still type to Koda. | Type to Koda (adult who can buy: also See plans) |
| Nothing in plan | **Koda comes with a paid plan.** Ask your grown-up about it. Your lessons are all still yours. | Okay (adult who can buy: See plans) |
| Koda paused by a grown-up | unchanged | |

- The existing "paid plan" pop-up's hard-coded English lines move into the
  i18n catalogs; all new strings get `en` and `km` keys (Khmer written the way a
  Cambodian child would say it).

### Admin: usage and cost

Admin → Billing gains **Koda use, last 30 days**: per plan — children who used
it, talk minutes, written questions, tokens in/out, and an estimated cost from
two price boxes per kind (USD per 1M tokens in / out), which the owner fills
from Google's pricing page. No cost figure until prices are entered.

## Constraints

- Offline-first does not apply: talk and writing are online-only already.
- Lint strict, `en` + `km` keys for every string, shared UI + theme tokens.
- Deploy via `push-from-mac.sh`; server needs no reseed beyond plan defaults
  being filled in for missing fields.

## Owner's calls (from the conversation)

- Split talk and writing, each with its own limit.
- Limits measured in minutes and questions; tokens behind the scenes.
- The owner sets the numbers in Admin.
- Free may have 0 talk: talking is then offered as a paid-plan feature and the
  child is pointed to typing.

## My calls (check these)

- Per child per day, local midnight reset.
- 0 = not in plan, empty = no limit.
- Starting values Free 0 min / 10 q (owner: "free plan might be zero for voice"), Family 5 min / 50 q.
- Counter down → talk refused, writing allowed.
- 15-second wrap-up warning to Koda before the line closes.
- Cost estimate from prices the owner enters, not hard-coded.

## Left to the builder

Exact component names, index details, how the wrap-up note is phrased to
Gemini, chip placement on a 390 px phone.
