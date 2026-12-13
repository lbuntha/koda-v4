# Koda World: a city where children learn, live and meet friends

Status: design, waiting for the owner's OK (2026-12-13). Nothing here is built yet.
Mock: https://claude.ai/artifact/DtjW3aJsSaooznMaCDvyRc (city map + phone view; restaurant and Dream Jobs not drawn yet).

## 1. Why

The owner's goal: **connect Koda users with each other**, with engagement around everything they do,
the way companion apps like Focus Friend and Finch make daily habits feel alive and shared. Koda turns
from "an app with lessons" into **a world the child lives in with their Koda and their friends**.
Learning stays the engine: **math and science first**, then reading, language and art.

Success looks like: children come back on their own, finish more lessons, and do them with friends.
Parents see their child learning, not just playing.

## 2. Goals, non-goals, anti-goals

Goals
- One 3D world (Koda City) that joins today's separate screens: skills, Shop, Ask Koda, Collection,
  wardrobe, Library, group play, buddy sharing.
- **Dream Jobs**: workplaces (Koda Clinic, Koda Kitchen, Code Lab, Green Farm, Art Studio…) where real
  skills unlock real tasks, so "I need this maths to help my patient" replaces "do maths".
- Friends: visit each other's homes, learn together, shop together, read together.
- Built from **components + data**, so a new place or job is data, and the future Activity Studio can
  generate them.

Non-goals (for now)
- Open chat, strangers, a public crowd city.
- Real coding lessons (Code Lab starts with logic and patterns).
- Life habits beyond learning and focus (later phase, after math and science work well).

Anti-goals (a failure even if it works)
- Coins for walking around, shopping or idling. **Coins come only from learning.**
- Children feeling judged or locked into a career. Jobs are free to switch; trying many is good.
- Pressure loops: streak punishment, fear of missing out, paid shortcuts (owner turned streaks off).
- A heavy world that runs badly on a cheap Android phone.

## 3. Constraints (from the owner and the project)

- Khmer + English everywhere, natural Khmer; owner records voices; no yellow; no emoji (SVG/3D art).
- Phones first (390 px), unstable internet: everything works alone and offline; together-features need
  a connection and fail gently.
- Shop buying stays online-only (server approves every purchase), as today.
- Ages 6–18 overall, launch target grades 1–6 in Cambodia.
- 3D through the shared Math Visual Kit (`src/skills/kit/world3d`): real Koda avatars, front camera so
  the face shows.
- Group play today polls the server about once a second (`src/group/useRoom.ts`); no live sockets yet.

## 4. Approaches considered

| | How | Trade-off |
|---|---|---|
| A. **Hub map** (recommended) | A 3D city map you tap; each building opens its place. Koda walks there. Friends' Koda appear only in your group. | Light on phones, reuses every existing screen, can grow into B later. |
| B. Free-walking open city | Walk anywhere with a joystick, see everyone. | Feels like a big game, but heavy on cheap phones, much harder to make safe, months of work. |
| C. 2D city menu | A drawn map, no 3D. | Cheapest, but loses the "live in the world" feeling the owner wants. |

My call: **A**, with B's feeling inside each place (you walk around inside the Clinic or Market).

## 5. The design

### 5.1 The pieces (all reusable)

- **Place** (component): a building on the map + a door + the screen behind it. Data per place:
  id, names (en/km), building look, map spot, what it opens, who can be there together.
- **Workplace** (a Place with a job): adds uniform (wardrobe items), linked skills/lessons, and
  **tasks**: short 3D jobs built from kit parts (count, measure, compare, pour, sort).
- **Companion**: the child's Koda; follows them, reacts, wears the outfit, studies beside them in focus.
- **Group**: up to 4 friends moving together; reuses group play rooms.
- **Home**: each child's room (wardrobe, collection shelf, decorations, Dream Job badge, visitor stickers).

New places and jobs are **data files**, not code. New code only when a task needs a new kind of
movement, which then joins the kit for everyone.

### 5.2 Places at launch (math and science first)

| Place | What happens | Comes from |
|---|---|---|
| Learning Plaza | Pick a subject (Math, Science), play lessons, **earn coins** | existing skills, Today's plan |
| Koda's Home | Wardrobe, collection, decorate | the wardrobe work in progress, Collection |
| Riverside Market | Try on and buy | Shop |
| Ask Koda Tree House | Talk to Koda | Ask Koda |
| Story Library | Read alone or together | Koda Library |
| Friends Plaza | Find friends, start a group | group play, buddy share |
| **Koda Clinic** (first job) | Science of the body + measuring: temperature, height, counting tablets, reading a chart | Wonder Lab science, Measure It |
| **Koda Kitchen** (second job) | Measure, halves and quarters, money and change; friends can eat together with coins | Measurement, Fractions, Market Day |

