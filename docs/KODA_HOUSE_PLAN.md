# Koda's dream house · plan

**Status · 2026-12-24** — Plan only, nothing built. The owner confirmed the model: study, earn, build. The owner's idea: **a new child studies hard, earns coins, and builds their own dream house**, up to three floors with different playgrounds and activities, and a room for guests. This is SC19 in the [City plan](KODA_SMART_CITY_LEARNING_PLAN.md).

## The story

1. **Day one:** a small house with one room, Koda's bedroom (today's room). Around it is an empty garden, and a light outline shows how big the house can become.
2. **Study, earn, build:** the child picks what to build next. Every room is built in three parts, so the house changes every few days, not once a month.
3. **Dream house:** three floors, eight rooms built, three playgrounds. Then the child furnishes it their own way and approved buddies can visit.

## The house

| Floor | Rooms | Playground |
| --- | --- | --- |
| 1 | **Bedroom** (day one), living room, kitchen | **Garden:** swing, slide, seesaw, hopscotch, scooter |
| 2 | Study room, guest room | **Play room:** ball pit, trampoline, climbing blocks |
| 3 | Art and music studio | **Roof terrace:** telescope, kite, star floor |

The front is open like the library, so the child sees the whole house and Koda in it. Stairs come with floor 2, the lift with floor 3.

## Building and coins

Each room is built in three parts: **1 walls and floor → 2 paint, windows and door → 3 furniture and playthings.** Koda puts on a helmet, the part drops into place, and the house is a little bigger.

| Build | Coins (3 parts) | Total so far |
| --- | ---: | ---: |
| Living room | 300 | 300 |
| Garden playground | 400 | 700 |
| Kitchen | 400 | 1,100 |
| Floor 2 and stairs | 300 (one part) | 1,400 |
| Study room | 400 | 1,800 |
| Guest room | 500 | 2,300 |
| Play room | 600 | 2,900 |
| Floor 3 and lift | 500 (one part) | 3,400 |
| Studio | 700 | 4,100 |
| Roof terrace | 900 | **5,000** |

That is 26 parts, 100 to 500 coins each. A child who earns the daily maximum (about 120) finishes in about 6 weeks; one who earns half of that, in about 12 weeks. These are first numbers: before H2 they are checked against what children really earn, and the owner can change each price.

- The child chooses the order inside a floor. The next floor opens when two rooms below it are finished.
- **My dream house** card: how much is built (for example 9 of 26), the next part, and how many coins are missing. One tap goes to today's plan.
- The first part is cheap (100 coins), so a new child builds something within the first days.

## Study hard, in a healthy way

1. **Coins come only from learning,** with today's fair amounts and daily maximum. Play, walking and visits never pay, so nobody gains from staying up late.
2. **Learning is never locked.** All lessons stay open from Learn and the plan. A room only adds a nice place to do them.
3. **Nothing is ever lost.** What is built stays, also after days away or when a plan ends. No countdowns and no "your house is falling down".
4. **Coins cannot be bought with money.**
5. **Fair for every child.** Coins are already fair by level, so a child who finds maths hard builds as well as a strong one.
6. **No comparing houses.** A buddy sees a friend's house only when visiting; there is no ranking.
7. **Children who already use Koda** keep their room, layout, furniture and coins. Their room is the bedroom, and they build from there like everyone.

## Two kinds of activity

