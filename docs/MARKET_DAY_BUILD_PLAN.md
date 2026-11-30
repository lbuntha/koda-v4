# Market Day — build plan

> Status: **built 2026-12-01 (draft, uncommitted).** As built, it differs from the plan below:
> **two currencies** (riel ៛ and dollars $) and **34 lessons**: 29 teaching over 7 stops plus 5 practice.
>
> **As built: two currencies.**
> - Every round alternates ៛ and $ question by question. The maths is one core in "steps": a riel step is
>   100 ៛, a dollar step is $1, and the notes in steps are 1/5/10/20/50/100 for both
>   (`internal/money.ts`, which replaced the planned `riel.ts`).
> - Riel notes are drawn in six colours; dollar notes are greens. All notes are drawn in code with real-text amounts.
> - **Stop 7 "Dollars and Riel"** at $1 = 4,000 ៛: `dollars-to-riel` (convert both ways), `pay-a-dollar`
>   (riel change from $1), `dollars-and-riel-together` (a mixed basket totalled in riel), plus `practice-dollars-and-riel`.
> - Manifest `requires` is `counter` only. Every other gate is inside the skill, so nothing is locked behind another skill.
> - Units u184–u191: one unit per stop, with the practice unit last.
> - Voice: `voice.json` lists only the 8 fixed prompts. Prompts with a price are spoken by the device voice,
>   because the numbers change every play. The owner records the clips in Voice Studio.
> - Files: `internal/{money,items,questions,hints,i18n}.ts`, `activities/{MarketDay,parts}.tsx`, 18 SVGs in `assets/`,
>   and 4 test files.

## Release scope

- **ID / name / ages:** `market-day` / **Market Day** / ages 5–9, Cambodian Grades 1–3.
  One journey path (not graded — see §Open decisions 1).
- **Tagline:** "Shop, pay and get your change."
- **Learner outcome:** the child names riel notes, pays an exact price, reads and compares
  prices, adds a basket, works out change from 1,000 to 10,000 ៛ and plans what a wallet
  can buy.
- **Why a new skill:** nothing teaches money. Riel only appears inside Reverse Math
  `money` stories; `measurement/internal/story.ts` says money "is its own skill".
- **Prerequisites (manifest `requires`):** `counter`, `skip-counter`, `place-value-builder`,
  `comparer`, `base-ten-adder`, `hundreds-adder`, `missing-addend` — all exist today.
  Lessons 1–3 need only `counter`, so a new five-year-old can start on day one.
- **Notes used:** 100, 500, 1,000, 2,000, 5,000, 10,000 ៛, drawn as flat coloured notes
  with the amount. Never copies of real banknotes. Every price is a multiple of 100 ៛.
- **Random and comprehensive:** every lesson is a spec; a seeded generator makes fresh
  prices, wallets and baskets each play (§Generator).
- **Deferred:** coins, $ / £ regions, decimals, percent discounts.
- **Reference skill: Reverse Math.** Copy its shape file for file:
  `src/skills/reverse-math/index.ts` (registration + voice), `activities/ReverseMath.tsx`
  (`useSkillRound` → `<SkillRound>`, seeded `buildQuestion`, `locked = !!round.feedback`,
  sound/haptics helpers, in-skill number pad), `internal/chain.ts` + its test (generator
  rules, every lesson spec × 200).

## UI/UX — the current skill chrome, nothing new

Every Market Day screen is a normal Koda skill round. The skill draws **only the play
area**; everything around it is the kit, exactly as Reverse Math and Counting look today
(checked in the app at 390 px on 2026-11-30).

```
┌──────────────────────────────────────┐
│ [icon] Count the Notes        🔈  ✕  │  SkillRoundTopBar: lesson icon, title,
│        Lesson 4                       │  "Lesson N", sound, exit
│ ███████░░░░░░░░░░░░░░░░░░░░░    1/6  │  progress + question count
│                                      │
│ Count the 500 ៛ notes. How much?     │  prompt (bold)
│ (🔈) (💡 Hint)                        │  read-aloud + Hint pills
│ ┌ KODA IS HELPING            1/3 ┐   │  SkillHint panel (in place, not a sheet)
│ │ Count by the note: 500, 1,000…  │   │
│ └─────────────────────── GOT IT ─┘   │
│ ┌──────────────────────────────────┐ │
│ │  scene card: sky → mint, rounded │ │  ← the only part Market Day draws
│ │  stall, items, tray, wallet …    │ │
│ └──────────────────────────────────┘ │
│        [ Pay ]  (indigo main button) │
└──────────────────────────────────────┘
```

