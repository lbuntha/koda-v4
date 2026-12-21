# SC9-00 Growth fold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** One pure function answers, for one child over N days: what was practised, what got easier (fixed / remembered) and what's next (with why).

**Architecture:** The review store gains a synced, capped `remembered` list, written when a topic's review step rises. The device and server merges take the union. `growth.ts` folds journal events, the review store and the SC1 recommendation into a `Growth` value. No UI.

**Tech Stack:** TypeScript + Vitest (app), Python + pytest (API).

**Spec:** `docs/superpowers/specs/2026-12-21-sc9-00-growth-fold-design.md`

## Global Constraints
- No coins, XP, credit or plan writes. The only new write is the `remembered` line inside the existing review store.
- Old stores without `remembered` read as `[]`. Cap = 200 (same as `fixed`).
- Previews never count. Events with a different `learnerId` are ignored.

## Review Focus
- A store synced from an older app version (no `remembered` key) must still merge and read. Test this in Tasks 1 and 2.
- A same-day replay at high accuracy must not add a remembered line (Task 1).
- A warm-up `review` step with no due topic must say "warm-up", not "due" (Task 3).
- A tablet shared by two children: the other child's events don't count (Task 3).
- No plan or a completed plan: `next` is `{kind:"none"}` or `{kind:"done"}`, never a throw (Task 3).

---

### Task 1: `remembered` in the review store (device)

**Files:** Modify `src/lib/learning/review.ts`. Test: `src/lib/learning/review.test.ts`.

**Interfaces:** Produces:
- `interface RememberedTopic { conceptKey: string; skillId: string; lessonId: string; step: number; day: string }`
- `ReviewStore.remembered?: RememberedTopic[]`
- `rememberedSince(store, since): RememberedTopic[]`

- [x] Write the failing tests:
  - "a due review passed adds a remembered line": complete on d0, then complete at accuracy 1 on d0+1 → `remembered = [{conceptKey, step:1, day:d0+1, …}]`.
  - "a same-day replay adds none": complete twice on d0 → `remembered` is empty.
  - "merge unions remembered by conceptKey@day, capped 200, sorted by day".
  - "a store without remembered reads as []".
- [x] Run `npx vitest run src/lib/learning/review.test.ts`: the new tests fail.
- [x] Implement:
  - In `onCompleted`, append a line when `current && step > current.step`.
  - `mergeStores` unions `remembered`.
  - `readReview` defaults it to `[]`.
- [x] Run the review tests again, plus `src/lib/todayPlan.test.ts`: all pass.
- [x] Commit.

### Task 2: server merge keeps `remembered`

**Files:** Modify `server/app/services/sync.py` (`merge_review_progress`). Test: `server/tests/test_review_progress_sync.py`.

- [x] Write the failing test `test_remembered_is_a_capped_union`: two lists overlap on one `conceptKey@day`, and the union is sorted by day, capped at `REVIEW_FIXED_CAP`, with junk ignored. Also assert that a doc without the key merges to `remembered == []`.
- [x] Run pytest in the api container: FAIL.
- [x] Implement the same union as `fixed`, keyed by `conceptKey@day`. The returned dict gains `"remembered"`.
- [x] Run the test file plus `server/tests/test_sync*.py`: all pass.
- [x] Commit.

### Task 3: `growth.ts`

**Files:** Create `src/world/city/learning/growth.ts` and `growth.test.ts`.

**Interfaces:**
- Consumes `buildJournal` and `JournalEvent` (journal.ts), `fixedSince`, `rememberedSince` and `dueTopics` (review.ts), and `recommendActivity`'s result type (types.ts).
- Produces:
  ```ts
  type GrowthWhy = "fix" | "due-review" | "warm-up" | "continue" | "new" | "read" | "write" | "color" | "puzzle";
  interface Growth {
    from: string; to: string;
    practised: { lessons: { skillId: string; lessonId: string; rounds: number; minutes: number }[];
                 books: { bookId: string; lessonId: string; pages: number; finished: boolean; minutes: number }[];
                 days: number; minutes: number };
    fixed: FixedMistake[]; remembered: RememberedTopic[];
    next: { kind: "none" } | { kind: "done" } | { kind: "step"; step: PlanStep; why: GrowthWhy };
  }
  growthFor(input: { learner: string; events: (JournalEvent & { learnerId?: string })[]; review: ReviewStore;
                     recommendation?: Recommendation; now?: Date; days: number }): Growth
  ```
  The window is the `days` local days ending today.
- [x] Write the failing tests: no data → empty lists and next none; practised sums rounds and minutes across days per lesson; another learner's events and previews are ignored; fixed and remembered are filtered to the window; a review step whose topic is due → "due-review", not due → "warm-up"; complete → done.
- [x] Run `npx vitest run src/world/city/learning/growth.test.ts`: FAIL.
- [x] Implement it.
- [x] Run the city learning tests and review tests, then lint (`npm run lint`): all pass.
- [x] Commit, then tick SC9-00 in the team plan.
