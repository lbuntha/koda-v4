# SC9-00 · Growth fold — design

**Approved by the owner 2026-12-21.** This is a short design. Its ticket is in [the team plan](../../KODA_SMART_CITY_TEAM_PLAN.md) (SC9-00).

## Intent
Give every SC9 screen a single answer, for one child over a window of days, to three questions: what did I practise, what got easier, and what's next? SC9-01 (the "why" line), SC9-02 (the reflection card) and SC9-03 (the parent summary) only draw this answer. None of them works it out again.

## Goals
- **Practised:** lessons (rounds, minutes) and books (pages, finished), folded by the existing journal rules.
- **Got easier**, two kinds kept apart:
  - **fixed** (correction): mistakes fixed in the window, from the review store's `fixed` list.
  - **remembered** (retention): topics that moved up the review ladder on a review taken on or after its due day, in the window.
- **Next:** the plan's own next step (SC1 `recommendActivity`), labelled with why. A `review` step is "due" only when the review store has that topic due. Otherwise it is a "warm-up".
- A window setting: today for the child's card, 7 days for the parent.

## Non-goals and anti-goals
- No UI, and no writes apart from the new remembered line.
- No coins, XP or credit.
- No second daily plan.
- No mastery claims: mastery isn't dated.
- Never invent progress. An empty "got easier" stays empty, and SC9-02 shows effort instead.

## Approaches
1. Replay the window's events through the review rules. **Rejected:** the store keeps only current state, so a replay starts from the wrong step and misses or invents "remembered".
2. **Chosen:** record a `remembered` line when the step rises, as `fixed` already does. It's a small, synced, capped list. The device's `mergeStores` and the server's `merge_review_progress` both take the union. Old stores without the field read as empty.
3. Infer from `topic.step > 0` and `lastDay`. **Rejected:** a same-step replay updates `lastDay`, so it would overcount.

## Rules
- One child only. Events that carry another `learnerId` are dropped. Previews never count (the journal rule).
- Same-day replays are not remembered: the existing due-day rule already ensures this.
- Missing or empty data gives an empty answer, never an error.

## Builder's calls
- The file is `src/world/city/learning/growth.ts`.
- `remembered` is capped like `fixed` (200).
- The window ends today and is counted in the child's local days.