| Need | Use (already built) | Not this (mock only) |
|---|---|---|
| Top bar, progress, exit, sound | `SkillRound` → `SkillRoundTopBar` | mock's custom header |
| Prompt + read-aloud | `prompt`, `onReadAloud` props | mock's prompt bar |
| Hints | `hints` from `composeHints` → `SkillHint` panel ("Koda is helping", n/3) | mock's floating hint sheet |
| Right / wrong reaction | `round.answer()` → `UIAnswerFlash` + recorded praise (2.3 s) | mock's toast |
| Start over | `onStartOver` prop | mock's own button |
| Lesson intro | `HowToPlay` from `play.stepByStep` / `kidTip` | mock's intro sheet |
| End of round | `RoundCompleteModal` (XP, first-try count, log) | mock's done card + confetti |
| Practice | `isPractice`, `PracticeStepHeader` | — |
| Path / stops | course units on the Learn path | mock's stop page |
| Grown-ups | existing parent progress | mock's grown-ups screen |

Play-area rules (SKILL_DEVELOPMENT.md §4–5):
- `themeSystem`, shared `UI*` primitives, semantic tokens (`bg-surface`, `text-ink`,
  `border-line`). Choice buttons use `themeSystem.button("secondary", "choice")`; the main
  action uses Reverse Math's `mainButton` style. Light and dark both checked.
- **Tap source, then destination.** Real `<button>`s, 44 px minimum, labelled
  (`aria-label` "Add 500 riel", "Take back 500 riel").
- Fits 360 × 640 with no page scroll. Sizes live in one `internal/layout.ts`.
- `iconTone` from the closed set: **emerald** (market). No yellow anywhere.
- Colour is never the only cue: every note shows its amount.

### What the child does in each engine

| Engine | Play area | Child taps | Main button |
|---|---|---|---|
| `pay` | item + price tag · tray with running total · wallet notes | wallet note → tray; tray note → back | **Pay** (or **Give change** in `change-build`) |
| `notes` | notes on a table | a note (`name`), notes in order (`order`), each note in a pile (`count`) then a total card | — (choice cards) |
| `stall` | 2–4 items with tags; wallet shown as notes or a number | items (one, in order, or several) | **Done** for `budget` / `budget-pair` |
| `till` | basket / receipt / count-up strip / saving jar | strip boxes, "save one day", then a choice card or the number pad | **Check** on pad lessons |

## Animation — kit motion only

`SPRING` (`tap`, `enter`, `settle`, `celebrate`), `stagger()`, `idleFloat()` and
`useMotionOK()` from `src/skills/kit/motion.ts`, the same as Reverse Math. No CSS
keyframes of our own. With reduced motion, things appear in place.

| Moment | Motion |
|---|---|
| Question arrives | items and tags enter, staggered (`enter` + `stagger`) |
| Note to tray | short arc from its wallet slot, lands (`tap` → `settle`); tray total counts (~250 ms) |
| Note back | returns to its wallet slot (`settle`) |
| Right Pay | tray slides to the shopkeeper; item hops into the basket (`celebrate`) — then the kit's flash |
| Wrong | the tapped thing wiggles once (`tap`); the question stays |
| Count-up strip / saving jar | each box fills, each note drops in (`settle` + `stagger`) |
| Idle | the item floats 4 px (`idleFloat`), never while the child is counting |

Input is never blocked by an animation: positions come from state, so fast taps all land.

### Feels like a real market (the Explore mock's "poke it and it reacts")

The play area is a little stall, not a worksheet. Every touch gets a reaction, all with
the same four springs so it stays calm:

