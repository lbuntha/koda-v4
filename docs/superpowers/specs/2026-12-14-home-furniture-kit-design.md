# Home furniture kit: Koda rearranges the room, furniture from the Shop

Approved in chat 2026-12-14 (owner: "yes, it is good design. pls proceed").

## Why
The child's room should become *theirs*: they buy furniture with coins earned
from learning and Koda moves it about. Coins still come only from learning.

## Approach (picked: A)
- **A. Marked spots (picked).** The room has fixed places (slots) along the
  walls. Tap a piece, the places it fits glow, tap one: Koda walks over and the
  piece floats there (a piece already there swaps back). Always tidy, never
  blocks the door or the front of the room where Koda's face shows, easy on a
  390 px phone.
- B. Free placement on a grid (drag and turn anything). More creative but
  fiddly on a phone and needs walk-path rules. Left for later: slots sit on
  room coordinates, so a grid can replace them without rebuilding pieces.

## Design
**Kit (`src/skills/kit/world3d/house/`)**, data in, no room of its own:
- A *piece* carries everything a place needs to use it, in its own frame
  (front = +z): footprint solids, walk-round obstacles, where Koda stands,
  a seat, a bed, surfaces to put things on, a size class, an optional role
  (the Home corner it opens), and hooks (`dusk`, `tuck`).
- A *slot* is a spot in the room: position + the turn each size class gets
  there. `fits(slot, piece)`, `moveTo(layout, piece, slot)` (swap, or the
  other piece goes to storage when it cannot fit back), `sanitise(saved)`.
- `placed(piece, slot)` turns the local frame into room space; the room
  rebuilds obstacles, solids, bed, stool, desk spots and stands from it.
- Moving: Koda walks to the piece, points, it lifts and floats along an arc
  to its new slot (0.9 s), settles with a little bounce; reduced motion: at once.

**Home room**: today's furniture becomes pieces (wardrobe, mirror, shelf, desk,
bed, plant); the play mat stays put (Koda's home spot). Eight slots: left wall
back + front, back wall left/right (wall pieces), back centre (bed or small),
right wall back (big), back-right corner and front-right (small).
The layout is saved per child on the device.

**Arrange mode (page)**: "Move furniture" in the room menu. Tap a piece, then a
glowing place. Done closes it. Sleep, study and panels are closed while arranging.

**Shop (phase 2)**: a new kept kind `furniture` (client `KINDS`, server
`KEPT_KINDS`), value = piece id. Owned pieces not in the room wait in a tray in
arrange mode; tap one, then a place. Today's pieces stay free (starter set).
New pieces: a few decor pieces (bean bag, toy box, bookcase, floor lamp).

## Non-goals now
Free grid placement; syncing the layout across devices (device-only first);
room walls/floor colours; pieces in Koda City.

## Constraints
No yellow, no emoji; English + Khmer for every string; phone first (390 px),
Koda's face shows; build in the kit; coins only from learning.

## Update 2026-12-15: Shop furniture that scales (agreed with the owner)
- **Item = shape + colours + set**, not one item per piece id. A *shape* (bed,
  desk, wardrobe, lamp, rug, picture...) is code, built once in the kit; a
  *style* is data: the shape's named colour parts (`palette`) plus a few
  shape options, and the set it belongs to. The owner makes new styles in a
  Room Studio (like Wardrobe Studio) without a deploy; only a new shape needs code.
- **Sets**: Starter (today's, free), Khmer house (wood, rattan, krama check,
  lantern, woven mat, Angkor picture), Space, Ocean, Garden. No yellow.
- **Layout syncs per child** (changed from device-only): bought furniture must
  survive a change of phone. A doc kind per learner, last write wins.
- The room stays 8 places + rug + wall picture; the rest waits in storage,
  so a slow phone draws the same amount however much a child owns.
- **Shop in the room**: a glass panel; "Try it in my room" shows the piece in
  its place for a moment before buying; Koda carries a bought piece in.
- Open: starting prices (against the daily coin cap), whether a full set pays a bonus (no, at first).

**Phases**: 0 preview the Khmer house and Space sets in the room (owner only,
judged on a phone); 1 `furniture` kind + styles + layout sync + storage tray;
2 glass Shop panel with Try / Buy; 3 Room Studio; 4 rug and wall-picture places.

### Phase 1 built (2026-12-15)
- Shop kind `furniture` (kept, not worn): one item per styled piece, id `room-<shape>-<style>`,
  value `shape:style`. Prices: bed 400, wardrobe/desk 300, mirror/shelf 200, plant/toy box 150
  (daily cap 120). Shipped pieces are for sale even from a shop the owner saved before
  furniture (client `sanitiseShop` and server `find_item` add missing ones). Not in the
  owner's Single items list: prices and looks move to the Room Studio (phase 3).
- Not on the child's Shop page yet: buying comes with the glass room Shop (phase 2).
- Layout = synced learner doc `roomLayout`, `{rooms: {home: {slot: piece}}}`, newest wins;
  server checks the shape (≤ 8 rooms, ≤ 32 places). The old device-only room carries over.
- Owned pieces = starter + bought (`ownedFurniture`); bought ones wait in the toy box, a piece
  not owned never shows; a pulled layout redraws the room (not while moving furniture).

### Pictures + Phase 2 built (2026-12-15)
- Kit `house/thumbs.ts`: any 3D thing drawn once on the phone into a small picture (one
  offscreen renderer per batch, then freed). `world/home/pieceThumbs.ts` + `PieceThumb`
  give every piece a picture; the arrange bar shows one scrolling picture row (room pieces,
  a box sign, then box pieces with a dashed edge) so the floor stays in view.
- Room Shop (`panels/FurnitureShopPanel`, data-driven): menu "Furniture shop" and a toy-box
  button; set tabs, picture tiles with prices, "Yours"; a piece large with Try / Buy.
  Try = `tryPlace` (replaces the same kind of piece, else first place it fits), not saved,
  a bubble with Buy / Not now (short of coins: how many more, and Back to the shop).
  Buy = server `/shop/buy`; bought → Koda brings it in and the room saves.

### Phase 3 (first part) built (2026-12-15): Room Studio prices
- Shop Studio has a **Room furniture** tab (`shopAdmin/RoomStudio.tsx`): one set at a time
  (Khmer house, Space), each piece with its picture, price and for-sale switch, plus
  "Use for every piece" to price a whole set at once (to test a purchase: price a set at 1).
- Saves into the shop rule like every other item; `/shop/buy` reads the saved price.
- New looks and new sets (Ocean, Garden) made in the Studio are still to come.

### More furniture in the room (2026-12-15, owner chose "empty spots")
- A room is a kit `RoomPlan` (`{id, slots, start}`): its own places, which are also its cap on
  pieces. Koda's Home is `HOME_ROOM`; another room with different places is data, not code.
- Home now has 11 places, 4 empty at first: back middle (bed, wardrobe/desk, small), and three
  small ones (in front of the play mat, left and right; by the desk). All show above the bar
  while moving furniture; Koda waits in the front corner by the door meanwhile.
- A role is "at least one", not "exactly one": two beds or two wardrobes are fine; the last
  bed can still never be put away. Tapping a second bed (`spot:bed#bed:khmer`) makes it the
  one Koda uses.
- A bought or tried piece goes into an empty place it fits; with none free it swaps the same
  kind of piece (old one to the toy box), as before.
