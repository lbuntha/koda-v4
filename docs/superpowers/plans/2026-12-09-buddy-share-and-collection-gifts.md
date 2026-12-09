# Buddy share and collection gifts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Buddies share bought pictures at 25/50/100 % off; finishing a paid-for collection pays an owner-set coin gift revealed by a "tap the box" animation.

**Architecture:** Everything that moves coins stays on the server inside `services/shop.py`'s compare-and-set buy. Shares are server rows (`shop_shares`) keyed by buddy relationship; the buy takes an optional `shareId` and prices from it. The collection gift is written into the same `<learner>:shop` record in the same write, and a claim endpoint pays sets finished without a buy. The app adds a Share sheet, offer labels in the Shop, Shop Studio fields, and a `UIGiftReveal` component.

**Tech Stack:** FastAPI + Motor (server/app), pytest (server/tests), React 19 + TS + Vite, vitest + Testing Library, `motion`, i18n JSON (en, km).

**Spec:** `docs/superpowers/specs/2026-12-09-buddy-share-and-collection-gifts-design.md`. Prototype of the reveal: https://claude.ai/artifact/HXs67mVb5M6hQcATHuWRfr (board 1).

## Global Constraints

- Buying and sharing are online-only; the client never sends a price.
- Coins only from learning and owner gifts: the sharer gets nothing; 100 % gifts never count toward a collection gift.
- Only a picture the child **bought** (history `why:"shop"`, `coins < 0`, `ref` = item) can be shared, and only such pictures count toward completing a collection.
- Discounts are exactly 25, 50 or 100. Price = `floor(price * (100 - discount) / 100)`.
- Shareable kinds: `avatar` and `banner` (kept kinds that are pictures). Not frames, not the freeze.
- Buddies = `buddy_relationships` with `status:"accepted"` and `blockedBy: []`. The app only knows `relationshipId`, never the other learner's id.
- Sharer identity shown to the buddy: nickname + avatarSeed only when the sharer's leaderboard privacy has `sharingEnabled: true` (as `_buddy_out` does); else `null` → app shows "a buddy".
- Limits: 10 open shares per sharer; shares expire 30 days after `createdAt`.
- Gift coins 0–1000 per collection, default 50; paid once per collection per child; history `why:"collectionGift"`, `ref` = collection id.
- Every new string in `en.json` and `km.json`, natural Khmer. No yellow (the coin's gold is the only exception). Theme tokens only (`themeSystem`, `UI*`, `--koda-*`). Gift reveal on a light background.
- Never run Prettier. `ruff format` only the files you touched. Commit only your own files.

## Review Focus

1. A share used after the buddies unblock/remove each other → the buy is refused (`not_buddies`), no coins move. (Task 2 test.)
2. The owner changes the picture's price after a share → the buyer pays the discount off the **current** price. (Task 2 test.)
3. Two devices buy the last picture of a set at once → the gift is paid exactly once. (Task 3 test.)
4. A collection whose pictures are all hidden or deleted → never counts as complete (no gift for an empty set). (Task 3 test.)
5. The buddy is offline when tapping Buy/Take it on an offer → the "You're offline" message, nothing spent, the offer stays. (Task 6 test.)

---

### Task 1: Server — shares (create, list, cancel)

**Files:**
- Create: `server/app/services/shop_shares.py`
- Modify: `server/app/routers/shop.py`, `server/app/indexes.py`, `server/app/services/shop.py` (export `paid_for`)
- Test: `server/tests/test_shop_shares.py`

**Interfaces:**
- Produces (shop.py): `def paid_for(bodies: list[dict], item_id: str) -> bool` — any history entry with `why=="shop"`, `ref==item_id`, `coins < 0`.
- Produces (shop_shares.py):
  - `async def create(db, family_id: str, learner: str, relationship_id: str, item_id: str, discount: int) -> dict` → share row. Refusals via `shop.Refused`: `not_buddies`, `not_yours` (not paid for), `not_shareable` (kind or not for sale), `too_many` (10 open), `sharing_off` (rule `shop.share.enabled is False`), `bad_discount`.
  - `async def offers_for(db, learner: str) -> list[dict]` → open, unexpired shares to `learner` whose relationship is still accepted and unblocked, each `{id, itemId, discount, from: {nickname, avatarSeed}}`.
  - `async def mine(db, learner: str) -> list[dict]` → open shares sent by `learner`, `{id, itemId, discount, relationshipId}`.
  - `async def cancel(db, learner: str, share_id: str) -> bool` (sharer only).
  - Row: `{_id: "shr_<hex20>", fromLearner, fromFamily, toLearner, relationshipId, itemId, discount, createdAt, usedAt: None, cancelledAt: None}`; sending again for the same (from, to, item) replaces `discount` and `createdAt`.
- Router (all under `/shop`, child may act only for themselves like `/shop/buy`):
  - `POST /shop/shares {learnerId, relationshipId, itemId, discount}` → 201 `{id, itemId, discount}`
  - `GET /shop/shares/{learnerId}` → `{offers: [...], mine: [...]}`
  - `DELETE /shop/shares/{learnerId}/{shareId}` → 204

- [ ] **Step 1: Write the failing tests** in `test_shop_shares.py`, reusing `tests.test_buddies.family_with_child/connect` and `tests.test_shop_buy.rich/buy`:
  - `test_a_child_shares_a_bought_picture_with_a_buddy`: Mia buys `art:lab-robot` (collection fixture as in `test_a_collection_picture_uses_its_price`), connects with Sam, `POST /shop/shares` discount 50 → 201; Sam's `GET /shop/shares/{sam}` → one offer `{itemId:"art:lab-robot", discount:50}`; Mia's `mine` lists it.
  - `test_cannot_share_what_you_did_not_buy`: sharing an unowned picture → 409 `not_yours`; a frame → `not_shareable`; discount 30 → 422 or `bad_discount`.
  - `test_only_buddies_and_not_blocked`: no relationship → `not_buddies`; after `POST /leaderboard/buddies/{mia}/{rel}/block` the offer disappears from Sam's list.
  - `test_ten_open_shares_at_most_and_resend_replaces`: 11th → `too_many`; resending same item to same buddy at 100 keeps one row with discount 100.
  - `test_sharing_switch_off`: rule `shop.share.enabled=false` → `sharing_off`.
  - `test_sharer_cancels`: DELETE → offer gone; Sam cannot cancel Mia's share (404).
- [ ] **Step 2: Run** `docker exec -w /srv koda-v4-api-1 python -m pytest -q tests/test_shop_shares.py` — Expected: FAIL (404 routes).
- [ ] **Step 3: Implement** `paid_for`, `shop_shares.py`, the three routes, and an index `shop_shares: (toLearner, usedAt, cancelledAt)` + unique `(fromLearner, toLearner, itemId)` in `indexes.py`. Ownership check reads the sharer's coin records via `shop._records` (family = the sharer's). Identity via `leaderboard_privacy.get` + `learners.by_id` exactly as `_buddy_out`.
- [ ] **Step 4: Run** the same command — Expected: PASS; `ruff check app/services/shop_shares.py app/routers/shop.py`.
- [ ] **Step 5: Commit** `git commit -m "Shop: buddies share bought pictures (server)"` with the attribution line.

