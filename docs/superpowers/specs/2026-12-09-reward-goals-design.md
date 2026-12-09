# Parent rewards: goals replace coins

Approved by the owner 2026-12-09 ("yes, this is what i want"). Replaces the
coin-ask rule in `2026-12-09-parent-rewards-and-sharing-activity-design.md`;
the sharing activity part of that spec is unchanged.

## Why

Saving coins and asking does not tell a parent what the child did: coins come
from anything. A reward should follow something real, so the parent takes part
in the child's learning. Owner: "No complicated UI/UX or requirements."

## The rule

A child meets a **goal**; Koda tells the parent; the parent taps **Give** and
picks a reward (or **Not now**); the child sees "Your parent gave you …".
No coins move. Coins stay for the shop only.

Four goals (owner's list), each judged on the child's own local day:

| id | Goal | Met when |
|----|------|----------|
| `plan` | Finish today's plan | ticked steps ≥ 70% of the plan's steps (synced `todayPlan`) |
| `time` | Study until time is up | a `daily_limit_reached` event that day |
| `careful` | Few mistakes all day | the day is over, ≥ 20 answers, < 5 wrong answers |
| `days` | 5 days in a row | the day ends a run of practice days that is a multiple of 5 |

Numbers (70, 5 and 20, 5) are Koda admin's (Shop Studio → Parent rewards),
with these defaults. Admin turns each goal on/off and keeps the reward list
(English + Khmer names, no prices) and the Free/paid switches.

A parent, per child: switch a goal off, hide a Koda reward, add up to 5 of
their own rewards, or switch rewards off for the child. Rewards need a parent
account and the internet, as before.

## Coins and pop-ups (owner, same day: "child can get more coins with their effort";
"have a good flow or UI/UX by the system")

- Each goal reached pays the child Koda coins at once, onto the server's
  `:shop` coin record (history `why: "goal"`): plan 20, time 20, careful 30,
  days 50 by default; admin sets each (0–1000).
- Child pop-up, once per device: "Goal reached! +20 coins. We told your
  parent." and later "A reward from your parent: Bedtime story!". Never over an
  open lesson. The app looks again when it comes to the front and every 5 min.
- Parent pop-up, once per device, on opening Koda: "Mia reached a goal",
  "Mia got 50 coins from Koda. Give a reward too?", the rewards to tap,
  "Not this time" and "Later" (Later keeps it on the child's card).

## Behaviour

- One win per child, goal and day (unique index); checked after every sync
  upload (background), when the child's Rewards tab or the parent's card
  loads, and hourly for `careful` (needs the day to be over).
- A win older than 7 days drops off the parent's list unanswered. No reminder,
  no sweep beyond `careful`.
- Parent push: kind `family.reward_ask` (id kept, new wording "{learner}
  reached a goal" / "{goal}. Give a reward?").
- Child's Rewards tab: today's four goals with progress, then the week's gifts.
- Parent card: waiting wins (Give → choose reward, Not now), goal switches,
  reward list (hide / add own / remove own), child switch, "This week: goals
  reached · rewards given".

## Rulings (mine)

- Waiting coin asks: none on the VPS, so the coin-ask code and
  `reward_asks` are dropped without a migration; coin history keeps the
  `rewardAsk`/`rewardBack` labels.
- `careful` is judged only after the day ends, so "whole day" holds; the
  parent hears about it the next day.
- `time` counts only for a child who has a daily limit; with no limit it can
  never be met, and the child's tab hides it.
- Kind and setting ids (`family.reward_ask`, `push.rewardAsk`) are kept to
  avoid migrating stored settings.
