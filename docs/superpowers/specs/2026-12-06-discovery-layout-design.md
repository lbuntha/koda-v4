# Discovery page layout — admin setting (approved 2026-12-06)

**Why.** The owner wants the Discovery (was Learn) tiles to be a configurable list,
so new courses (e.g. Programming) can be introduced and placed without code.

**What.** One deployment setting `learning.discovery` = `{"items":[...]}`, edited on
Admin → "Discovery" tab. Each item: `id` (tile id: `books`, `trace`,
`subject:<id>`, `course:<id>`, `game:<id>`), `hidden`, `labels` ({lang: name}),
`picture` (Art id or uploaded `photo-…` key), `tone` (cyan|indigo|purple|pink|emerald).

**Rules.**
- Saved order first; tiles not in the list (new subject/course/game) follow in the
  default order (Math · Reading · Writing · other subjects · courses · games · More skills).
- Items no longer present (deleted subject, unpublished course) are skipped.
- Empty/absent setting = today's order. "Reset to default" saves an empty list.
- Uploaded pictures go through `uploadPhoto` shrunk to 256px; cached offline.
- A rename applies to its language only; other languages keep the app wording.
- Server validates ids, lengths, art/photo key shape, tone; edits need `system:write`.

**Approaches.** (A, chosen) one JSON setting + its own admin tab, like Rebus Rush.
(B) per-tile menu_items rows like the sidebar menu — rejected: tiles are derived
from subjects/courses/games, a second store would drift. (C) extend the subject
catalog — rejected: Reading, courses and games are not subjects.