| Real-market moment | What the child sees and hears |
|---|---|
| Arriving at the stall | the awning drops in, the items roll onto the table one by one, and price tags swing once and settle |
| Touching an item (any time) | it wiggles, says its name ("Mango"), and its tag lifts so the price is easy to read — like picking fruit up to look at it |
| Taking a note out of the wallet | the wallet flap opens; the note slides out with a soft paper sound (`koda.sound` "pop") |
| Paying | the notes slide across the counter to the shopkeeper's hand; the till drawer opens with a small "ka-ching" (success sound); the item drops into the child's bag with a bounce |
| Getting change | change notes slide back one by one, each landing in the wallet with a soft tap |
| Basket / receipt | items drop into the basket as they're added; the receipt prints line by line |
| Saving jar | each day a note drops in and the jar fills up; when there's enough, the item on the shelf glows and hops |
| Stop check passed | the stall lights come on (string lights along the awning), then the kit's round-complete card |
| Wrong answer | the shopkeeper tilts its head and the tapped item wiggles; nothing turns red and nothing is taken away |

Sounds use the existing `koda.sound` set (pop / success / error) and respect the sound and
haptics switches; no new audio files. All "hop", "slide" and "drop" moves are `motion`
transforms (no layout jumps), and every one is skipped under reduced motion.

## Generator (`internal/riel.ts`)

```ts
export const NOTES = [100, 500, 1000, 2000, 5000, 10000] as const;
export function price(spec: PriceSpec, rand: () => number): number;
export function fewestNotes(amount: number, notes?: readonly number[]): number[];
export function canPay(amount: number, wallet: number[]): boolean;
export function wallet(price: number, mode: PayMode, rand: () => number): number[];
export function basket(spec: BasketSpec, rand: () => number): Item[];
export function lookAlike(price: number, rand: () => number): number;   // 1,500 ↔ 5,100
export function classifyPay(price: number, tray: number[], mode: PayMode): PayError;
export function buildQuestion(setup: Setup, index: number, seed: number, seen: Set<string>): MarketQuestion;
```

Rules (each one gets a test, as in `reverse-math.chain.test.ts`):

1. Every amount is a positive multiple of 100; totals ≤ 10,000 ៛ (change: paid ≤ 10,000).
2. Every pay question is payable from its wallet, and the wallet has spare notes.
3. `fewest` is judged against `fewestNotes()` restricted to that wallet.
4. `budget-pair` always has a valid pair and a tempting pair over by ≤ 500 ៛.
5. `deal` never ties; a receipt has 0 or 1 wrong line, off by 100–1,000 ៛.
6. Distractors look like the answer: same size and style, look-alike digits.
7. Round-local `seen` set; repeat rather than hang. `seededRandom(lessonId + roundNonce)`.
8. Every lesson spec builds 200 questions with no throw; every answer is checked against
   an independent calculation, not the generator's own.

### Mistakes Koda recognises → hint

| `errorKind` | The child… | Contextual rung |
|---|---|---|
| `short` | paid too little | "You still need 300 ៛." (live tray total) |
| `over` | paid too much | "Too much. Take 200 ៛ back." |
| `not_fewest` | right total, too many notes | "Right money! Can one note do the job of these two?" |
| `same_way` | second payment repeats the first | "Try different notes this time." |
| `added_not_subtracted` | change = paid + price | "Change is what's left. Count up from the price." |
| `off_by_100` | ±100 | "So close. Count the hundreds again." |

Ladder per mode (not one shared ladder — §0.1): `kidTip` → contextual → worked. Pay is an
action task, so its worked rung shows a full payment. Choice tasks stop short of naming
the card: the worked rung spells out thousands and hundreds. `composeHints` from
`kit/round/hints.ts`; all rule-based and offline. `market-day.hints.test.ts` checks the
four failure patterns from §0.1 for every mode.

## Lesson map — 26 teaching + 4 practice = 30 lessons

Stages follow CPA: **C** concrete, **P** pictures, **A** numbers only. 6 questions per
teaching round, 10 per practice round. The last lesson of each stop is the **stop check**.
conceptKeys are new and start with `money-`.

### Stop 1 — Riel Stall (ages 5–7)