Later: Code Lab, Green Farm, Art Studio, Music Hall, Quiet Garden.

### 5.3 Dream Jobs

- The child picks a dream job, or Koda suggests three from what they enjoy and do well. Switch any time.
- Each job has levels: Helper → Junior → Expert. A level needs lessons in linked skills plus tasks done.
- Reaching a level gives the uniform piece (coat, hat, tool), shown on the Home badge.
- Young children (6–9): the job is play (help a teddy patient). Older (10+): tasks get real (read a
  dose chart, work out a bill), plus "what this job studies" cards.

### 5.4 Friends

- **Who can meet**: only friends a parent approved (buddies), plus a group code for classmates in the
  same room. Never strangers. Parents can turn group play off.
- **Talking**: ready-made phrases and pictures only ("Let's go to the Market!", "Good job!"), no typing.
- **Visiting a home**: works when the friend is away (see their room, outfit, badge; leave a sticker or a
  buddy gift). A child can close their door.
- **Together** (both online, up to 4): walk the map together; learn the same lesson as a race or team,
  **each earns from their own answers**; shop together and say "looks good"; read the same book with
  turns; eat together in the Kitchen.

### 5.5 Focus

A Focus Corner in Koda's Home (Focus Friend idea): the child sets a short timer; their Koda studies
beside them; leaving the app pauses Koda. Focus earns no coins (anti-goal), only a calm "you focused 15
minutes" note and Koda's room getting cosier. Counts toward the parent's time view.

### 5.6 Koda gets to know you

**Owner 2026-12-13: not built. Today's plan already does this job.**

Koda asks friendly questions so it can personalise lessons, Dream Job suggestions and the city.

How it asks
- **Koda asks, in 3D, in Koda's Home**, like a chat: a question with big picture answers to tap. No typing, no form.
- **A few at a time**: 3 on the first day, then at most one a day, at a calm moment (after a lesson, never during one).
- Every question can be skipped ("Not now") and changed later in "About me".

Questions (first set; the owner can add more as data)

| Question | Answers (pictures) | Koda uses it for |
|---|---|---|
| What's your favourite subject? | Math, Science, Khmer, English, Art, Sports, Music | Order of Today's plan, first places to show |
| What are you learning at school now? | Subject, then topic (e.g. Math: adding, shapes, time) | Lessons that match school this week |
| Which subject feels hard right now? | Same list + "Nothing" | Gentle extra practice, Koda's encouragement |
| What do you want to be when you grow up? | Doctor, cook, programmer, farmer, artist, teacher, "I don't know yet" | Dream Job suggestions |
| What do you like doing at the weekend? | Play outside, draw, read, games, sports, help at home, music | Places and activities to suggest; Koda's chat |
| When do you like to learn? | Morning, after school, evening | When Koda and parent reminders arrive |
| Learn alone or with friends? | Alone, with friends, both | Whether to offer group play first |
| Favourite animal and colour | Pictures | Koda's look, room decorations (fun only) |

