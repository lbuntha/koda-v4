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
