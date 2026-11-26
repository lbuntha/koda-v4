# Wonder Lab (science) — build plan, Grades 1–6

Skill id `science`, folder `src/skills/science/`, title **Wonder Lab**, author
"Koda Learning Lab". When the owner says **"grade N"**, build that grade from
this plan: it is the agreed plan, so no second planning round is needed. Show
the lesson list in the first reply, then build.

## Status

| Grade | Ages | State |
|---|---|---|
| 1 | 6–7 | **Done** — 9980e11, on VPS + GitHub, published 2026-11-26. Voice not recorded; Khmer not teacher-reviewed. |
| 2 | 7–8 | **Built 2026-11-26, uncommitted.** 14 lessons + 5 practice (~100 questions). Changed from the list below: lesson 4 is an order lesson; added "Why Do Bees Visit Flowers?"; habitats use single-home animals only (no coastal Irrawaddy dolphin or crabs); "can it change back" uses wax/chocolate, not palm sugar; steam left out of gases. |
| 3 | 8–9 | Planned below |
| 4 | 9–10 | Planned below |
| 5 | 10–11 | Planned below |
| 6 | 11–12 | Planned below |

Build one grade at a time, in order. Grade N+1 may `require` concepts from grade N.

## Rules every grade keeps (from the owner)

- **Real, checked science.** Every fact must be true and match real life. Wrong
  answers are real misconceptions children hold, each with its own correction
  (`no.<choice>`). The right answer gives the reason (`why`), not praise.
- **Alignment.** Cite the NGSS performance expectation (`"NGSS.2-PS1-1"`), or
  give no standard plus a `trajectoryLevel`. Tag `curricula: { KH: "G<N>" }`.
  Cambodia: in G1–3, science is part of a combined science + social studies
  subject (about 3 periods a week). From G4 it is its own subject; the G4 book
  covers plants, then animal classification, then Earth and environment.
  The MoEYS books couldn't be fetched; if the owner supplies one, align to it.
- **Cambodian real life** in every lesson: rice, mango, the Mekong and Tonle Sap,
  the monsoon, local animals and homes, using real figures.
- **Khmer:** translate everything. Where a science term has no sure Khmer word,
  write the English in brackets. List those terms in the report for a teacher.
- **Clear and clean:** pictures and animation must be simple. Check every new
  picture in a side-by-side gallery before shipping (render `PIC_IDS` with
  `renderToStaticMarkup` into the scratchpad, then view it in Chrome).
- No yellow or amber anywhere. No emoji. Icon tones are only
  cyan, indigo, purple, pink or emerald. `iconName` must be a key of `lessonIcons`.
- Voice must be recordable later: run `node scripts/science-voice-lines.mjs`
  after any wording change; record with `npm run voice:science`.

## How a grade is added (mechanics)

1. **Content** goes in `internal/bank.ts`, as new set ids per grade. Prefix the
   ids with the grade from Grade 2 on (`g2-matter`, …). Never rename Grade 1's sets.
2. **Words** go in `locales/en.json` and `km.json`, under the same keys as the
   bank. Khmer lesson copy goes in `km.json` → `lessons.<id>`.
3. **Lessons** are appended to `lessons.json`. Never insert: levels stay
   contiguous, and an existing lesson's level never changes. Each grade is its
   teaching lessons followed by its own practice lessons (titled `Practice: …`,
   concept "Practice Without Help", `params.question.practice: true`).
   - `ageBand`: G2 [7,8], G3 [8,9], G4 [9,10], G5 [10,11], G6 [11,12].
   - `readsAloud` (READER_AGE 8): G2 lessons still speak their prompt; from G3
     they stay quiet but keep the speaker button.
   - Rounds: pick 5–6, sort 8, order 4. Older grades can use 6–8 picks.
4. **Course:** append units to `src/curriculum/course.json`, titled
   "Unit N: Wonder Lab G<N> — <Strand>", with practice in the grade's last unit.
   Write the JSON back with indent=2 and ensure_ascii=False; the diff must be
   additions only.
5. **Manifest:** widen `audience.ages`, update the description, and extend
   `teaches` (the test requires it to equal the set of conceptKeys).
6. **Tests to update** in `science.test.ts`:
   - The registration test hard-codes "15 lessons then 4 practice". Change it
     to per-grade blocks: teaching then practice, with each grade's lessons
     contiguous.
   - The NGSS regex covers `(K|1)-…` only. Widen it to the grade's codes
     (`2|3|4|5|MS`, plus PS1, PS2, PS3, LS2, LS4, ESS2, ESS3, ETS1).
   - The age and KH test hard-codes [6,7] and "G1". Check each lesson against
     its own grade instead.
   - Add the grade's answer keys to `science.content.test.ts`. Write them
     separately from the bank.
7. **Art:** add a lesson icon SVG per strand to `assets/` (100×100, house style),
   then run `npm run svg:ids`. Add new pictures in `activities/pics.tsx`.
8. **Gate:** run scoped vitest (`src/skills/science src/skills/registry.test.ts`),
   `npm run lint`, and the voice-lines `--check`. Check the gallery, then play
   each new engine and a lesson per strand at localhost:3001 at 390px, in
   light and dark mode. Run `docker compose restart api` if the art or skill is new.