Privacy rules (children's data)
- Answers belong to the child's learner profile. **Parents can see, change and delete them.**
- **Never shown to friends**, except what the child chooses to show (Dream Job badge, room).
- **No school name, address or photos** asked of children. Grade comes from the birth year Koda
  already has. A parent may add a school later for class groups.
- Used only to personalise Koda, never for ads or sold.

### 5.7 What changes in today's Koda

| Today | In Koda World |
|---|---|
| "A little about you": birth year and country, once after sign-up (`components/onboarding/AboutYou.tsx`) | Stays for parents and self-learners; children then meet **Koda gets to know you** (§5.6) |
| Learner record holds name and birth year (`routers/learners.py`) | Gains an `about` section with the answers, synced and parent-editable |
| Home, Discovery, Activities tabs | Home becomes the city map; the tabs stay as a quick list for older learners and parents |
| Shop page, Collection, Ask Koda modal, wardrobe | Become places: Market, Koda's Home, Ask Koda Tree House |
| Today's plan / recommendations (age first) | Also uses favourite subject, school topic, hard subject and Dream Job |
| Group play rooms, buddy share, gifts | Power Friends Plaza, visits and doing things together |
| Coins, prizes, parent rewards | Unchanged rules; coins still only from learning |

### 5.8 3D or 2D

The world is 3D; what you read, type or check stays 2D.

| Part | Look |
|---|---|
| City map, Koda's Home, Market, workplaces | 3D |
| Koda's questions | 3D Koda asking, 2D picture buttons |
| Learning Plaza | 3D building; lessons are each skill's own (mostly 2D, Counting Adventure 3D) |
| Library | 3D room, 2D book pages (sharp Khmer text) |
| Coins, prices, settings, parent screens | 2D |
| Light mode for cheap phones | 2D city picture |

### 5.9 The city grows from learning, and the admin controls it

Idea from focus apps (Focus Town, Focus & Mindfulness, Focus Rise): **the city grows because you did the work.**
- Each child has their own district. A finished lesson adds one piece (lamp, tree, house, bridge);
  math and science add different pieces, so the district shows what was learned.
- Shared places (Market, Library, Clinic, Friends Plaza) are where friends meet. Friends can build one
  street together, each with their own lessons.
- Stopping halfway never shows an "unfinished" mark; Koda says "let's finish it next time".

**City Studio (admin, like Shop Studio)** controls everything as data:
- The map: which places exist, where they sit, their look and names (en/km), open or hidden.
- What each place opens (a skill, the Shop, the Library, Ask Koda) and who can enter (age, plan).
- The building pieces: which lessons or subjects add which piece, and how many lessons a street needs.
- Dream Jobs: workplaces, levels, uniforms, linked skills and tasks.
- Koda's questions (§5.6): add, reword, hide.
- Releases: draft, preview as a child at phone size, release, withdraw; children keep what they built.
Children only build inside the rules the admin sets. Coins still come only from learning.

### 5.10 Like Roblox, but every world teaches (owner, 2026-12-13)

One avatar (your Koda, same clothes everywhere), one hub (Koda Town) and many **worlds** entered
through portals, alone or with friends, made in a Studio. Koda's house is private; the door leads to
the public town. Mapping: hub → Koda Town; experiences → Math World, Science World (open the existing
skills first; later new 3D worlds); obby → learning obby (answer to open the gate); tycoon → market
stall that grows (Market Day); roleplay → Dream Jobs; Robux → coins only from learning; Roblox Studio →
Activity Studio + City Studio. Kept different from Roblox: every world teaches, no free chat (preset
phrases), parent-approved friends, short phone sessions inside the daily limit.
Order (my pick, owner agreed to start): portals to existing skills first, new worlds one at a time after.

## 6. Phases (each one shippable and tested on a phone)

1. **Koda's Home + Market in 3D + Koda gets to know you**: finish the wardrobe work, one 3D room (wardrobe, collection shelf,
   focus corner), Market with try-on. The Place component and data format are born here.
2. **City map (solo) + City Studio**: Learning Plaza with Math and Science, Home, Market, Ask Koda, Library doors.
3. **First Dream Job: Koda Clinic** with 4–6 tasks, levels and the uniform.
4. **Friends, visiting**: homes, stickers, gifts, parent controls.
5. **Friends, together**: groups on the map, learn together, shop together, read together.
6. **Koda Kitchen**, then more jobs as data; Activity Studio generates tasks later.

One at a time: each place is built, tested on a phone and approved by the owner before the next starts.
Before phase 2: test phase 1 on a cheap Android phone; add a light mode if it is slow.

## 7. My calls (please check)

- Hub map (A), not an open walking city.
- First ages 6–12; older-child job content added in phase 3+.
- Parent-approved friends + group code; preset phrases only.
- Coins only from learning; focus and shopping never pay.
- Clinic first (science), Kitchen second (math).
- Koda asks about the child in short picture questions, a few at a time; no school name from children.
- Names: Dream Jobs (ការងារក្នុងក្ដីស្រមៃ), Koda Clinic, Koda Kitchen, Code Lab; Khmer to be checked by the owner.

## 8. Open for the owner

- Which "focus app" was meant (Focus Friend, Finch, another)? Changes §5.5 only.
- Should real-life habits (brushing teeth, helping at home) ever earn anything? Assumed: not now.

## 9. Left to the builder

Exact building art, map layout, task list per job, server shape for homes and visits, how group rooms
carry position on the map (polling is enough for up to 4 friends tapping places; walking smoothness is
done on the device).
