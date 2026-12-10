# Buddy share and collection gifts — design

Date: 2026-12-09. Owner decisions from conversation; my calls are marked *(my call)*.

## Why

Coins come from learning and are spent in the shop. The owner wants two more
reasons to care about the shop that stay fair and safe for children aged 6–12:

1. Children who are **buddies** can help each other get pictures cheaper.
2. Finishing a **collection** gives a surprise, with an animation, that the
   owner controls.

Success: a child understands both in two taps, on a 390 px phone, in Khmer or
English, without a parent explaining.

## Goals

- **Buddy share.** A child who owns a shop picture (avatar or banner, kept kinds)
  can share it with one of their buddies at a discount they choose: 25 %, 50 % or
  100 %. The buddy then sees that picture in the Shop at the shared price and can
  buy it. 100 % = a gift ("Take it", costs nothing).
- **Collection gift.** In Shop Studio the owner turns on a gift for a collection
  and sets its coins. When a child owns every picture in that collection, they get
  those coins once, revealed with a gift-box animation.

## Non-goals

- **No stock.** Every item stays available to everyone, always.
- **No selling on.** The sharer keeps their picture; nothing moves between children.
- **No coins to the sharer.** The buyer's coins go to the shop, exactly like a
  normal purchase. Coins only ever come from learning (and owner gifts).
- **No parent approval** for shares or buys. The existing buddy relationship (which
  already needs a parent's sharing consent) is the gate.
- Owner-run timed sales, frames and the streak freeze are not shareable now.

## Anti-goals (a failure even if it works)

- Anything random: no mystery boxes, no chance-based gifts.
- Pressure between children: no "pay me", no countdowns, no ranking of who shared most.
- A share that works offline and later double-spends: buying stays online-only.

## Constraints

- Buying is online-only and decided by the server (`POST /v1/shop/buy`,
  `services/shop.py`): a shared buy is the same call with the price the server
  works out from the share. The client never sends a price.
- Buddies are cross-family relationships in `buddy_relationships`
  (`repos/buddies.py`). Coins are per-family records. A share involves two
  families; the server must check the relationship is accepted and not blocked at
  buy time.
- en + km for every new string, natural Khmer. No yellow. Gradient kit art for
  identity icons. Use existing UI primitives (`UIModal`, `UIButton`, `UIBurst`,
  `motion`).

## Approaches considered

- **A. Sell on (transfer the item).** Rejected by owner: a child could regret it
  or be pressured into it.
- **B. Buddy price, nobody loses anything.** Chosen. The sharer keeps the
  picture; the buddy buys their own copy at the sharer's discount.
- Where the coins go: **to the shop** (chosen) vs to the sharer (would let a child
  farm coins by sharing copies, and move value between families once parent rewards
  exist) vs a split (more rules, small benefit).
- Collection gift trigger: **owner sets gift + coins per collection in advance**
  (chosen, automatic and the same for every child) vs owner approves each completion
  in Admin (a daily chore at 2,000 children) vs ad-hoc owner gifts (later, maybe).

## How it works

### Buddy share

Data *(my call)*: a server collection `shop_shares`, one row per
(sharer, buddy, item): `{_id, fromLearner, toLearner, itemId, discount: 25|50|100,
createdAt, usedAt|null, cancelledAt|null}`. One open share per (from, to, item);
sending again replaces the discount.

Rules:
- The sharer must have **bought** the item with coins (owner 2026-12-09): a
  picture they got from a share, discounted or gift, cannot be shared on. The
  server checks their coin history for a `why: "shop"` entry with that `ref` and
  coins < 0. It must be a kept kind sold in the shop right now.
- The two learners must be accepted, unblocked buddies.
- The buddy must not already own it.
- Price = shop price × (1 − discount), rounded down, minimum 0. At 100 % the buy
  records the item with 0 coins spent and history `why: "gift"`, `ref` = item.
- A share is used once: buying it sets `usedAt`. The sharer can cancel an open
  share.
- If several buddies shared the same item, the buddy sees the biggest discount
  *(my call)*.
- Limits *(my call)*: at most 10 open shares per sharer; a share expires after
  30 days unused.

Endpoints *(my call)*:
- `POST /v1/shop/shares {learnerId, relationshipId, itemId, discount}` (the app only knows the buddy relationship id, never the buddy's learner id)
- `GET /v1/shop/shares/{learner}` → offers to me (with sharer nickname/avatar as
  the leaderboard already exposes it to buddies) and my open shares
- `DELETE /v1/shop/shares/{learnerId}/{shareId}` (sharer only)
- `POST /v1/shop/buy` gains optional `shareId`; the server prices from it.

Screens:
- The buddy learns of an offer from a small dot on the Shop entry and an "Offers
  from buddies" row at the top of the Shop; no push notification *(my call)*.
- The sharer is shown by their buddy nickname and avatar when they share those with
  buddies, otherwise "a buddy" *(my call)*.
- **My things → card → "Share"** (only on pictures the child bought) opens a sheet: the buddy faces (from the
  existing buddy list), three discount buttons (25 % / 50 % / Gift), Send. If the
  child has no buddies, the sheet says so and links to Friends.
- **Shop → card** shows "From Mia · 50 % off" with the old price struck through,
  or "Gift from Mia" with a **Take it** button.
- Online only, same messages as buying ("You're offline").

### Collection gift

- Shop Studio → collection page: a **Surprise gift** switch and a **coins** field
  (default 50 *(my call)*, 0–1000). Stored on the collection in the `shop` rule:
  `gift: {coins: number}`.
- Completing = **owning** every picture the collection sells right now. Owner
  2026-12-10: a buddy's 100 % gift counts too (it was "paid coins only", but a
  gifted picture cannot be bought, so it blocked the set's gift for good). A
  sharer can share only what they paid for, so a gift is never passed on. Hidden pictures
  don't count *(my call)*.
- Paid by the server inside the buy that completes the set: same server record,
  history `why: "collectionGift"`, `ref` = collection id, once per collection per
  child (checked against history). Pictures added later don't pay again *(my call)*.
- The buy response says `gift: {collection, coins}`; the app shows the reveal at
  once. A child who completed a set on another device sees it next time Home opens
  (unseen gifts tracked locally by history ref).
- A set completed without a buy (owned before launch, or the owner hid the last
  missing picture) is paid by `POST /v1/shop/gifts/claim {learnerId}`, which the
  app calls when the Shop opens *(my call)*. Same once-per-collection check.
- Shop Studio also gets a **Buddy sharing** on/off switch in the shop rule
  (`share: {enabled}`) *(my call)*.

Reveal animation: owner picked **"Tap the box"** (prototype board 1,
https://claude.ai/artifact/HXs67mVb5M6hQcATHuWRfr), on a plain light background (owner: no heavy colour behind it). A violet gift box with a pink
bow floats; each of three taps shakes it harder with a line of encouragement; the
third tap sends the lid flying, light rays and sparkles burst, the coins count up,
and the collection's real pictures fan out with "8 of 8 collected", then a
"Great!" button. Built with `motion`; respects reduced-motion (a still card).
Sound: the existing "pop" per tap + coin sound *(my call)*.

## Left to the builder

Component names and file layout; exact animation timings; how the gift box art is
drawn (new `kit-gift` icon); test layout.