9. **Ship (only when told):** commit only the science files. Test HEAD from a
   clean worktree, run `deploy/vps/push-from-mac.sh`, then `git push origin main`.

## Engines

Existing: **pick** (picture + 2–4 answers), **sort** (one item into 2–3 bins),
**order** (line up 3–4 cards). Most of Grades 2–6 fits these. Build a new
engine only where the plan names it, and add it to `index.ts`, the smoke test
and the activities test.

- **read-chart** (new, G3): a small bar chart or table (rainfall by month,
  temperature) with a question about it. Draw it in SVG, using real Cambodian
  data.
- **label** (new, G4): a diagram with numbered spots. Tap a spot, then pick its
  name. For example: flower parts, the eye, rock layers, a circuit.
- **fair-test** (new, G5): pick which one change makes a fair test, or what
  the result shows. This can be the pick engine with a two-picture setup;
  only make a new engine if pick can't show it clearly.

---

## Grade 2 (ages 7–8, KH "G2")

**Matter**
1. Solid, liquid, gas — sort: ice, water, steam, a rock, milk, air in a ball… (2-PS1-1)
2. Properties of materials — pick: hard/soft, bends, floats, waterproof (2-PS1-1)
3. The right material for the job — pick: a raincoat, a cooking pot, a krama, a boat (2-PS1-2)
4. Big things from small pieces — pick and order: bricks to a house, bamboo to a fence (2-PS1-3)
5. Heating and cooling: can it change back? — sort: melting ice and setting palm sugar go back; cooking an egg and burning wood do not (2-PS1-4)

**Plants and animals**
6. What plants need to grow — pick: a fair comparison of light against no light, water against none (2-LS2-1)
7. How seeds travel — pick: coconut by water, burr on fur, a mango eaten by a bat, wind (2-LS2-2)
8. Bees and pollination — order: flower, then bee, then pollen, then fruit (2-LS2-2)
9. Many habitats — sort animals: forest, river, rice field, sea (dolphin, Kratie Irrawaddy dolphin, frog, gibbon, crab) (2-LS4-1)

**Earth**
10. Water can be solid or liquid — pick: ice in a cooler, rain, Mekong water (2-ESS2-3)
11. Land and water on a map — pick: Tonle Sap lake, the Mekong river, mountains, the sea at Kampot (2-ESS2-2)
12. Wind and water change land — pick: riverbanks wash away, and plants hold soil (2-ESS2-1)
13. Fast or slow Earth changes — sort: a flood or landslide (fast), against a canyon or river bend (slow) (2-ESS1-1)

**Practice:** matter, living things, earth, sorting, in order.

## Grade 3 (ages 8–9, KH "G3") — prompts are no longer read aloud

**Forces and magnets**
1. Pushes and pulls — pick: a cart, a kite, a door (3-PS2-1)
2. Balanced or unbalanced — pick: a tug of war, a boat on still water (3-PS2-1)
3. Motion in patterns — order and pick: a swing, a ball rolling down a hill, a seesaw (3-PS2-2)
4. Magnets attract some things — sort: iron nail and steel spoon against wood, plastic, aluminium can and coin; the coin question must use a real Cambodian coin's metal, or be skipped (3-PS2-3)
5. Magnets at a distance — pick: poles push or pull, and how a compass works (3-PS2-3, 3-PS2-4)

**Life**
6. Life cycles compared — order: mosquito (egg, larva in standing water, pupa, adult — link to dengue: empty water jars), chicken, mango (3-LS1-1)
7. Living in groups — pick: ants, fish schools, elephant herds (3-LS2-1)
8. Traits from parents — pick: inherited (eye colour) or learned (riding a bike) (3-LS3-1)
9. The environment changes traits — pick: a plant in shade, an underfed animal (3-LS3-2)
10. Fossils tell old stories — pick: fossil fish found on land means the area was once water (3-LS4-1)
11. Some survive better — pick: green insects on leaves, thick fur in cold places (3-LS4-2)
12. When a habitat changes — pick: forest cleared, river dammed, what happens to the animals (3-LS4-4)

**Weather and climate**
13. Reading weather data — **read-chart**: Phnom Penh rainfall by month, so which months are rainy (3-ESS2-1)
14. Climates of the world — pick: Cambodia hot and wet, a desert, a cold place (3-ESS2-2)
15. Staying safe in floods and storms — pick: Tonle Sap and Mekong floods, high ground, lightning (3-ESS3-1)

**Practice:** forces, life, weather, read-chart.

## Grade 4 (ages 9–10, KH "G4") — now a separate subject in Cambodia

Order the strands to match Cambodia's G4 book: plants, then animals, then
Earth, then energy.

