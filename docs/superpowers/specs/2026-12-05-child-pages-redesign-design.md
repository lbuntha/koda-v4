# Child pages redesign — Home, Learn, Collections, Friends

> Status: design, 2026-12-05. Waiting for the owner's approval.
> Source: the owner's mockup (laptop, tablet and phone, "Hi, Thana!").

## Why

The owner wants the child side of Koda to look and work like the mockup: one
friendly Home that says what to do today and how far the child has come, a Learn
page that opens by subject, and two new places — **Collections** (what the child
has earned) and **Friends** (learning with others). Koda's first goal is 2,000
families in Cambodia on phones, grades 1–6, so the phone (390px) is the main
screen and the laptop/tablet follow.

## Goals

- Child Home: greeting, hero picture, Today's Plan, Your Progress ring, Your Strengths.
- Learn: subject chips + big subject tiles that open what already exists.
- Navigation for a child: **Home · Learn · Collections · Friends**, the same four on
  the phone tab bar, the tablet tab bar and the laptop sidebar.
- Collections and Friends are real, working pages.
- Everything uses Koda's theme: `themeSystem`, `UI*` components, semantic tokens,
  `kit/motion.ts`, i18n keys in **en and km**.

## Non-goals

- Parent and admin screens stay as they are (they keep their own nav).
- No new subjects, skills or lessons. No new social rules (privacy stays parent-controlled).
- No server-side progress rollup; numbers come from data the device already has.

## Anti-goals (a failure even if it works)

- A copy of the mockup's colours: **no yellow or orange** (Reading tile, flame,
  Drawing tile become theme tones), **no emoji** (the wave and icons are SVG art).
- A Home that pushes Today's Plan below the first screen on a 390px phone.
- Hand-styled CSS that only looks right in one theme.
- A second Home or Learn kept alongside the old one.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Change the real screens in place, in phases, each checked in the app at 390px | One version of each screen; Home/Learn change for every learner as each phase lands |
| B | New child screen set beside the old one, switched per account | Safe A/B, but two Homes/Learns drift apart — the thing the theme rules prevent |
| C | Clickable HTML mockup first | Adds a step; the owner already drew the design and reviews in the real app |

The owner picked **A** on 2026-12-05.

## Decided by the owner

- Follow the mockup's layout; follow Koda's theme for colour, type and parts.
- **Hero:** one art slot the owner fills later.
- **Friends** is made from Koda's existing friend features.
- **Collections** comes from the Art library.

## Design

### 1. Shell and navigation (child layout only)

- Child nav entries: `home`, `game` (Learn), new `collections`, new `friends`
  (`TabId` + `navRecord` + `MOBILE_TABS` for a learner session; parent/admin
  `MOBILE_TABS` unchanged).
- Header (all sizes): brand, streak pill (rose flame art), XP pill (violet bolt),
  notifications bell, avatar. These already exist in `AppNav`/`UIAppShell`; they are
  restyled, not rebuilt.
- Laptop sidebar: the four entries, a divider, **Koda Family** (only when the
  learner session belongs to a family that a parent manages; opens the existing
  parent gate), and a **profile card** at the bottom (avatar, name, "Grade N",
  opens Profile). Profile leaves the tab list for a child.
- Tablet and phone: bottom tab bar with the four entries (`UITabBar`).

### 2. Home (`Home.tsx`, child branch)

Top to bottom (phone); laptop puts Progress + Strengths in a right column beside
Today's Plan.

```
Hi, Thana!  [wave art]
Grade 1 · Level 17              (phone) / "Keep learning, exploring…" (laptop)
┌──────── home-hero art slot ─────────┐
│ placeholder scene, Koda on the right│
└─────────────────────────────────────┘
Today's Plan            3/4
 ✓ Learn Khmer Letters          ›
 ✓ Count the Row                ›
 ▶ Read a Short Story           ›
 ▶ Draw a Butterfly             ›
Your Progress   (78%) Grade 1 · 24/31 skills
Your Strengths  [Science] [Math] [Reading]
```

