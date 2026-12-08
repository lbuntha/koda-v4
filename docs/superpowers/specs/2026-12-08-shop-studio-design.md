# Shop Studio and pictures in SVG, PNG and WebP: design

Date: 2026-12-08. Owner asked: "a separate shop studio with its own shop image
studio … it is supposed to support svg, png/webP. majority WebP is good for
image size and SVG as you can see them."

## Why

The owner will draw many avatars and collections. Today a picture is made on
the Art page (SVG only) and sold from Admin → Shop: two places, one format.
Goal: one place to make, sell and look after shop things, with WebP as the
usual picture format and SVG still welcome.

## Decisions

1. **Shop Studio is its own page**, like Puzzle Studio and Language Studio:
   Collections, Single items, and later Parent rewards and simple numbers
   (bought this week per collection). Admin → Shop becomes a link to it.
   Only `system:write` (the owner) sees it.
2. **One picture library, not a second one.** The Studio's "Add pictures"
   saves into Art under the collection's category, so a picture is fixed
   once and is right everywhere (shop, avatar picker, Home).
3. **Art takes SVG, PNG and WebP.** PNG is turned into WebP in the browser
   before upload (smaller; one raster format to serve). Many files at once
   by drag-and-drop or the file picker; each file's name becomes its id
   ("River Dolphin.webp" → `river-dolphin`), changeable before saving.
4. **Raster pictures are separate files, never inside the Art list.** The
   Art list is downloaded by every device and is already 786 KB for 468
   SVGs; 300 WebP avatars inline (~40 KB each) would add ~12 MB to every
   app start. So, like Library photos (`library_images`), each WebP is
   stored on its own (`art_images`) and served at
   `/v1/art-images/{id}.webp?v={rev}` with a year-long immutable cache; the
   list (`/v1/art-images`) carries only `{id, category, w, h, bytes, rev}`. `SvgAsset` draws an
   `<img loading="lazy">` for those, so pictures load only when on screen,
   and the browser cache keeps them for offline use after first sight.
5. **Limits:** WebP at most 256 KB and 1536 px on the long side (the
   browser shrinks larger ones before upload); the server checks the WebP
   header and size, as the badge work already does.
6. **Replacing a picture keeps its id**, so children who bought it keep it
   and see the new one.

## Coordination

Another session has uncommitted work adding a WebP `badgeImage` to badge
art (data URL inside the Art record, 192 KB, badge categories only). This
design generalises it. It should be finished and committed first, then
its badge images move to the separate-file store; until then this work
does not touch `server/app/routers/art.py`, `repos/art.py`,
`svgAssetsApi.ts` or `SvgAssetsPage.tsx`.

## Phases (each checked in the app at 390 px before the next)

1. Art images on the server: `art_images` store, upload/replace/delete,
   cached image route, list metadata; tests.
2. App draws them: `SvgAsset` renders WebP by URL; avatar, shop and Home
   work with WebP art; offline fallback to a plain tile.
3. Upload in Art: drag-and-drop many files, PNG→WebP, shrink to 1536 px, names → ids,
   category; replace a picture keeping its id.
4. Shop Studio page: everything from Admin → Shop moved there, plus "Add
   pictures" on a collection (phase 3's uploader, category preset).
5. Later, separately approved: parent rewards and sales numbers.

## Not doing

- A second picture library for the shop.
- Editing pixels in the app (draw in your own tool, upload here).
- Animated WebP/GIF.
