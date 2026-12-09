# Parent rewards and sharing activity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Koda-set rewards a child saves coins for and a parent gives, plus a child's sharing activity, with an Admin on/off per plan.

**Architecture:** Server-held coins, like `/shop/buy`: an ask spends on the child's `:shop` coinDevice record; a return adds `earned`. Asks live in `reward_asks`, parent overrides in `reward_settings`, Koda's list in deployment rule `shop.rewards`. The hourly `daily-reminders` task also reminds (1 day) and returns (7 days). Sharing activity is a read over `shop_shares`.

**Tech Stack:** FastAPI + Motor (server, pytest), React + TS + vitest (app), en/km i18n JSON.

**Spec:** `docs/superpowers/specs/2026-12-09-parent-rewards-and-sharing-activity-design.md`

## Global Constraints

- Online only; every client call has a deadline (`timeoutMs: 12_000`) and an offline answer.
- en + km strings for every new key, natural Khmer; no yellow; theme tokens and `UI*` primitives; art icons, no emoji.
- `ruff format` named files only; never Prettier on repo files; never `git checkout` tracked files.
- Ask is refused with codes: `rewards_off`, `child_off`, `no_parent`, `no_reward`, `waiting`, `short`.
- Hold = `spent += price`, history `why: "rewardAsk"`; return = `earned += price`, history `why: "rewardBack"`; ref = reward id.
- Remind after 24 h once; return after 7 days. Own rewards ≤ 5, name ≤ 40 chars, price 10–100,000.
- Defaults: `rewards: {free: true, paid: true, list: [cartoon 200, story 150, movie 400, icecream 500]}`.

## Review Focus

1. Two answers at once (Give + Not now, or Not now + time-out) — exactly one wins; coins returned at most once.
2. A price changed after asking — the ask keeps its price; Give spends nothing more, return gives back the asked price.
3. A parent switches the child off with an ask waiting — the ask is returned.
4. A child session calling parent routes (settings, answer) — refused.
5. Admin turns rewards off for the family's plan with asks waiting — child list empty, waiting asks can still be answered or cancelled (coins never stuck).

---

### Task 1: Server rewards — list, ask, cancel, answer, settings

**Files:**
- Create: `server/app/services/rewards.py`, `server/app/routers/rewards.py`, `server/tests/test_rewards.py`
- Modify: `server/app/main.py` (include router), `server/app/indexes.py`, `server/app/push_defaults.py` (kind `family.reward_ask` in `SENDS` + default wording), `server/app/notify_locales/km.json`, `src/components/account/notifyKindArt.ts` (`"family.reward_ask": "kit-gift"` or nearest kit icon)

**Interfaces:**
- Produces (HTTP):
  - `GET /rewards/{learnerId}` (child or parent) → `{enabled: bool, rewards: [{id, name, price, own: bool, koda?: price}], asks: [{id, rewardId, name, price, status, askedAt, answeredAt}]}` — asks: waiting + answered in last 7 days.
  - `POST /rewards/ask {learnerId, rewardId}` (child or parent) → `{ask, key, rev, body}` (body = `:shop` record, for `applyDoc`).
  - `DELETE /rewards/asks/{learnerId}/{askId}` (child or parent) → `{key, rev, body}` cancel = return.
  - `POST /rewards/asks/{learnerId}/{askId} {answer: "give"|"notNow"}` (parent only) → `{ask}`.
  - `GET /rewards/{learnerId}/settings` (parent only) → `{off, hidden, prices, own, koda: [{id,name,price}], week: {earned, given}}`; `PUT` same shape minus `koda`/`week`.
- Service: `list_for(db, family_id, learner) -> dict`, `ask(...)`, `settle(db, family_id, learner, ask_id, status, by) -> dict|None` (conditional `waiting`→status; on `returned` adds earned via `shop._save` loop), `sweep(db, at) -> {"reminded": n, "returned": n}`.