- **Hero:** art id `home-hero` in the Art library (category `home`), seeded with a
  plain placeholder (sky, hills, room on the right for Koda). The owner replaces it
  on the Art page; no code change. On a phone it is a short band (~120px) so
  Today's Plan stays on the first screen.
- **Today's Plan:** the existing `TodayPlanCard` data and ticks, restyled as the
  mockup's rows (done = emerald tick, to do = violet play). Tapping a row opens it
  as today.
- **Your Progress:** a ring = lessons with ≥1 star ÷ lessons in the child's grade
  (the grade Home already shows: `gradeForAge(teaching, viewer.age)`, falling back
  to `lessonGrade`; lessons whose grade matches it, from the catalog on the device). Label "Grade N · X/Y lessons". Before the
  first lesson, a warm welcome line instead of "0%".
- **Your Strengths:** the top 3 subjects by stars earned in that subject's lessons
  (subjects from `lib/subjects`; Read and Write count as Reading/Writing from the
  learning log). Hidden until the child has finished lessons in at least two
  subjects. Tapping one opens Learn filtered to it.
- Existing Home extras (study feed card, journal link, starter picks) move:
  the feed to Friends, the rest stay below Strengths in a compact "More" area.

### 3. Learn (`LearnHub.tsx`)

- Chips: **All** + each subject in the admin's subject catalog that has skills the
  child can see + **Reading**, **Writing & Drawing**, and each registered language
  course (e.g. **Khmer**).
- Tiles (2 columns phone, 3 tablet/laptop): picture + name, tone per tile from the
  theme's tones (cyan, indigo, purple, pink, emerald — no amber).
  - A subject tile opens the lesson list filtered to that subject (today's Think view).
  - Reading opens Books; Writing & Drawing opens Trace; a language tile opens its path.
- Subjects get an optional **icon** (art id) and **tone** in the subject catalog
  (`Subject { id, name, icon?, tone? }`), set on the existing Subjects admin page;
  missing values fall back to a kit icon and indigo.
- The Think·Read·Write segment control goes away; the tiles replace it. Deep links
  that use the old categories keep working.

### 4. Collections (new page)

- Built on the existing **badges** system: admin badge rules (`lib/badges`) already
  pick their picture from the Art library (`BADGE_ART_CATEGORY`).
- The page shows every badge rule as a card: earned = full colour + date; not yet =
  soft silhouette + "how to get it" (`badgeRequirement`) + a progress bar.
- Default collectibles: the existing art sets `achievement-critters` and
  `quest-crew` get default badge rules (e.g. first lesson, 3-day streak, 10 lessons,
  100 XP …) so the page is not empty on day one. The owner adds more by drawing art
  and making a rule — both already exist.
- Tapping an earned one opens a big view with a small celebration (motion tokens,
  reduced-motion respected).

### 5. Friends (new page)

- **Play together:** create or join a race room (existing group play / Rebus rooms).
- **This week:** the weekly leaderboard (existing `LeaderboardPage` content,
  compact; the full page stays reachable).
- **Learning near you:** the same-age study feed (`StudyFeedCard`), moved from Home.
- Privacy is unchanged: what shows follows the parent's leaderboard/sharing consent.
  A learner whose parent has sharing off sees Play together and their own row only.

## Phases (each checked in the app at 390px, tablet and laptop)

1. Shell + nav + profile card, and the new Home (hero slot, plan rows, progress ring, strengths).
2. Learn tiles + chips (+ subject icon/tone fields on the Subjects page).
3. Collections (+ default badge rules for the critter and quest-crew art).
4. Friends.

Each phase: scoped tests while building, `tsc`, lint, en + km keys, then the owner
reviews in the running app.

## Left to the builder

- Exact spacing, sizes and breakpoints (from `themeSystem` and `docs/THEME.md`).
- The placeholder hero drawing and the default badge thresholds (owner can change both).
- Which `UI*` primitive draws the ring (reuse an existing progress component if one fits).
