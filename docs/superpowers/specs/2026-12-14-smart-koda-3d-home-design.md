# Smart Koda + Koda's 3D Home as the child's Home — design

Date: 2026-12-14. Owner approved the approach ("write the plan as your recommendation").

## Why

Koda's 3D Home will replace today's Home page for children. Today Koda's room
suggestions are random (`KodaHomePage.tsx` `quiet.current`); the owner wants
pop-up messages and suggestions to be **smart**: driven by Today's plan, time to
relax, the study schedule, and the parent's preferences and rules. Koda is a
study helper (offline, rule-based — not an AI tutor).

## Goals

1. **Koda's suggestion brain** — one reusable kit tool, `suggest(context)`, that
   picks Koda's next suggestion and its reason from rules in a fixed order. Any
   place (Home, Library, Shop, City) passes what it can offer; Home first.
2. **Koda's 3D Home is the child's Home tab**, behind an Admin switch (off by
   default), with a "Plain view" button that keeps today's Home one tap away.

## Non-goals

- No AI / Gemini / TTS. No new server endpoint (only one Admin setting row).
- No change to parent screens, the schedule/preferences settings themselves,
  or how Today's plan is built.
- Moving every Home card into the room (welcome-back, rewards, picks, coins chip)
  is the next plan, not this one.

## Anti-goals (a failure even if it works)

- Koda nags: the same suggestion twice running, a "Not now" ignored, more than a
  few bubbles a visit.
- A child on a weak phone gets a blank or slow Home.
- A child sees a study suggestion when their time is up or outside allowed hours.

## Constraints

- Starts **after the other session commits its 32 files** (schedule, preferences,
  interests): this work reads `childSettings.ts` (`studyDay`, `reminderHour`,
  `schoolShift`, `goals`), `interests.ts`, and edits `App.tsx`, `en.json`,
  `km.json`, `PlanPanel.tsx`, which that work also changes.
- English + natural Khmer for every string. No yellow, no emoji. Phone first (390 px).
- Kit code takes data in; no Home-only assumptions (owner rule: activities are
  reused by Shop, Library…).
- Offline: everything local.

## Approaches considered

- **A. Rules ladder in a pure kit function (chosen).** Ordered rules over a
  plain context object; the place supplies offers. Testable, offline, reusable,
  explainable ("why" per suggestion).
- B. Score every option and pick the top. Flexible but hard to predict or explain
  to parents; tuning weights is guesswork. Rejected.
- C. Ask an LLM. Costs money, needs internet, violates "offline guide, not an AI
  tutor". Rejected.

## The brain

Context (all plain data): now, minutes left (or none), today's closing hour,
time-up flags, plan progress (total, done, fixes waiting), minutes studied since
the last break, the child's study hour, interests, practice goals, and visit
memory (last suggestion, suggestions shown this visit, "Not now" times).

Needs, first match wins:

| # | Need (`why`) | When |
|---|---|---|
| 1 | `timesUp` | day's minutes spent or outside allowed hours — only rest/bed offers, message names when Koda opens again |
| 2 | `finishSoon` | ≤ 5 min left and plan not done |
| 3 | `fixMistakes` | plan has fix steps not done |
| 4 | `rest` | studied ≥ 15 min since the last break |
| 5 | `studyTime` | plan not done and the hour is at/after the study hour (or no study hour) |
| 6 | `bedtime` | evening (≥ 18:00) and within 1 h of today's closing hour |
| 7 | `interest` | plan done; an offer matches an interest or practice goal |
| 8 | `fun` | anything light the place offers, rotating |

Anti-nag: a need declined with "Not now" is skipped for 10 minutes; never the
same need+offer twice running; at most 4 bubbles a visit (`timesUp` excepted).

Study hour: the parent's `reminderHour` for today (`studyDay`), else from school
shift — morning school → 14:00, afternoon school → 08:00, full day → 17:00,
flexible/unset → none.

Each place maps needs to its offers. Home: plan → desk/Today's plan; rest →
play mat; bedtime/timesUp → bed; interest → shelf or out to the Library; fun →
wardrobe, characters, outside. The bubble text is per need, with values
(minutes, mistakes, next step title, topic, hour).

When the bubble shows: on arriving in the room (after ~1.5 s, so the first
screen offers one clear thing) and after Koda has stood quietly, as today.

## The 3D Home switch

- Admin › System: `world.home3d` (bool, default **off**), group "Koda World".
- On: a signed-in **child** (not a parent, not staff) whose device can draw
  WebGL2 gets `KodaHomePage` on the Home tab. A "Plain view" glass button in the
  room switches to today's Home for that device; plain Home shows a "Koda's room"
  button back. The choice is kept per learner per device.
- Off, no WebGL2, or plain view chosen: today's Home, unchanged.

## Left to the builder

Exact Khmer wording (natural, child-voiced — owner reviews), bubble timing
tweaks, and icons for the Plain view / Koda's room buttons.