- [ ] **Step 1: Write failing tests** in `server/tests/test_rewards.py` using helpers from `tests.test_coin_ledger` (`family_with_child`, `auth`, `push`, `wallet`, `DAY`):
  - `test_child_sees_koda_rewards_by_default` — 4 defaults, prices as Constraints.
  - `test_ask_holds_coins_and_give_keeps_them_spent` — earned 600; ask cartoon → balance 400, history `rewardAsk -200`; parent give → status given, balance still 400.
  - `test_not_now_returns_coins_once` — notNow → balance 600, `rewardBack +200`; second notNow → 404/409, balance 600.
  - `test_child_cancel_returns_coins`.
  - `test_refusals` — short, waiting (second ask same reward), no_reward, child_off (settings `off: true`), rewards_off (rule `rewards.free: false` for a Free family).
  - `test_parent_overrides` — hide cartoon, price movie 300, own "Swim" 250 → child list reflects; own > 5 → 422.
  - `test_price_change_keeps_asked_price` — ask at 200, parent sets 900, notNow returns 200.
  - `test_switching_child_off_returns_waiting_asks`.
  - `test_child_cannot_answer_or_edit_settings` — 403.
  - `test_ask_notifies_parents` — a `notifications` row kind `family.reward_ask` for the parent user.