### Task 2: Server — buying through a share

**Files:**
- Modify: `server/app/services/shop.py`, `server/app/routers/shop.py`
- Test: `server/tests/test_shop_shares.py`

**Interfaces:**
- Consumes: Task 1 rows and `paid_for`.
- Produces: `async def buy(db, family_id, learner, item_id, share_id: str | None = None) -> dict` — with a share: it must be open, unexpired, `toLearner == learner`, `itemId == item_id`, relationship still accepted and unblocked (else `Refused("not_buddies")` / `Refused("offer_gone")`). Price from the current `find_item` price and the discount. At 100 % the item is recorded with `spent += 0` and history `{coins: 0, why: "gift", ref}`; otherwise `why: "shop"` as today. After the record write succeeds, set the share's `usedAt` (`update_one({_id, usedAt: None})`).
- `BuyIn` gains `share_id: str | None = Field(default=None, alias="shareId", max_length=40)`; `BuyOut` unchanged in this task.

- [ ] **Step 1: Failing tests:** `test_buying_through_a_share_pays_the_discount` (250-coin picture, 50 % → spent 125, share `usedAt` set, a second buy with the same share → `offer_gone`); `test_a_gift_costs_nothing_and_is_not_paid_for` (100 % → `spent` unchanged, history `why:"gift"`, and Sam then cannot share it on: `not_yours`); `test_price_changed_after_sharing` (owner raises collection price to 300 after the share → 150 charged at 50 %); `test_unblocked_buddies_cannot_use_an_old_share` (block, then buy with shareId → `not_buddies`).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** in `buy()` and the router.
- [ ] **Step 4: Run** `pytest -q tests/test_shop_shares.py tests/test_shop_buy.py` — Expected: PASS.
- [ ] **Step 5: Commit** `"Shop: buy at a buddy's discount, gifts cost nothing"`.