- **Play:** Koda swings, slides, bounces or cooks. Short, for fun, **no coins and no XP**. It counts in the parent's daily time.
- **Scooter** (owner's idea, 2026-12-24): comes with the finished garden. Koda wears a helmet and rides on the pavement in front of the house. Four activities: ride around, weave through cones, jump the ramp, and **find the answer**: a short sum with three gates, and Koda rides to the one the child picks. The first three are play (no pay). Find the answer uses questions from an existing lesson and pays as that lesson does. Later: colours in the Shop, and riding in the City to get around faster than walking.
- **Koda is always the child's own character** in the clothes they chose, moved by the app's own avatar code (as in the mock).
- **Learn:** one sign in a room opens an **existing** lesson of 2 to 5 questions, for the child's age, from today's plan first. It pays exactly as anywhere else.

| Room | Learning it opens (all exist today) |
| --- | --- |
| Kitchen | Measurement, Market Day, Fractions |
| Study room | Today's plan, Read |
| Garden | Counting, Addition, Subtraction |
| Play room | Tile Match, Tangram, Sudoku, Box Split |
| Studio | Write (tracing and colouring), calm sounds |
| Roof terrace | Wonder Lab (science), Observation |

A lesson that is not published, or not for the child's age, is not shown.

## How it is built

- **Reuse:** stairs, lift and "see all floors" from the library; furniture, moving pieces and the saved layout per room (the server already takes 8 rooms, and 7 can be furnished); Shop buying; doors, seats, day and night.
- **New:** the growing house, "house part" as a thing to buy, building moments, playthings and Koda's moves on them, House Studio for the owner (prices, on or off).
- **Buying is online,** checked by the server: right order, enough coins, never charged twice. What is built works offline and shows on every device.
- **Light on phones:** only Koda's floor is drawn in full. Never more than the City draws today (about 150,000 shapes). Plain Home stays for slow phones and parents.
- Shared kit parts, English and Khmer, 390px, less motion, no emoji and no yellow.
- **Where:** `src/world/house/` (floor plan and parts as data, one file per room), playthings in `kit/world3d/props`. `homeRoom.ts` is one large file; H1 first makes its bedroom a room of its own, with its tests unchanged.

## One module: the house and the furniture sets

Owner's request, 2026-12-24: join the house and today's **Furniture sets (preview)** into one flexible module. Design to look at: the "Koda's house looks" mock.

**A look is one entry of data** and dresses everything together: walls, floor, windows, roof and base outside, the furniture inside, and the surprise a finished set brings.

| Look | Outside | Furniture | Surprise |
| --- | --- | --- | --- |
| Starter | Violet roof, square windows | The free pieces | Flags |
| Khmer house | On stilts, curved red roof, shutters | Today's `khmer` set | Red lanterns |
| Space | Silver dome, portholes | Today's `space` set | A floating planet |
| Sea (example) | Blue roof, round windows | Colours only, no new shapes | Flags |

**For the child**

- Pick a look for the whole house or for one room, so rooms can differ. **Painting is free**; it is part 2 of building a room.
- Matching furniture is bought piece by piece with the same Shop items and prices as today. A piece not bought yet shows in its starter form, so a room is never empty.
- All pieces of a room's set: the surprise appears. It pays no coins.
- Changing the look never loses a bought piece; it is there when the child changes back. Short of coins: "Learn and earn".

**How it stays flexible**

| Data list | One entry holds | Adding one needs |
| --- | --- | --- |
| `looks` | Colours, roof, window, base, surprise, furniture set | One entry; new code only for a new roof or window shape |
| `rooms` | Name, floor, size, places, price of each part, lessons it opens | One entry |
| `pieces` | A furniture shape (exists: `HOME_PIECES`) | One entry |

- Module: `src/world/house/` with `looks.ts`, `rooms.ts`, `shell.ts` (draws any look), `houseScene.ts` and `index.ts` as the only door in. Reuses `house/style.ts`, `furniture.ts`, `roomKit.ts` and `homeStyles.ts` as they are.
- The Khmer and Space sets, the Shop's `room-<shape>-<style>` items and what children own keep their ids.
- **House Studio** (Shop Studio) turns a look or a room on or off and sets prices. "Furniture sets (preview)" leaves the room menu when H1 is in.
- The server checks look, room and piece ids against one list written from the app's data, as avatars do now.
- A test builds every look with every room, so a new entry that does not fit fails before it ships.

This is part of H1 (looks and shell) and H2 (buying); H6 becomes "more looks and pieces".

## Steps

Everything stays behind an Admin switch, off, until the owner turns it on. Until then children keep today's room.

| Step | What | Done when |
| --- | --- | --- |
| **H0** | **Mock:** the house on day one, half built and finished, on a phone and a computer | The owner says yes |
| **H1** | **The growing house:** any mix of built and unbuilt rooms, stairs, lift, whole-house view. Today's room is the bedroom | Koda walks to every built room; an old layout is identical |
| **H2** | **Building with coins:** parts, prices, server check, the building moment, dream house card, House Studio | Built once, shown on two devices, never charged twice |
| **H3** | **Floor 1:** living room, garden playground, kitchen, learning signs | A new child can go from day one to a full floor 1 |
| **H4** | **Floor 2:** study room, guest room, play room | Light on a phone; signs open the right lessons for ages 5 to 12 |
| **H5** | **Floor 3:** studio, roof terrace | The full 26 parts work from start to finish |
| **H6** | **Furnish it:** pieces and styles for the new rooms in the Shop and mall | A child buys and places one; the owner prices it |
| **H7** | **Guests:** a real buddy visits | Two phones, two test children, only buddies parents approved |

The house can open to children after H3: floor 1 already gives 9 parts to build, floors 2 and 3 show as "coming".

## Questions for the owner

| # | Question | Advice |
| --- | --- | --- |
| Q1 | How long should the whole house take? | About 6 to 12 weeks (5,000 coins) |
| Q2 | Does the child choose the order? | Yes, inside each floor: it is their dream |
| Q3 | Should clothes and furniture stay in the Shop beside it? | Yes. The child decides: build, or spend |
| Q4 | Can a parent help, for example with a house part as a reward? | Later, through parent rewards, so the house stays the child's own work |

## The house grows (owner, 2026-12-24)

Mock: "Koda's house looks" (second design). This replaces "all rooms from the start".

- **Start small.** A new child has one real little house: the bedroom, a roof, a front door and a path. Every other room is built with coins from lessons.
- **Rooms and mock prices** (tune before launch): living room 300, rest room 350, study room 400, guest room 500, studio 700. Order: living after bedroom; study and rest room after living; guest after study; studio after guest. Names on the way: Small house, Family house (3 rooms), Dream house (6 rooms).
- **A real house from the street.** Outside walls with the look's own material (boards, planks, bricks, stone, panels, plaster), roof tiles, windows, flower boxes, front door, bushes. The front swings open to show the rooms. The roof, terrace and balcony always sit on what is built so far.
- **Nine looks:** Starter, Khmer house, Space, Cottage, Farmhouse, Town house, Villa, Castle, Sea. Painting is free. One look is one line of data, so more can be added.
- **Colours** are the Shop's stand colours (`STAND_COLOURS` in `src/lib/storeDesign.ts`), for each room and for the outside. No yellow.
- **New furniture:** study desk (computer, book, pencils, lamp, chair with a back), toilet, sink, bath. Each needs a shape in the furniture kit and tones for every set.
- **Lights:** a ceiling lamp per room, on or off; day and night, with windows lit from inside at night.
- **Effort, shown to friends.** A garden sign says "I built this with N lessons", and "Show friends" sends a picture of the house. Approved buddies only, through the same parent consent as buddy sharing. It shows lessons, never coins, and never ranks children.
- **Short of coins** leads to a lesson, as in the Shop.
- **To test in the app:** every look with every allowed set of built rooms, at 390 px (a wide, low house once pushed the mock's camera under the ground).

## Step 1 built: My house (2026-12-24)

One house only, the child's own, called **My house** (ផ្ទះរបស់ខ្ញុំ). The room children know is the **Bedroom** in it.
Admin → System → Koda World → **The child's house (My house)** turns it on; off keeps today's room (`world.house`).

| Part | Where |
|---|---|
| Rooms, prices, building order | `src/lib/houseParts.ts`, checked by the server in `services/shop.py` (`house-*` items); prices in Admin → Shop → Room Studio |
| Nine looks, six colours | `src/world/house/looks.ts`: a new look is one entry |
| What is in each room, what Koda does there | `src/world/house/rooms.ts`, `housePieces.ts` |
| Walls, windows, roofs | `src/world/house/shell.ts` |
| Style, colours, lamps kept on every device | `houseState.ts` (free, works offline, in the synced `roomLayout` record) |

Shared UI made for it, for any place (`kit/world3d/ui`): `GlassDock` (the card at the foot, tells the camera how
much it hides), `GlassTiles` (picture tiles), `GlassSwatches` (colour dots), `GlassCoins`; and `useSlowAsk`.

Next: matching furniture bought per room, then Show friends (approved buddies, with the parent's yes).

**Added the same day (owner's test):** the card folds to a round button (`GlassDock` `fold`, kept per device); Koda goes
in and out by a real front door, up the steps; the house stands on a street (`src/world/house/street.ts`: neighbours'
houses in the same styles, one row each, City people walking by who say hello, clouds, the city far off); every 3D
place waits on `WorldLoading` (Koda on the sky, no words, no flat picture).

## One connected world (2026-12-24)

- **One house everywhere.** The house on the City's plaza is the child's own: same look, colour and rooms (`src/world/house/ownHouse.ts`, drawn by `cityBuildings.ts`).
- **Koda walks, never jumps.** Every "Go outside", the bedroom's door, "Read a book", the Shop and a tap on the road take the same way: out of the front door, onto Koda City's street, to the place's own door. No gates. Coming back from the library starts at the library's door.
- **The house page is the house and its garden.** `street.ts` is only the picture round it, with the same two neighbours as in the City.
- **Friends visit.** A buddy who is at home has a Visit button in the friends list. They knock; only the child who lives there lets them in ("Come in" / "Not now"), and can say goodbye any time. Up to 3 guests. They can wave and dance: no typed words. Both children need online sharing on. Server: `house_visits.py`; Admin switch `world.houseVisits`.
- **Glass pages.** Discovery, Collections, Settings and the others use `koda-glass-app` (end of `src/index.css`) when a child's Home is the 3D world.
- **One look.** The house's street and the City take their colours, trees and light from `src/world/worldLook.ts`. Home stands in a row of neighbours' houses (`townHomes.ts`; one row each in `city/kodaStreet.ts` `homes`).

## One map (2026-12-24)

**The owner's rule:** Koda's house is the starting point, every place is on the same map, Koda always walks there, and the map has no end.

**Built:** Koda City is redrawn as the street in front of Koda's house: `src/world/city/kodaStreet.ts` (revision 4). The old plaza map (Classic 2 and 3) is deleted. The places themselves (the 3D mall, the three-floor library, school …) are unchanged; only where they stand is new.

| Street | What stands there, from left to right |
|---|---|
| Home Street | Fun Park, Library, a neighbour, **Koda's house**, a neighbour, Shop, School |
| Neighbours' Street | Six family houses, with Koda Plaza and its bus behind |
| City Street | Adventure Zone, Art Studio, Community, City Hall, Science Lab, AI Studio |
| Riverside, over the bridge | Café, Sports Center |

**One world (2026-12-24, owner):** the house and the City are one 3D scene with one camera (`src/world/town/`). The pages change over it; the picture never leaves the screen. Koda walks on from where Koda stands: no second door, no fade, no loading. Tapping a door goes outside at once; "Go outside" asks where to.

**A calm camera (owner: "like dizzy"):** while Koda walks the eye only slides along (`kit/world3d/chase.ts`). It does not turn or zoom on the way, and never jumps in speed. At a door it comes one slow step closer, from the same side.

**Real buildings, wide apart (owner: "not like house"):** `src/world/city/placeLooks.ts`, one function a place, drawn with `buildParts.ts` (many bricks, few draws). The Library has three floors of books, the Shop two floors of glass and a corner tower, the School a clock tower, AI Studio a robot's face, the Science Lab a dome, a flask and a rocket, and Adventure Zone is a forest with a tree house. In the middle of the roundabout a world turns on an open book (`cityLandmark.ts`) instead of the bear.

To move a place, change its `x` or its `street` in `sites`. A new district is a new street. The app refuses a map where a door cannot be reached.

| Step | What the child sees | State |
|---|---|---|
| H1 | Out of the front door and on along the street: one scene, one camera | Built |
| H2 | Home opens on the street itself, and a small map shows every place | Next |
| H3 | The Library and the Shop look outside like they do inside: three floors, two floors | Built, with every other place |
| H5 | Koda rides a scooter in the City | **Built 2026-12-25.** Four scooters in the Shop (kind `ride`, 500 coins each, on the "Scooters" stand); a child who owns one gets the scooter button in the City. Riding is a kit tool (`activities/riding.ts`: scooter, helmet, push and glide, lamp at night). Every door in the City has scooter parking (`props/scooterStand.ts`, `cityParking.ts`): Koda walks to the scooter, gets on, and leaves it there when going in or getting off. Later: a bike, and scooter activities in the garden |
| H4 | New neighbourhoods go on for ever around the centre | SC16 (Kakada, K2 to K6): the centre of that endless city is this map |

Friends' visits, knocking and the front door stay as they are. Study is never behind a walk: the day's plan is one tap away everywhere.

## The bedroom matches the house (owner, 2026-12-25)

- The bedroom wears the house's look: floor, walls, window shape, front door, and starter furniture in the house's colours. Pieces bought in a style keep their own. Its colour is the child's own choice, else the house's paint.
- Every room built adds something fancy to it: 2 a lamp, 3 wall lamps, 4 a big rug and pillars, 5 a chandelier, 6 long drapes and small stars.
- Code: `src/world/home/roomShell.ts` (`buildRoomShell`, `matching`), `useRoomDecor` in `houseState.ts`. A new look needs no code here.

## One scene, real rooms (owner, 2026-12-27)

The owner's pictures: modern villas with wood, stone, tall glass, a patio, balconies. "It should be one scene for house."

- **One house, one scene.** The bedroom is a room in the house like the others; no second screen. `KodaHomePage` is only for when the house switch is off.
- **Koda walks.** `rooms.ts` knows which places are next to each other (`houseWays`, `wayTo`); Koda goes through each door and up or down the stairs (`stairs.ts`), and the eye goes along. The same room tapped again: Koda is there at once.
- **Hall and stairs** come free with the living room and go as high as the first column. Neighbours' small houses have none (`hall: 0`).
- **New rooms:** balcony (450 coins, after the bathroom and guest room) and roof terrace (600, after the dance room): `open: true`, no walls. A new room is one row in `rooms.ts`, one in `houseParts.ts`, one in the server's `HOUSE_PARTS`, its icon and its name.
- **The modern villa** (`modern.ts`, any look with `modern`) is the look of a child who has not chosen one. Each part belongs to a room, so it grows as the child builds.
- **Furniture** stands in fixed spots. The child chooses which of their pieces stands in each (`put` in the house style), or buys one there. Where things stood in the old room is kept, not used in the house.
- **Things can be tapped:** Koda sits, sleeps, washes, looks; a lamp goes on or off.