**Plants and animals (structure and function)**
1. Inside and outside parts of plants — **label**: roots, stem, leaf, flower, fruit, each with its job (4-LS1-1)
2. Flower parts and making seeds — **label** (4-LS1-1)
3. Animal classification — sort: mammal, bird, fish, reptile, amphibian, insect. Matches Cambodia G4; no NGSS code, so it gets a trajectoryLevel
4. Backbone or not — sort: vertebrates against invertebrates (Cambodia G4)
5. How senses send messages — pick: eye, ear, skin to brain to action (4-LS1-2)
6. How the eye sees — **label**: light reflects off an object into the eye (4-PS4-2)

**Earth**
7. Rock layers tell time — **label** and pick: older layers at the bottom, fossils (4-ESS1-1)
8. Weathering and erosion — pick: Angkor sandstone wearing, riverbank erosion, roots cracking rock (4-ESS2-1)
9. Maps of Earth's features — pick: mountains, rivers, the Cardamom Mountains, Tonle Sap (4-ESS2-2)
10. Natural hazards and solutions — pick: floods (houses on stilts), landslides (planting trees) (4-ESS3-2)

**Energy**
11. Faster means more energy — pick (4-PS3-1)
12. Energy moves: sound, light, heat, electricity — sort (4-PS3-2)
13. Collisions — pick: what happens when things hit, and at what speed (4-PS3-3)
14. Electric circuits — **label**: battery, wire, bulb, switch; open or closed (4-PS3-2, 4-PS3-4)
15. Energy resources — sort: renewable (sun, water dams, wind) or not (diesel, coal, charcoal); Cambodian solar and hydropower (4-ESS3-1)

**Practice:** life, earth, energy, label.

## Grade 5 (ages 10–11, KH "G5")

**Matter**
1. Matter is tiny particles — pick: why sugar disappears in tea but the tea gets sweeter (5-PS1-1)
2. Mass is conserved — pick: melting, dissolving, cooking; the weight stays the same (5-PS1-2)
3. Identify materials by properties — pick: magnetic, conducts, dissolves (5-PS1-3)
4. Mixing and new substances — sort: mixture (rice and beans), new substance (baking soda and vinegar, rusting) (5-PS1-4)
5. Safe drinking water — order: let it settle, filter, boil (real Cambodian practice). This is a mixture lesson; no NGSS code, so trajectoryLevel

**Forces and space**
6. Gravity pulls down — pick: everywhere on Earth, including people "below" us on the other side of Earth (5-PS2-1)
7. Brighter stars are not always bigger — pick: the Sun looks big because it is close (5-ESS1-1)
8. Shadows, day and night — **read-chart** and pick: shadow length through the day, sunrise times (5-ESS1-2)

**Ecosystems**
9. Food energy came from the Sun — order: sun, then rice, then person (5-PS3-1)
10. Plants get matter from air and water — pick: not mainly from soil (a classic misconception) (5-LS1-1)
11. Food webs and decomposers — order and sort: Tonle Sap fish, a heron, fungi, worms (5-LS2-1)
12. Earth's spheres — sort: land, water, air, living things; how a flood links them (5-ESS2-1)
13. Where Earth's water is — **read-chart**: oceans, ice, groundwater, rivers (only a tiny share is fresh) (5-ESS2-2)
14. Protecting our environment — pick: plastic in rivers, reuse, saving forests, the Tonle Sap fishery (5-ESS3-1)

**Fair tests:** choose the one change to test, and what the result shows.
Woven into lessons 3, 4 and 10, using the **fair-test** engine.

**Practice:** matter, space, ecosystems, charts.

## Grade 6 (ages 11–12, KH "G6") — middle-school NGSS (MS-…)

**Life**
1. Living things are made of cells — pick: plant cells against animal cells; you need a microscope to see them (MS-LS1-1)
2. Cell parts — **label**: nucleus, membrane, wall, chloroplast (MS-LS1-2)
3. Body systems working together — pick: digestion, breathing, the blood system (MS-LS1-3)
4. Photosynthesis — order: light + water + CO₂, then sugar + oxygen (MS-LS1-6)
5. Ecosystems and resources — **read-chart**: a fish population when food runs short (MS-LS2-1)
6. Germs and health — pick: handwashing, boiled water, mosquito nets. Health topic; trajectoryLevel

**Physical science**
7. Atoms and molecules — pick: water as H₂O, kept simple (MS-PS1-1)
8. Physical or chemical change — sort (MS-PS1-2)
9. Forces and motion — pick: heavier needs more force; a push changes speed (MS-PS2-2)
10. Electricity and magnetism — pick: electromagnets (MS-PS2-3)

**Earth and space**
11. The solar system — order and pick: planet order, and what holds orbits (gravity) (MS-ESS1-2, MS-ESS1-3)
12. Moon phases and eclipses — order (MS-ESS1-1)
13. The water cycle — order: evaporation, condensation, rain, the Mekong, the sea (MS-ESS2-4)
14. Weather against climate — pick and **read-chart** (MS-ESS2-5)
15. Humans and climate — pick: deforestation, burning fuel, what helps (MS-ESS3-3, MS-ESS3-5)

**Practice:** life, physical, earth and space.

## Each grade's report to the owner

What was built (a lesson list), the facts that were checked, the Khmer terms
left in brackets for a teacher, and the voice reminder. Commit, deploy or push
only when told.
