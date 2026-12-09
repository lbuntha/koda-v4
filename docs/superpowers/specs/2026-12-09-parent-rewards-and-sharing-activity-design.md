# Parent rewards and sharing activity — design

Approved in conversation 2026-12-09. Mockups: https://claude.ai/artifact/VYJxtTdeqBcXYbmen6qwKJ

## Why

Parents say children are hard to motivate, and Koda's purpose is parents taking
part in their child's learning. A parent reward turns learning coins into
something real at home ("30 min cartoon"), and every request brings the parent
into Koda. The owner asked for it **simple**: no complicated screens or rules.

## Goals

- Koda admin sets the rewards (English + Khmer name, coin price). Every family
  gets them switched on.
- A parent may override for each child: turn a reward off, change its price, add
  their own. Doing nothing is fine.
- A child saves coins toward a reward (a **goal**, not an achievement), taps Ask;
  the coins are held; a parent taps **Give** or **Not now** (coins come back).
- A child sees their sharing activity: what buddies offered them and what they
  shared, with who and what happened; pictures in My things show a small mark.
- Admin switches parent rewards on/off for Free and for paid plans.

## Non-goals

- Parents giving coins. Coins come only from learning.
- Achievement rewards ("finish 10 lessons"). Maybe later as a second kind.
- Offline asking. Asking, giving and answering need internet (like buying).
- Rankings or showing other children's rewards.

## Anti-goals

- A child's coins stuck forever because a parent never answers.
- A price changing under a child who already asked.
- Screens a parent has to learn: one list with switches, one request card.

## Approaches

A. **Server holds the coins** (picked by the owner: "online only"). Ask spends on
the child's server `:shop` record; Not now / time-out pays them back as earned.
B. Phone holds the coins: works offline but needs rules across two phones.
C. Nothing held, spend at Give: the child can spend the coins while waiting.

## How it works

### Rules (admin)

Deployment rule `shop` gains `rewards`:
`{ free: bool, paid: bool, list: [{ id, name: {en, km}, price }] }`.
Defaults: both on, four starter rewards (30 min cartoon 200, Bedtime story 150,
Pick a movie 400, Ice cream 500). Edited in a **Parent rewards** card in Shop
Studio, under Buddy sharing.

### Family settings (parent)

One doc per child in `reward_settings`: `{ familyId, learnerId, off: bool,
hidden: [rewardId], prices: {rewardId: n}, own: [{id, name, price}] }`.
Own rewards: at most 5, name ≤ 40 characters, price 10–100,000.
`off` hides coins-for-rewards for that child; a held ask is returned.

The child's list = Koda rewards not hidden (parent price if set) + own rewards.

### Asking (child, online)

`POST /rewards/ask {learnerId, rewardId}` is refused when: rewards are off for the
family's plan, the parent switched the child off, the family has no parent
account, the reward is not in the child's list, the child already waits on it,
or the balance is short. Otherwise, in one compare-and-set write on the `:shop`
record: `spent += price`, history `{why: "rewardAsk", ref: rewardId}`; an
`reward_asks` row `{status: "waiting", name, price, askedAt}` keeps the price and
name **as asked**, so a later price change only affects new asks.
The parents get notification kind `family.reward_ask` (bell + push; en + km).

### Answering

- Parent **Give** → status `given`. Coins stay spent.
- Parent **Not now**, child **Cancel**, or **7 days** unanswered → status
  `returned`, `earned += price`, history `{why: "rewardBack"}`.
- Exactly once: the status change is a conditional update from `waiting`; only the
  call that wins pays back.
- After 1 day unanswered, one reminder to the parents (hourly tasks job, which also
  does the 7-day returns).
- The child sees answers from the last 7 days at the top of Rewards
  ("Your parent said yes!" / "Coins are back").

### Child screen

Shop tabs: **Shop · Rewards · Sharing · My things**. Rewards = one card per
reward: icon, name, price, progress bar, and **Ask**, **Asked** (with Cancel), or
"n to go". A line explains that coins come back on Not now.

### Parent screen

On the child's page (`/children/:id`), a **Rewards** card: "Asking now" with
Not now / Give; the list of rewards with a switch and price button each; "+ Add
your own reward"; the child's on/off switch; "This week: n coins earned · n
rewards given".

### Sharing activity

Shares already keep `createdAt`, `usedAt`, `cancelledAt`. Add `fromName` and
`toName` at share time. `GET /shop/shares/{learner}/activity` → last 30 days, both
directions: `{id, itemId, discount, who, direction: "in"|"out", state:
"waiting"|"taken"|"stopped"|"ranOut", at}`. Sharing tab: **For you** (Take it /
"You took it") and **You shared** (Waiting / {name} took it / Stopped / Ran out).
My things tiles show a small mark: "Gift · {name}", "Shared · n", "Waiting".
Old shares without names show "a buddy".

## Copy

All new strings in en + km, natural Khmer; the owner edits wording in
Translations. Koda reward names are content edited in Admin (both languages).

## Left to the builder

Icons for rewards (one generic gift icon, kit art; no emoji), exact layout using
UI primitives and theme tokens, test shapes.