- [ ] **Step 2:** `docker compose exec api pytest tests/test_rewards.py -q` → FAIL (404 routes).
- [ ] **Step 3: Implement.** Router reuses `shop._child`-style check (child may act only for self; parent check = `p.learner_id is None`). Plan check: `entitlements.effective_plan` → free when plan id is the free plan. Parent exists: `memberships.for_family` non-empty. Hold/return go through one helper `_move(db, family_id, learner, spent=0, earned=0, entry)` using `shop.records`/`shop._save` compare-and-set (4 tries, else 503). Ask row stores `name` (child's language not needed: store `{en, km}` for Koda rewards, plain string for own). Indexes: `reward_asks` `(learnerId, status)`, partial unique `(learnerId, rewardId)` where `status == "waiting"`; `reward_settings` unique `(familyId, learnerId)`. Notification via `push.wording` + `push.send(to=Recipient(family_id=…), kind="family.reward_ask", path=f"/children/{learner}", tag=f"reward:{learner}")`, placeholders `learner`, `reward`, `coins`.
- [ ] **Step 4:** tests PASS; `ruff check` + `ruff format` on the named files.
- [ ] **Step 5: Commit** "Rewards: a child asks, coins are held, a parent gives or says not now (server)".

### Task 2: Reminder and 7-day return

**Files:** Modify `server/app/services/rewards.py`, `server/app/routers/tasks.py` (first page of `daily-reminders` also runs `rewards.sweep(db, at=at)` into `report["reward-asks"]`); test in `server/tests/test_rewards.py`.

- [ ] **Step 1: Failing tests** `test_sweep_reminds_after_a_day_once` (askedAt −25 h → one notification, `remindedAt` set; second sweep → none) and `test_sweep_returns_after_seven_days` (askedAt −8 d → status returned, coins back).
- [ ] **Step 2:** run → FAIL. **Step 3:** implement `sweep` (reminder reuses kind `family.reward_ask` with tag per ask). **Step 4:** PASS. **Step 5: Commit** "Rewards: remind after a day, return coins after a week".

### Task 3: Sharing activity (server)

**Files:** Modify `server/app/services/shop_shares.py` (store `fromName`, `toName` = learners' `displayName` at create; `activity(db, learner) -> list`), `server/app/routers/shop.py` (`GET /shop/shares/{learner}/activity`); test `server/tests/test_shop_shares.py`.

**Interfaces:** activity item `{id, itemId, discount, direction: "in"|"out", who: str|null, state: "waiting"|"taken"|"stopped"|"ranOut", at}`; last 30 days by `createdAt`, newest first, max 50. State: usedAt → taken; cancelledAt → stopped; createdAt older than LIFETIME → ranOut; else waiting.

- [ ] **Step 1: Failing test** `test_activity_shows_both_sides_with_names_and_states` — Mia shares to Sam (waiting, who "Sam"), Sam takes it → Mia sees taken; Sam sees direction in, who "Mia", taken; a cancelled one → stopped.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** "Shop: sharing activity with names and what happened".

### Task 4: App library

**Files:** Create `src/lib/rewards.ts`, `src/lib/rewards.test.ts`; modify `src/lib/shop.ts` (`ShopConfig.rewards`, defaults, sanitise), `src/lib/shopShares.ts` (`ShopShares.activity(learner)`), `src/lib/shopTestServer.ts` (fake routes for Task 1 + 3), `src/lib/coinHistory.ts` or wherever `coins.why.*` maps (reasons `rewardAsk`, `rewardBack`).

**Interfaces:**
- `ShopConfig.rewards: { free: boolean; paid: boolean; list: KodaReward[] }`, `KodaReward = { id: string; name: { en: string; km: string }; price: number }` (≤ 20, price 10–100,000, id `/^[a-z0-9-]{2,40}$/`).
- `Rewards.load(learner) → Promise<RewardsView | "offline">`, `Rewards.ask(learner, rewardId) → Promise<RewardRefusal | null>` (applies returned doc via `applyDoc`), `Rewards.cancel(learner, askId)`, `Rewards.answer(learner, askId, "give"|"notNow")`, `Rewards.settings(learner)`, `Rewards.saveSettings(learner, s)`; `useRewards(learner)` hook (reloads on `Rewards.subscribe`). `RewardRefusal = "offline"|"failed"|"rewards_off"|"child_off"|"no_parent"|"no_reward"|"waiting"|"short"`.
- `rewardName(name, lang) → string` (km falls back to en).

- [ ] Steps: failing tests (sanitise defaults/limits; ask applies the doc and lowers the balance; refusal codes map; offline → "offline") → implement → PASS → commit "Rewards: app library".

### Task 5: Admin card in Shop Studio

**Files:** Modify `src/components/account/ShopAdminPanel.tsx` (a `UIToggleRow` pair Free / Paid and a rewards list editor under the sharing toggle), test in `src/components/shop/shopStudioPage.test.tsx`.

- [ ] Failing test: toggling Free calls `ShopAPI.update({rewards:{…free:false}})`; adding a reward with en/km/price appears; remove works. Implement with existing `UI*` inputs. PASS. Commit "Shop Studio: parent rewards card".

### Task 6: Child Rewards tab

**Files:** Create `src/components/shop/RewardsTab.tsx`, `src/components/shop/rewardsTab.test.tsx`; modify `ShopPage.tsx` (tabs `shop · rewards · sharing · mine`; rewards tab hidden when `enabled` false).

- [ ] Failing tests: shows rewards with progress; Ask when enough → calls ask, shows "Asked" + Cancel; short → "n to go", no button; answered given → "Your parent said yes!"; offline → message. Implement. PASS. Commit "Shop: Rewards tab for children".

### Task 7: Child Sharing tab and My things marks

**Files:** Create `src/components/shop/SharingTab.tsx`, `sharingTab.test.tsx`; modify `ShopPage.tsx` (My things tile mark from activity).

- [ ] Failing tests: For you (Take it for waiting in; "You took it" for taken in), You shared (state labels with name; null name → "a buddy"); My things tile mark "Gift · Mia". Implement. PASS. Commit "Shop: Sharing tab and marks on pictures".

### Task 8: Parent Rewards card

**Files:** Create `src/components/account/ChildRewardsCard.tsx`, `childRewardsCard.test.tsx`; modify `ChildReportPage.tsx` (card after the first section).

- [ ] Failing tests: waiting ask shows Give / Not now and calls answer; switch hides a reward (saveSettings with hidden); price change; add own (max 5 → button hidden); child switch off. Implement. PASS. Commit "Parents: rewards card on the child's page".

### Task 9: Words, checks, in-app verify

- [ ] en/km keys for everything above (`rewards.*`, `shop.tabRewards`, `shop.tabSharing`, `shop.sharing.*`, `admin.shop.rewards*`, `coins.why.rewardAsk/rewardBack`); `npm run lint`, `npx tsc -b`, scoped vitest for touched files, server tests for rewards + shop.
- [ ] Verify at 390px in the running app (en, km, light, dark): child asks → parent gives → child sees yes; Not now returns coins; Sharing tab; Admin card.
- [ ] Final review (fresh reviewer), fix Critical/Important, commit.