| # | id | Engine · mode | Stage | Numbers / rules | conceptKey | Requires |
|---|---|---|---|---|---|---|
| 1 | `meet-the-notes` | notes · name | C | 100 / 500 / 1,000, 3 choices | money-note-reader | counter |
| 2 | `bigger-notes` | notes · name | C | all 6 notes, 4 choices | money-note-reader | money-note-reader |
| 3 | `which-note-is-worth-more` | notes · order | C | 3–4 notes · **stop check** | money-value-orderer | money-note-reader |
| 4 | `count-the-notes` | notes · count | C | 2–10 of one note, ≤ 10,000 | money-skip-counter | skip-counter, money-note-reader |

### Stop 2 — Fruit Stall (ages 5–8)

| # | id | Engine · mode | Stage | Numbers / rules | conceptKey | Requires |
|---|---|---|---|---|---|---|
| 5 | `pay-with-one-kind` | pay · single | C | ≤ 1,000, one note type | money-exact-payer | money-skip-counter |
| 6 | `pay-with-mixed-notes` | pay · mixed | C | ≤ 2,000, wallet 100 / 500 / 1,000 | money-exact-payer | money-exact-payer |
| 7 | `fewest-notes` | pay · fewest | C | ≤ 5,000 | money-fewest-notes | money-exact-payer |
| 8 | `two-ways-to-pay` | pay · two-ways | C | ≤ 5,000, second set differs | money-equivalent-payments | money-exact-payer |
| 9 | `big-shopping` | pay · mixed | P | 2,000–10,000, drawn stacks · **stop check** | money-exact-payer | place-value-builder, money-fewest-notes |

### Stop 3 — Price Tags (ages 6–8)

| # | id | Engine · mode | Stage | Numbers / rules | conceptKey | Requires |
|---|---|---|---|---|---|---|
| 10 | `read-the-price-tag` | stall · read | P | look-alike tags | money-price-reader | money-note-reader |
| 11 | `which-costs-more` | stall · compare | P | "more" / "less" mixed | money-price-comparer | comparer, money-price-reader |
| 12 | `cheapest-to-dearest` | stall · order | P | some share the thousands digit | money-price-orderer | money-price-comparer |
| 13 | `do-i-have-enough` | stall · enough | A | wallet as a number · **stop check** | money-enough-checker | money-price-comparer |

### Stop 4 — Shopping Basket (ages 6–9)

| # | id | Engine · mode | Stage | Numbers / rules | conceptKey | Requires |
|---|---|---|---|---|---|---|
| 14 | `two-small-items` | till · total | C | 2 prices ≤ 1,000, shown as notes | money-total-adder | money-exact-payer, base-ten-adder |
| 15 | `two-bigger-items` | till · total | P | ≤ 10,000, bar model | money-total-adder | money-total-adder, hundreds-adder |
| 16 | `basket-of-three` | till · total | P | 3 prices, drawn basket | money-total-adder | money-total-adder |
| 17 | `about-how-much` | till · estimate | A | nearest 1,000, 3 choices | money-total-estimator | money-total-adder |
| 18 | `check-the-receipt` | till · check | A | 3–4 lines · **stop check** | money-receipt-checker | money-total-adder |

### Stop 5 — Change Counter (ages 6–9)

| # | id | Engine · mode | Stage | Numbers / rules | conceptKey | Requires |
|---|---|---|---|---|---|---|
| 19 | `build-the-change` | pay · change-build | C | paid 1,000 | money-change-maker | money-total-adder, missing-addend |
| 20 | `count-up-to-change` | till · change | P | paid 2,000, strip of 100 ៛ boxes | money-change-finder | money-change-maker |
| 21 | `change-from-big-notes` | till · change | A | paid 5,000 / 10,000, number pad | money-change-finder | money-change-finder |
| 22 | `is-the-change-right` | till · check-change | A | yes / no, then the amount · **stop check** | money-change-checker | money-change-finder |

### Stop 6 — Budget Day (ages 7–9)