### Task 3: Server — collection gift (in the buy, and claim)

**Files:**
- Modify: `server/app/services/shop.py`, `server/app/routers/shop.py`
- Test: `server/tests/test_collection_gift.py`

**Interfaces:**
- Collection rule field: `gift: {"coins": int}` (0 or missing = no gift; clamp 0–1000).
- Produces (shop.py):
  - `async def collection_pictures(db, col: dict) -> list[str]` — art ids in `col["category"]` from `art_images` ∪ live `art_assets`, minus pictures marked hidden in `col["pictures"]`.
  - `def gifts_due(rules_shop: dict, pictures_by_col: dict[str, list[str]], bodies: list[dict]) -> list[dict]` — pure: for each collection with `gift.coins > 0`, not hidden, with ≥1 picture, every picture `paid_for`, and no history entry `why=="collectionGift"`, `ref==col.id` → `{"collection": col.id, "coins": n}`.
  - `buy()` computes gifts due **with the new body** before the write and adds `earned += coins` plus a history entry per gift in the same CAS write; returns `gifts: [...]`.
  - `async def claim_gifts(db, family_id, learner) -> dict` — same CAS loop with no purchase; returns `{key, rev, body, gifts}`; no write when nothing is due.
- Router: `BuyOut` gains `gifts: list[dict] = []`; `POST /shop/gifts/claim {learnerId}` → `{key, rev, body, gifts}`.

