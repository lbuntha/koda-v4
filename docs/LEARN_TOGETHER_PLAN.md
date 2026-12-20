# Learning-tool plan: counting as the kit for every skill

**Goal.** Make Koda a strong learning tool for pre-K to grade 6, starting from the
counting skill and building every technique in the shared skill kit
(`src/skills/kit/`) so any other skill can switch it on. Ideas taken from IXL and
Khan Academy, done the Koda way: interactive (the child does it, not reads it),
offline, personal, and sized to the child's age.

**Rules for every step**

- Built in the kit; counting is the pilot. Other skills change only when switched on.
- Interactive first. Young children tap and hear; older children step through.
- UI/UX by age band: ages 4–7 get big targets (48px+), one thing glowing at a
  time, voice-first, very few words. Grades 3–6 get short written steps they tap
  through, with voice on request.
- Practice mode has none of the help: a child who wants to work alone goes there.
- Personal: each child's help, mistakes and progress are their own (learner
  isolation), and help is remembered (teaching memory).
- Fair credit: an answer after help is "learned with help", never first-try.
  XP and coins are never paid twice.
- Offline: no step needs the internet. English and Khmer from the same keys.
- Wording: clean, short and teacher-like. A few words a line, one idea a line,
  the same words a good teacher would say. No jokes or filler. English and
  Khmer said the way a Cambodian child hears it, not word-for-word.
- Voices: new spoken lines are only listed in the skill's voice lines; the
  owner records them by hand in Voice Studio.
- Each step: tests, a check in the running app at phone width in both languages,
  then the owner verifies before the next step.
- When counting is finished, the method becomes a skill file
  (`.claude/skills/koda-learning-kit/SKILL.md`) used to review every other skill
  the same way: ages per lesson, age-sized UI, wording, together, practice.

## Steps

| # | Step | What the child gets | Status |
|---|---|---|---|
| 1 | **"Let's do it together" engine + Quick Looks** | After a second wrong answer, the same dots stay; the child taps each glowing dot as Koda counts, hears the total, then answers again | Built 2026-12-19 |
| 2 | Together in the other counting activities | Ten-frame (Koda fills five, child fills the rest), number line (hop together), base-10 (bundle ten together), compare (count both groups) | Built 2026-12-19 |
| 3 | Together for grades 3–6 | Written steps tapped through one by one (the older-child version of the same engine) | |
| 4 | Personal help | Teaching memory records whether "together" helped; a child who needs it often gets the hint sooner; objects follow the child's interests; the helped question returns in their review | Built 2026-12-19 |
| 5 | Kind mastery meter + adaptive questions | A meter fills during the lesson (Learning → Getting good → Mastered) without big drops; the next question gets easier or harder for this child | Built 2026-12-19 |
| 6 | "Where do I start?" check | New to a skill: up to 3 short checks (2 questions each, no help) search the path; the child picks "Start here" or the first lesson. Continue + Today's plan follow it; earlier lessons open, not marked done; no XP/coins | Built 2026-12-19 |
| 6b | Worksheet: "Do this one together" | The printed example is worked with a grown-up, then the child does the rest | Built 2026-12-19 |
| 7 | Parent view | Already in the child report: mastery per lesson, "After Koda's help" (now counts together), mistakes coming back for review | Covered 2026-12-19 |
| 8 | Roll out to other skills | Addition and subtraction first, then the rest, each switched on and checked one by one | |

## Age review: every counting lesson

Each lesson's `ageBand` checked against what children of that age can do
(US Common Core, Cambodian Grade 1–2 maths, and the counting learning
trajectory). Ages are when a typical child is ready, not a limit.