| # | id | Engine · mode | Stage | Numbers / rules | conceptKey | Requires |
|---|---|---|---|---|---|---|
| 23 | `what-can-i-buy` | stall · budget | C | wallet as notes, 4 items | money-budget-picker | money-enough-checker |
| 24 | `two-things-in-budget` | stall · budget-pair | P | a valid pair always exists | money-budget-planner | money-budget-picker, money-total-adder |
| 25 | `saving-up` | till · save | P | jar fills 500 / 1,000 a day | money-saver | money-skip-counter, money-total-adder |
| 26 | `best-deal` | stall · deal | A | "2 for 1,500" vs "800 each" · **stop check** | money-deal-comparer | money-total-adder, money-price-comparer |

### Practice (own unit, after all teaching units — §8)

| # | id | Mix | conceptKey |
|---|---|---|---|
| 27 | `practice-paying` | pay: single / mixed / fewest | money-exact-payer |
| 28 | `practice-prices` | stall: read / compare / order / enough | money-price-comparer |
| 29 | `practice-totals` | till: total / estimate | money-total-adder |
| 30 | `practice-change` | till: change / save | money-change-finder |

**Course:** units 184–189 (one per stop) + unit 190 (practice), appended to
`src/curriculum/course.json`. Unit icons are skill art ids, never emoji.

## Art — clean flat SVG, one style

All art is SVG in `src/skills/market-day/assets/` (flat folder — §9), registered with
`registerSkillArt` like Counting, ids `market-day-<name>`. No Blender, no WebP, no
registrar or precache changes.

