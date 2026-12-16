# Koda Grades 1–3 Content Implementation Plan

**First batch.** Ship Grade 2 place value and regrouping through the existing Learn experience. Start with eight objectives, using the Counting, Addition, and Subtraction engines. Use Skill Manager for skill review and Library Studio for book review. After the math batch, bring a small set of existing English readers and Wonder Lab lessons through the same release process.

Use IXL’s U.S. catalogs as a reference for topic coverage and progression. Use Cambodia as the working curriculum target, with Khmer and English app support, metric measurements, and riel examples where relevant. Review the proposed grade placements with the content reviewer. Repository defaults and preview files show what exists in source. Confirm learner visibility in the target environment during release verification. [IXL Grade 1](https://www.ixl.com/math/grade-1/skills) · [IXL Grade 2](https://www.ixl.com/math/grade-2/skills) · [IXL Grade 3](https://www.ixl.com/math/grade-3/skills) · [Koda skill defaults](../../../server/app/skill_defaults.json)

## 1. First batch · Grade 2 Math

| Objective | Start with | Content to prepare |
|---|---|---|
| Identify hundreds, tens, and ones | `counting/make-a-hundred`, `counting/build-numbers-with-hundreds-tens-ones` | Match models to numerals. Include a zero in the tens or ones place. |
| Read and write expanded form | `counting/base10` activity | Convert between standard and expanded form in both directions, with examples such as 407. |
| Compare and order to 1,000 | Counting comparisons and base-ten representations | Compare by the highest place that differs. Order three numbers, including pairs such as 407 and 470. |
| Locate a number on a number line | `counting/numberline` activity | Use lines to 1,000 with varied bounds and labeled intervals. |
| Add without regrouping | `addition/add-tens-then-ones` and existing addition activities | Prepare independent two-digit and three-digit examples within the reviewed range. |
| Add with regrouping | `addition/exchange-ten-ones`, `addition/standard-algorithm` | Connect the base-ten exchange to column notation. Follow a worked example with fresh practice. |
| Subtract with regrouping | `subtraction/exchange-one-ten`, `subtraction/standard-algorithm` | Exchange one ten for ten ones. Include feedback for subtracting the smaller digit from the larger digit in each column. |
| Solve a regrouping word problem | `addition/join-problems`, `subtraction/take-away-result-unknown` | Choose an operation and solve. Write short local examples and provide fresh independent items. |

- [ ] Match each objective to the current lesson, activity, and concept key. Mark it **ready**, **needs content**, or **needs activity support**. Check how the lesson currently appears in Learn for Grade 2.
- [ ] Draft or configure the content. For each new or revised lesson, include a learner-facing goal, a worked example, independent practice, and feedback for a likely mistake. Reuse current lesson parameters and keep existing concept keys where the evidence measures the same objective.
- [ ] Review Khmer and English prompts, numerical ranges, answers, distractors, and available read-aloud. If an activity supports only part of an objective, record the missing interaction and finish the objectives that use existing formats.
- [ ] Preview on a phone and verify as a regular learner. Open each reviewed lesson through Learn, complete a round, and check that progress and resume work with both new and existing learner data.
- [ ] Prepare a release manifest with the exact lesson references, grade or age placement, review status, current visibility, and any remaining content gaps. Verify what is available to a regular learner in the intended environment when publication is authorized.

**Done when** all eight objectives have reviewed content and a playable route in the existing app, or a specific activity blocker is recorded for any outstanding item. A blocker stays visible in the release manifest until the objective can be played. [Counting](../../../src/skills/counting/lessons.json) · [Addition](../../../src/skills/addition/lessons.json) · [Subtraction](../../../src/skills/subtraction/lessons.json) · [Skill Manager](../../../src/components/skills/SkillManagerPage.tsx)

## 2. Next content batches

| Order | Batch | Decision and deliverable |
|---|---|---|
| **2A** | **Grade 2 English** | **Reuse Library Studio.** Pick three existing Grade 2 reader drafts with a mix of fiction and informational text. Review questions for sequencing, main idea, and text features. Check answers against the passage and verify cover, audio where available, and the in-app quiz. |
| **2B** | **Wonder Lab Grades 1–2** | **Review existing drafts.** Start with Grade 1 living things and light/sound, then Grade 2 materials and plants. Play the lessons and practice sets through the child path before release. |
| **2C** | **Grade 3 Math** | **Reuse Multiplication and review Division and Fractions drafts.** Start with multiplication and division fact families, sharing versus grouping, and unit fractions on a number line. Add equivalence and mixed word problems wherever current engines support them. |
| **2D** | **Grades 1–3 measurement and money** | **Review Measure It and Market Day drafts.** Use length comparisons, rulers and metric units, then measurement stories. For money, progress from riel notes to totals, change, and budgets. |
| **2E** | **Grade 1 and 3 English** | **Reuse Language Path and Library.** Grade 1 uses decodable sentences and punctuation. Grade 3 uses inference, evidence, vocabulary in context, and paragraph organization. Start from existing readers and prototypes. |
| **2F** | **Grade 3 Science** | **Extend Wonder Lab.** Start with ecosystems using existing sorting, sequencing, and picture-question formats. Add weather data once a suitable graph activity is available. |

- [ ] For each batch, select the exact lesson or book IDs and confirm which source items are previews, Studio drafts, or already published.
- [ ] Prepare or update the current lesson JSON or Studio draft. For books, verify each comprehension answer against its supporting text and play the book and quiz from the child Library.
- [ ] Check release scope in a regular learner account. Skill publication can expose more than the selected lessons. Review the full visible set before releasing a draft skill.
- [ ] Record content ready for release, content awaiting review, and any item that needs activity development.

[Grade 2 English draft workflow](../../../scripts/seed-english-grade2-drafts.py) · [Library content model](../../../src/library/data/passage.ts) · [Wonder Lab](../../../src/skills/science/lessons.json) · [Division](../../../src/skills/division/lessons.json) · [Fractions](../../../src/skills/fractions/lessons.json) · [Measure It](../../../src/skills/measurement/lessons.json) · [Market Day](../../../src/skills/market-day/lessons.json)

## 3. Activity work driven by content gaps

| Topic | Author with existing activities first | Build when the content requires it |
|---|---|---|
| **Time** | Use Tile Match’s `clock-match` and `time-five-minutes` for analog and digital recognition. Add hour and half-hour examples where supported. | **Extend.** Add a clock-setting interaction and elapsed-time practice when the learner needs to move hands or determine a start or end time. |
| **Geometry** | Use Tile Match’s `shape-sides`, Tangram’s shape composition, and Multiplication’s rectangle-area activity. | **Extend.** Add 3D shape properties, equal partitions, and area-versus-perimeter practice where the existing activities cannot assess those objectives. |
| **Data & Graphs** | Write the first datasets and questions before choosing the interaction. Grade 1 uses picture graphs, Grade 2 tally and single-unit bar graphs, and Grade 3 scaled graphs. | **New skill candidate.** Build one shared graph activity if the authored lessons need learners to construct graphs and that interaction is unavailable. Reuse it for Grade 3 weather data. |

Placement checks, a new Skills Map, and changes to the parent report sit in the product backlog. Content batches use existing Learn, Today, mastery, and reporting. Use learner feedback from the first releases to decide which product work moves up. [Tile Match](../../../src/skills/tile-match/lessons.json) · [Tangram](../../../src/skills/tangram/lessons.json) · [Multiplication](../../../src/skills/multiplication/lessons.json) · [Skill development guide](../../SKILL_DEVELOPMENT.md)

## Release checklist

- [ ] Verify grade placement, Khmer and English copy, correct answers, plausible distractors, and review status.
- [ ] Verify voice and media where used, mobile layout, a full learner round, and resume. Use existing tests that cover changed lesson data. If activity code changes, run the targeted Vitest suites and `npm run lint`.
- [ ] Preserve saved lesson references when adding content. Course level numbers derive from sequence position, so use the existing registration flow and verify that older progress still opens the expected lesson. [Course resolution](../../../src/curriculum/index.ts)
- [ ] Report the exact content that is ready, what was verified, and where it is visible. Track publication separately by environment.

## Prompt to start

> Execute Section 1 of `docs/superpowers/plans/2026-12-08-grade-1-3-skills.md`. Prepare the eight Grade 2 Math objectives using the existing Counting, Addition, and Subtraction activities. Author and verify the content through the current Learn flow, preserve learner progress, and update the release checklist. Record any specific activity gap and continue with the other objectives. Leave production publication for a separate rollout.