- [ ] **Step 1: Failing tests:** `test_finishing_a_set_pays_its_gift_once` (2-picture collection gift 50: first buy `gifts==[]`, second buy `gifts==[{"collection":"c","coins":50}]`, `earned` +50, history `collectionGift`; a claim afterwards → `gifts==[]`); `test_gifted_pictures_do_not_finish_a_set` (one picture via 100 % share → no gift); `test_claim_pays_a_set_finished_before_launch` (owner adds `gift` after the child owns all → claim pays once); `test_two_buys_finishing_at_once_pay_once` (asyncio.gather of last two buys on two devices' worth of coins → total `collectionGift` entries == 1); `test_an_empty_or_hidden_set_never_pays`.
- [ ] **Step 2: Run** `pytest -q tests/test_collection_gift.py` — FAIL.
- [ ] **Step 3: Implement.** `HISTORY_KEPT` trims history: also keep a `gifts` map in the body (`body["gifts"][col_id] = at`) and check that instead of history, so trimming never re-pays. Add `"gifts"` to the `setdefault` fields and to the client `CoinCounter` merge in Task 4.
- [ ] **Step 4: Run** all shop tests — PASS.
- [ ] **Step 5: Commit** `"Shop: a finished collection pays the owner's gift once"`.

### Task 4: App library — shares, gifts, rule fields

**Files:**
- Modify: `src/lib/shop.ts`, `src/lib/coinCounter.ts`
- Create: `src/lib/shopShares.ts`
- Test: `src/lib/shopShares.test.ts`, `src/lib/shop.test.ts`, extend `src/lib/shopTestServer.ts`

**Interfaces:**
- `ShopCollection.gift?: { coins: number }` (sanitised 0–1000; 0 drops it). `ShopConfig.share: { enabled: boolean }` (default `{enabled: true}`).
- `CoinCounter.gifts?: Record<string, string>` merged by union (newest `at`).
- `paidFor(learner: string, itemId: string): boolean` in shop.ts (history `why:"shop"`, `coins<0`, across devices).
- `buyItem(learner, item, shareId?: string): Promise<BuyRefusal | null>` unchanged signature plus `shareId`; on success it calls `GiftInbox.add(gifts)`.
- `shopShares.ts`:
  - `type ShareOffer = { id: string; itemId: string; discount: 25 | 50 | 100; from: { nickname: string | null; avatarSeed: string | null } }`
  - `ShopShares.send(learner, relationshipId, itemId, discount): Promise<ShareRefusal | null>`; `ShopShares.load(learner): Promise<{ offers: ShareOffer[]; mine: MyShare[] } | "offline">`; `ShopShares.cancel(learner, id)`; `useShareOffers(learner)` (loads when online, best offer per item = highest discount).
  - `GiftInbox`: `add(gifts)`, `next(): {collection, coins} | null`, `seen(collection)`, `useNextGift()`; persisted per learner in localStorage (`koda_gift_inbox_v1__<learner>`), plus `claim(learner)` calling `/shop/gifts/claim` and applying the record via `applyDoc`.
  - `sharePrice(price: number, discount: number): number` = `Math.floor(price * (100 - discount) / 100)`.
  - `BuyRefusal` gains `"not_buddies" | "offer_gone"`; `ShareRefusal = "offline" | "failed" | "not_buddies" | "not_yours" | "not_shareable" | "too_many" | "sharing_off"`.

- [ ] **Step 1: Failing tests:** `sharePrice(250,50)===125`, `(99,25)===74`, `(x,100)===0`; `sanitiseCollection` keeps `gift.coins` 50, drops 0, clamps 5000→1000; `paidFor` false for a `why:"gift"` entry; `GiftInbox` returns each gift once and survives reload; `ShopShares.load` returns `"offline"` when `navigator.onLine` is false (via `shopServer.offline`).
- [ ] **Step 2: Run** `npx vitest run src/lib/shop src/lib/shopShares` — FAIL.
- [ ] **Step 3: Implement**, reusing `withFreshToken`, `request`, `applyDoc`, `SyncEngine.flush` as `buyItem` does.
- [ ] **Step 4: Run** — PASS; `npx tsc --noEmit -p .` clean apart from the known `LibraryPage.test.tsx` error.
- [ ] **Step 5: Commit** `"Shop lib: shares, gift inbox, gift and share rule fields"`.

### Task 5: Shop Studio — sharing switch and collection gift

**Files:**
- Modify: `src/components/account/ShopAdminPanel.tsx` (switch beside "Shop open", line ~261), `src/components/account/shopAdmin/CollectionPage.tsx` (gift toggle + coins `NumberField` beside price, line ~116), `en.json`, `km.json` (`admin.shop.*`)
- Test: `src/components/shop/shopStudioPage.test.tsx`

**Interfaces:** `ShopAPI.update({ share: { enabled } })`; `ShopAPI.updateCollection(id, { gift: { coins } | undefined })`.

- [ ] **Step 1: Failing tests:** toggling "Buddy sharing" off sets `ShopAPI.current().share.enabled === false`; turning on "Surprise gift" on a collection shows the coins field with 50 and saves `gift.coins === 50`; typing 80 saves 80; turning it off removes `gift`.
- [ ] **Step 2: Run** `npx vitest run src/components/shop/shopStudioPage` — FAIL.
- [ ] **Step 3: Implement** with `UIToggleRow`/`UIToggle` and `NumberField` (min 0, max 1000). Strings: en "Buddy sharing" / km "ចែករំលែកជាមួយមិត្ត"; en "Surprise gift" / km "កាដូភ្ញាក់ផ្អើល"; en "Coins for finishing the set" / km "កាក់សម្រាប់ប្រមូលបានគ្រប់".
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `"Shop Studio: buddy sharing switch and collection gift"`.

### Task 6: Child screens — Share sheet and offers

**Files:**
- Create: `src/components/shop/ShareSheet.tsx`
- Modify: `src/components/shop/ShopPage.tsx` (Share button on bought avatar/banner cards in My things; offer label + struck price on shop cards; "Offers from buddies" row at top), the Shop entry in `src/components/account/CoinsModal.tsx` (`open-shop` button gets a dot when `useShareOffers` has any), `en.json`, `km.json` (`shop.share.*`)
- Test: `src/components/shop/shareSheet.test.tsx`, extend `shopPage.test.tsx`

**Interfaces:** `ShareSheet({ learner, item, onClose })` — buddy faces from `LeaderboardAPI.buddies(learner)` (avatar via `UIAvatar` seed, name = nickname ?? "a buddy" key), three `UIButton`s 25 % / 50 % / Gift, Send → `ShopShares.send`. No buddies → a line and a button to Friends.

- [ ] **Step 1: Failing tests:** Share button shows only on a `paidFor` picture (not on a gifted one, not on frames); sending 50 % calls `/shop/shares` with `{relationshipId, itemId, discount: 50}` and closes; with an offer of 50 % on a 250 picture the shop card shows "From Mia · 50% off", "250" struck and Buy for 125 sends `shareId`; a 100 % offer shows "Gift from Mia" and "Take it"; offline → "You're offline" text and no coins spent, offer still shown; nickname null → "a buddy".
- [ ] **Step 2: Run** `npx vitest run src/components/shop` — FAIL.
- [ ] **Step 3: Implement** with `UIModal` (sheet on phones), theme buttons, `UIAvatar`. Strings (en / km): "Share" / "ចែករំលែក"; "Share {name} with…" / "ចែករំលែក {name} ជាមួយ…"; "Gift" / "ជូនជាកាដូ"; "Send" / "ផ្ញើ"; "From {name} · {percent}% off" / "ពី {name} · បញ្ចុះ {percent}%"; "Gift from {name}" / "កាដូពី {name}"; "Take it" / "យកវា"; "a buddy" / "មិត្តម្នាក់"; "Offers from buddies" / "ការផ្ដល់ពីមិត្ត"; "No buddies yet" / "មិនទាន់មានមិត្តនៅឡើយ".
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `"Shop: share sheet and buddy offers for children"`.

### Task 7: Gift reveal

**Files:**
- Create: `src/components/ui/UIGiftReveal.tsx` (export from `ui/index.ts`), `src/components/shop/GiftHost.tsx` (mounted once in `App.tsx` beside the coin toast, shows `GiftInbox.useNextGift()`; calls `GiftInbox.claim` when the Shop opens)
- Modify: `en.json`, `km.json` (`gift.*`)
- Test: `src/components/ui/uiGiftReveal.test.tsx`

**Interfaces:** `UIGiftReveal({ isOpen, coins, title, pictures: ShopItem[], onDone })`. Behaviour from prototype board 1: light `--koda-canvas` background, box in Koda violet (#805AD5→#553C9A) with pink ribbon, idle float; taps 1–2 shake (`motion` keyframes) with hint lines; tap 3: lid flies, rays + sparkles, coin count-up to `coins`, the collection's real pictures fan out, "{n} of {n} collected", primary `UIButton` "Great!". `useReducedMotion()` → a still card with the same text. Sounds: `playSound("pop")` per tap, coin sound on reveal.
Strings (en / km): "Collection complete" / "ប្រមូលបានគ្រប់ហើយ"; "A surprise is waiting for you!" / "មានកាដូភ្ញាក់ផ្អើលរង់ចាំអ្នក!"; "Ooh, something is inside…" / "អូ! មានអ្វីមួយនៅខាងក្នុង…"; "Almost! One more tap!" / "ជិតហើយ! ចុចម្តងទៀត!"; "coins for finishing the set" / "កាក់សម្រាប់ប្រមូលបានគ្រប់"; "{done} of {total} collected" / "ប្រមូលបាន {done} ក្នុងចំណោម {total}"; "Great!" / "អស្ចារ្យ!".

- [ ] **Step 1: Failing tests:** three clicks on "Open the gift" reveal "+50"; `onDone` fires on "Great!"; with reduced motion the coins and button show at once; `GiftHost` shows a gift added to `GiftInbox` once and not again after `onDone`.
- [ ] **Step 2: Run** `npx vitest run src/components/ui/uiGiftReveal src/components/shop` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — PASS; then lint `npm run -s lint`.
- [ ] **Step 5: Commit** `"Gift reveal: tap the box"`.

### Task 8: Check in the running app (390 px, en + km, light + dark)

- [ ] Restart the local API (`docker compose restart api`) so the new routes and indexes load.
- [ ] With two local test children who are buddies: Mia buys a picture, shares 50 % with Sam; Sam sees the offer, buys at half price; Mia shares another at Gift; Sam takes it; Sam cannot share it on.
- [ ] Owner sets a gift of 50 on a 2-picture collection; Sam finishes it by buying → the box reveal plays; reopening the Shop does not pay again.
- [ ] Offline: Sam's Buy on an offer → offline message, nothing spent.
- [ ] Full server shop tests and scoped vitest pass; report results. Deploy only when the owner asks.