Style rules (Counting's `assets/*.svg` is the reference):
- `viewBox="0 0 128 128"`, centred, same visual size for every item.
- Simple shapes, at most 2–3 soft gradients per item, one soft ground shadow.
- No text inside item art; no strokes thinner than 2 at 128; reads clearly at 48 px.
- No yellow fills that carry meaning; no emoji; no real brands or banknote designs.
- Passes the app's sanitiser (`src/assets/svg/README.md`); every gradient id prefixed
  `md<Item>` so two items on one screen never clash.
- A test renders every asset id and checks the viewBox and id prefix.

| Group | Files | Notes |
|---|---|---|
| Market items | ~20: `mango`, `bananas`, `fish`, `coconut`, `cake`, `rice`, `eggs`, `water`, `noodles`, `notebook`, `pencil`, `ball`, `kite`, `bread`, `corn`, `milk`, `soap`, `sandals`, `hat`, `orange` | the eight from the mock first |
| Icons | `stall`, `basket`, `till`, `jar`, `wallet`, `tag` | unit + lesson icons |
| Notes | none — drawn in code (`parts/Note.tsx`) | colour block, white inset border, amount large |

Note colours (no yellow): 100 sky, 500 orange, 1,000 indigo, 2,000 brown, 5,000 teal,
10,000 pink — each with its amount printed.

## Voice — requirements

The audience starts at 5, so this is a **speaks-prompts** skill (§0.1): `voice.json`
keeps `speaksPrompts` on, `useSkillRound({ intro: copy.audioPrompt })`.

| What is spoken | Where it comes from | Recorded? |
|---|---|---|
| Lesson intro (`play.audioPrompt`) | `lessons.json` (collected automatically) | yes — 30 lines |
| Fixed prompt per mode ("Pay for the mango.", "Tap from cheapest to dearest.") | `voice.json` `prompts`, word-for-word `locales/en.json` | yes — ~20 lines |
| Amounts ("1,500 riel") | `voice.json` `templates` over the 100-step values 100–10,000 the generator can make, plus "riel" | yes — check `src/voice/common/` first, record only what's missing |
| Refusals ("Put some notes in the tray first.") | `voice.json` `phrases` | yes — ~6 lines |
| Praise / not-quite | common pack | no — already recorded |
| Hints, generated item names in prompts | live speech | no |

All speech goes through `koda.speech.say()`, gated on `audio_speech` (§9). Prompts with
a generated price are spoken as fixed prompt + recorded amount, so nothing needs live TTS
in the C and P lessons.

**Khmer:** every line has its twin in `locales/km.json` (same key). Khmer clips are
server rows made in **Voice Studio → Market Day → Voice tab**; `declared.ts` pairs them
automatically, so no per-skill voice code. **The owner makes all clips** (English and
Khmer) with "Make all missing" and approves them; Claude never calls a TTS provider.

**Gate:** `npm run voice:plan -- --skill market-day` lists every line with 0 unexpected
(dry run, free), and Voice Studio shows 0 untranslated Khmer lines.

## Scripts — what runs when

| When | Command | What it proves |
|---|---|---|
| While building | `npx vitest run src/skills/market-day` | skill tests only (~30 s) |
| Every phase gate | `npm run lint` · `npm test` · `npm run build` | strict types, whole suite, bundle |
| After lesson changes | `npm run skills:seed` then `docker compose restart api` | server knows the skill (else publish 404s / blank art) |
| Before voice | `npm run voice:plan -- --skill market-day` | the line list is complete; nothing billed |
| Owner records English | `npm run voice:record -- --skill market-day --provider openai --voice marin` | English clips in `audio/` (owner runs it) |
| Owner records Khmer | Voice Studio → Make all missing → approve | Khmer server clips (owner clicks) |
| Deploy | `deploy/vps/push-from-mac.sh` | only when the owner asks |

## Files

```text
src/skills/market-day/
  manifest.json  lessons.json  index.ts  voice.json  audio/manifest.json
  locales/en.json  locales/km.json        every label, prompt, refusal, hint (same keys)
  assets/*.svg                            ~20 items + 6 icons, flat folder
  internal/riel.ts  internal/items.ts  internal/layout.ts  internal/hints.ts
  activities/MarketDay.tsx                one screen for all four activities (as ReverseMath.tsx)
  activities/parts/Note.tsx  Tray.tsx  Strip.tsx  Jar.tsx  NumberPad.tsx
  market-day.test.ts                      contract + smoke
  market-day.riel.test.ts                 generator rules 1–8, every lesson spec × 200
  market-day.activities.test.tsx          a driver per mode: wrong → right, Start over
  market-day.hints.test.ts  market-day.practice.test.tsx  market-day.i18n.test.tsx
  market-day.art.test.ts  market-day.course.test.ts  market-day.worksheet.test.tsx
src/skills/registry.ts                    + "market-day"
src/curriculum/course.json                + units 184–190
```

## Phases — each ends with an in-app check (Chrome, 390 px, light + dark, one offline round)

| Phase | Builds | Owner checks |
|---|---|---|
| **0** | `riel.ts` + tests; the 8 mock items + 6 icons as SVG; `Note.tsx` | the art on one page in the app (Art page) |
| **1** | `pay` engine (single / mixed / fewest / two-ways) in `SkillRound`; lessons 5–9; register as draft; course units | Stop 2 plays end to end |
| **2** | `notes` engine; lessons 1–4 | Stops 1–2 |
| **3** | `stall` engine; lessons 10–13, 23, 24, 26 | Stop 3 + Budget Day choices |
| **4** | `till` engine + number pad; `pay · change-build`; lessons 14–22, 25 | Stops 4–6 |
| **5** | other 12 items, practice 27–30, Khmer locale, voice.json complete, worksheets, `voice:plan` clean | whole skill + a Khmer pass; then the owner records voice |

Stays `draft` until published in Skill Manager. Nothing is pushed or deployed unless asked.

## Review focus

1. Fast taps: five notes in a second all land; the total is right.
2. Start over with notes in the tray: all return; not counted as an attempt.
3. 390 px with 7 wallet notes + tray + item: no page scroll.
4. Reduced motion: you can still see where every note went.
5. Khmer: ៛ amounts and Khmer text fit tags, tray total and receipts.
6. Replay: new prices, empty tray, nothing carried over.

## Changes from the doc

1. Lesson 19 (not 21) is `pay · change-build`.
2. Lesson 25 is `till · save`, not stall.
3. Number pad only in lessons 21–22 and practice 29–30.
4. Art is clean SVG (no Blender / WebP); screens are the existing skill chrome.

## Open decisions — settle before Phase 1

1. **One journey path or a Grade picker?** Recommended: one path (cross-grade `requires`
   would lock lessons in a graded skill).
2. **Riel only** this release? Recommended: yes; `riel.ts` takes a notes set so $ / £ can follow.
3. **Shopkeeper:** Koda the bear, or none (just the stall)?