| Lesson | Ages now | Fits? | Note |
|---|---|---|---|
| Count the Row | 4–6 | Yes | Counting objects in a line to 6: pre-K / K |
| Count Scattered Objects | 5–6 | Yes | To 8, keeping track: K |
| Comparing Two Groups | 5–6 | Yes | More / same: K |
| Quick Dice Patterns | 4–6 | Yes | Seeing 2–6 at a glance: pre-K / K |
| How Many Dots? (quick dot groups) | 5–6 | Yes | Scattered 3–7, a shorter look: K |
| Two Colours, One Total | 5–6 | Yes | Seeing parts and a total: K / Grade 1 |
| Five and Some More | 5–6 | Yes | Ten-frame, 5 as an anchor: K |
| Making 10 | 5–6 | Yes | Pairs that make 10: K |
| Teen Numbers | 5–6 | Yes | Ten and some ones: K |
| Skip counting by 2s and 5s | 6–8 | Suggest 7–8 | Usually Grade 2 (age 7–8); 6 is early |
| Count by 10s to 100 | 5–7 | Yes | K / Grade 1 |
| Find the Missing Number | 6–7 | Yes | Grade 1 |
| Make a Ten | 6–7 | Yes | Grade 1 |
| Make a Hundred | 7–8 | Yes | Grade 2 |
| Hundreds, Tens and Ones | 7–8 | Yes | Grade 2 |
| Practice rounds | 4–8 | Yes | Follow their activity's lessons |

Only one change suggested (skip counting to 7–8), not made until the owner agrees.

**What the age means for the screen**

| Ages | Together looks like | Words |
|---|---|---|
| 4–6 (Quick Looks, Count, Ten-frame) | Tap one glowing thing at a time; big targets; Koda says each number | One short line at a time, voice first |
| 6–8 (Number line, Base-10) | Do one step together, then the child does the next step | Short written step plus voice |
| Grades 3–6 (other skills) | Tap through short written steps | Clear maths words, voice on request |

## Step 1 detail (built)

- `kit/round/useTogether.ts`: the order, the voice and the credit. The activity
  draws the steps and calls `tap`. A tap on anything but the glowing item does
  nothing. Starting it is `walkthrough` support.
- `SkillRound` prop `together`: on the second miss of one question the card's
  main button becomes "Let's look together" with "Try again myself" beneath.
- Quick Looks (`counting/subitize`): dots held still, 48px, one glowing, counted
  dots keep their number, two colours counted one colour then the other,
  scattered dots left to right; bunched dots are eased apart so each one can be
  tapped. Then "There are 5 dots. Now choose 5." and the child answers.
  The praise says "We counted 5 together!", not "Recognised instantly".
- Words: button "Count together", with "Try on my own" beneath.
- Tests: `counting.together.test.tsx` (offered on the second miss only, order,
  voice, help noted, not in practice).

## Steps 2–5 detail (built 2026-12-19)

- **Kit, shared by every skill:** `useTogether` (order, voice, credit),
  `TogetherCue` + `TOGETHER_RING` (one look everywhere), default wording
  `round.together.*`, `preferInterests` (what the child likes comes up two
  times in three), `roundPace` + `adaptRange` (harder or easier half of the
  lesson's own range; never in a group race), `masteryMeter` + the finish-card
  meter (Learning → Getting good → Mastered, never drops on the child's card,
  no number shown).
- **Counting:** together in Quick Looks, ten-frame (fill, make 10, teen: count
  on from ten), missing number (read the numbers, Koda names the rule, the child
  finds the gap — Koda never says it), compare (each side counted from one,
  then the child chooses), base-10 (tens and hundreds together, ones alone).
  Row, scatter and hops cannot be answered wrong, so they need no together.
- **Personal:** "together" is a teaching method in teaching memory; after it
  has helped a child twice in a lesson, it is offered after the first miss.
  A question that needed it is already in the review list (first-try miss).
- **Voice:** every new line is a fixed sentence listed in counting's voice lines
  for the owner to record in Voice Studio; numbers use the shared voices.

## Steps 6–7 and the skill file (2026-12-19)

- Placement: `lib/learning/placement.ts` (store per learner + per skill on the
  device; binary search) and `components/learn/PlacementCheck.tsx`. The course
  reads it in `isUnlocked`, `satisfiedConcepts` and `resumeLesson`. Not synced
  to other devices yet.
- New-skill checklist: `.claude/skills/koda-learning-kit/SKILL.md`.
