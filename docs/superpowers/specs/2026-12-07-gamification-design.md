# Koda gamification: XP, coins, streak, redeem

Status: proposal for the owner, 2026-12-07. Nothing built yet.

## Why

The owner says the current XP "doesn't work". XP only grows; a child cannot do
anything with it, so after the first week it stops pulling them back. Parents in
Cambodia say their children are "hard to motivate". The launch goal is 2,000
children (grades 1–6, phones, Khmer first). Blooket is the reference the owner
named: it splits *progress* (XP) from *money* (tokens), caps daily earning, and
lets children spend tokens on collectibles.

## Goals

- Give every finished bit of learning something a child can **spend**.
- Give parents a lever: they can turn coins into real rewards they control.
- Bring children back daily without guilt or endless loops.
- Work offline and across devices, the same way XP does today.

## Non-goals

- No game modes that replace lessons (Blooket's Gold Quest etc.). Group play
  stays the existing Rebus rooms and skill races.
- No selling coins for money, ever.

## Anti-goals (would be a failure even if it works)

- Random packs or spins a child "gambles" coins on (loot boxes). Parents would
  not trust it, and luck would outweigh learning.
- Stealing or losing points to other children.
- Coins earned faster by tapping through easy rounds than by learning.
- A broken streak that makes a child feel they lost everything.
- Comparing children by coins (the board stays XP, by age group).

## Prior art: what we take from Blooket and what we don't

| Blooket | Koda |
|---|---|
| XP and tokens are separate | Keep: XP = learning, coins = spending |
| 500 tokens / 300 XP daily cap | Keep: a daily coin cap |
| Daily Wheel (random) | Change: a fixed **daily gift** for the first round of the day |
| Random packs, rarity, sell duplicates | Drop: a **fixed-price shop**, every item shown with its price |
| Weekly shop items | Keep later: a "new this week" shelf |
| 15+ game modes, stealing points | Drop: group play pays coins for correct answers only |

## The four numbers a child sees

1. **XP** (unchanged) – lifetime learning, levels, weekly board. Never spent,
   never goes down.
2. **Coins** (new) – earned by learning, spent in the shop or on parent rewards.
3. **Streak** (exists) – days in a row, with the existing grace day. New: a
   **streak freeze** bought with coins.
4. **Badges** (exist) – milestones. New: each badge also pays a one-time coin prize.

## Earning coins

Rates are owner-editable in Admin → Scoring & XP, next to the XP rates. Starting
values:

| Source | Coins |
|---|---|
| Finished round, 1 / 2 / 3 stars | 3 / 6 / 10 |
| Book read to the end | 10 |
| Trace / colour step finished | 5 |
| Today's plan all done | +20 |
| Daily gift (first finished round of the day) | +5 |
| Streak 3 / 7 / 30 days | +15 / +40 / +150 |
| New badge | +25 |
| Group play: each correct answer | 1 (same cap) |

- **Daily cap: 120 coins** from rounds and books. The plan bonus, streak and
  badge prizes sit outside the cap, so the reward for doing *the plan* is always there.
- **Fair by level, not by age** (decided with the owner 2026-12-07). Coins
  reward effort that fits the child, using the learning grade that already exists:
  - A lesson below the child's learning grade, or one already mastered, pays **half**.
  - A lesson above the child's learning grade (a stretch) pays **+50%**, so trying
    hard pays even with fewer stars.
  - Books pay by length: 1 coin per 2 pages, 5–20 coins (not a flat 10).
  - Older children are never paid more for their age; the cap is the same for all.
  - Shop items are shown by age band (5–7, 8–10, 11–14, 15–18), like sharing.
- Coins are never compared between children, so the same rates are fair even
  though a Grade 1 round and a Grade 6 round differ.
- Coins follow the free plan's daily minutes: when time is up, earning stops with it.

A good day ≈ 60–100 coins. Pricing below is set against that.

## Spending: the shop

The shop is a page in the child's area ("Shop"). It lists items at fixed prices,
and every item is visible before buying. No randomness.

| Item | Price | Notes |
|---|---|---|
| Streak freeze | 50 | Covers one missed day; hold at most 2 |
| Avatar (Koda family and more) | 150–400 | The art already exists in src/assets/avatars |
| Home banner theme | 300 | Reuses the ChildHomeHero theme system |
| Collectible card | 80–200 | "Koda Friends" album, e.g. animals and places of Cambodia; owner makes the art |
| Name colour / frame on the board | 250 | Cosmetic only |

- "My things" shows what the child owns; avatars and themes are used from there.
- Albums give a collection goal (e.g. 12 cards; finishing it pays a badge).
- The admin adds and prices items; art comes from the shared art kit (no emoji, no yellow).

## Spending: parent rewards (the "redeem" that matters most)

- In the family settings, a parent sets up to 10 rewards with a coin price,
  e.g. "30 min cartoon – 200", "Ice cream – 500", "Choose Sunday lunch – 800".
  Koda offers ready-made Khmer/English suggestions so the parent only taps.
- The child sees the rewards in the shop with a progress bar ("You have 140 / 200").
- The child taps **Ask**. The coins are held (not spent yet). The parent gets an
  in-app notification and push: "Dara wants 30 min cartoon (200 coins)".
- The parent taps **Give** (coins spent, the child sees "Your parent said yes!")
  or **Not now** (coins return).
- The parent's weekly email and progress page show coins earned and rewards given.
- A parent can turn coins and rewards off for their child.

## Group play

Rebus rooms and skill races pay 1 coin per correct answer within the daily cap,
plus +5 for everyone who finishes. No stealing, no luck rounds. The room's result
screen shows XP as now; coins appear as a small "+12 coins" for each child.

## Where it shows (phone first)

```
┌──────────────────────────────┐
│ HOME          🪙 340   🔥 6   │  toolbar: coins + streak chips
├──────────────────────────────┤
│  Good morning, Dara  (banner) │
│  Today's plan  ✓✓○  +20 🪙     │  plan shows its coin bonus
│  …                            │
└──────────────────────────────┘
Round end:   ★★☆   +18 XP   +6 🪙   (coin counts up, like XP)
Shop:        [Rewards from Mum] [Avatars] [Themes] [Cards] [Freeze]
```

(The chips use art-kit icons, e.g. kit-coin and kit-flame, not emoji.)

## How it is built (fits what exists)

- **Coin ledger** mirrors `XpLedger`: per-device grow-only counters
  (`coinsEarned`, `coinsSpent`) synced as docs; balance = sum earned − sum spent.
  Works offline. If two offline devices both spend, the balance can go below zero
  after sync; it shows 0 and the next earnings pay it back (rare, and nothing is taken away).
- Earning hooks go where XP is awarded (`awardXp` / `LessonTracker` round end,
  book finish, Trace step, plan done, streak, badge).
- **Shop catalogue and parent rewards** live on the server (family doc + admin
  catalogue), cached for offline viewing. Buying a cosmetic works offline. A
  parent reward request is queued and sent when online.
- Parent approval uses the existing notifications (bell, push, email).
- Admin: Scoring & XP gets a Coins section (rates, cap); a new Shop admin lists items.
- i18n: every label in en + km.

## Phases (each verified in the app before the next)

1. **Coins**: ledger, earning rules, cap, toolbar chip, "+coins" at round end, Admin rates.
2. **Shop**: streak freeze, avatars, banner themes, "My things".
3. **Parent rewards**: parent set-up with suggestions, Ask / Give / Not now, notifications, weekly email line.
4. **Collections + group play**: card albums, coins in Rebus rooms and races, "new this week" shelf.

## Decided by Claude (owner can change)

- Fixed-price shop, no random packs.
- XP stays the board's measure; coins are never ranked.
- Starting rates, the 120 daily cap and the prices above.
- Streak freeze rather than "repair a broken streak".
- Collectible theme (animals and places of Cambodia).

## Open for the owner

- Card art and the item list (owner makes the art, as with voices).
- Whether parent rewards are on the Free plan or paid only.

## Approved 2026-12-07, with one simplification

The owner approved this design and asked for XP, streak and coins to be **one
settings page, simpler**. Admin → Scoring becomes four cards with one Reset:

1. **Stars** – the existing thresholds and star shares (3★ at 90%, 2★ at 60%,
   2★ pays 70%, 1★ pays 40%). XP *and* coins use them.
2. **A finished round pays** – XP per round (existing `xpPerLevel`, 20) beside
   **coins per round (10)**. So coins = coinsPerRound × star share; the separate
   3/6/10 coin rates are dropped. Below grade or mastered ×50%, above grade ×150%
   (coins only), books 1 coin per 2 pages (5–20), daily coin cap 120.
   Trace and colour steps pay like a round (by stars).
3. **Streak** – the existing rule, plus freeze price (50) and hold (2), and
   streak prizes 3/7/30 days → 15/40/150 coins.
4. **Bonus coins** – coins on/off, plan done 20, first round 5, new badge 25,
   group play 1 per correct + 5 for finishing.

Existing XP and streak values are kept as they are.

## Coin wallet (approved 2026-12-07)

**Approaches considered.** (A) a grow-only record per device, like XP; (B) the
server holds the balance; (C) every coin change synced as its own entry. B needs
internet for every round, which breaks offline-first; C is heavy to sync and
easy to double-count. **Picked: A, plus a short history.**

1. **Created automatically.** Every child's wallet exists at 0 with no setup; the
   device's record is written the first time a coin is earned.
2. **Welcome gift.** Admin sets it (`welcomeGift`, 0 or more, default 50). It is
   paid once, with the child's first earning, to new and existing children.
3. **Balance** = Σ earned − Σ spent over every device's record (sync kind
   `coinDevice`, key `<learner>:<device>`, body `{earned, spent, days, paid,
   history}`). Shown never below 0; a short overdraft from two devices spending
   offline is filled by the next earnings.
4. **History.** Each device keeps its last 30 entries ("+10 Addition ★★★").
5. **One earn function** (`lib/coinEarner.ts`) handles every finished round
   (`lesson_completed`, stars ≥ 1, not a preview) and finished book
   (`reading_finished`), the daily cap (counted across devices) and once-only
   bonuses (key in `paid`). Grade fit: the lesson's age band against the
   child's learning grade (age = grade + 5); no grade set → "at".
6. **Server checks.** A learner may only write their own record; a day that
   pays more than the cap allows is clamped.
7. **Seen by** the child and their parent. Never ranked.
8. **Spending** (shop, later) works offline against the balance the device knows.
