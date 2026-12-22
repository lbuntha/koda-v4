# Learning music · plan

Owner request, 2026-12-22: good music for learning that the owner uploads later. This is app-wide. It covers Koda City, lessons, reading and practice, not only SC13. Nothing is built yet. Plan first, then build one step at a time with the owner checking each one.

## What the child gets

- Soft background music while they learn and walk around the City. It is calm for reading and focus, and brighter for the street and games.
- The music dips under Koda's voice and under recorded book audio, then comes back.
- No music in practice or tests unless the family turns it on. Practice stays plain, as in the counting kit.
- Children can turn it off with one tap, and parents can turn it off for good.

## What the owner gets: Music Studio

A menu page beside Voice Studio and Image Studio. Only the owner (`content:all`) publishes. Creators can upload drafts.

- **Upload** a track (MP3, M4A or OGG; WAV converted on the server). The server stores it in music quality: stereo, about 96–128 kbps. It does not use `audio_store`'s 32 kbps speech setting.
- **Each track has:**
  - a name
  - a mood: calm, focus, happy or adventure
  - a length
  - whether it loops
  - its licence, and who owns it. This is required before publishing; the owner confirms Koda may use the track.
- **Assign** tracks to places by mood: each City place (Library = calm, street = happy, and so on), Read, lessons by subject, and the morning reveal. Assignments live in a system setting so they can change without a new app version.
- **Preview** in the Studio with a phone-sized player, then publish or turn a track off. A track that was published is turned off, never deleted.

## Rules

- **Offline first.** A phone downloads only the tracks it is assigned, once, and keeps them in a small cache with a size cap. With no network and nothing cached, it stays silent and never waits.
- **Small and fair on data.** Tracks download on Wi-Fi by default, and a parent can allow mobile data.
- **Volume.** The default is low, under the sound effects. One volume setting is shared by the whole app.
- **Ducking.** Music fades under Koda speech, voice clips and book audio, and under the City sound kit's bus bell or chime.
- **Settings:**
  - Family settings get "Learning music" on or off and a volume.
  - Admin gets a default for new families (off until the owner has uploaded tracks).
  - The child's quick toggle sits in the round and City controls.
- **Licences.** Only tracks the owner has the right to use. No streaming from outside services. All text is in every content language (`textFor`), and track names are content.
- **Fits the kit.** One shared player (`src/lib/music`, used by kit chrome and `kit/world3d`), so skills and places only name a mood.

## Steps

| Step | What | Done when |
|---|---|---|
| MU-0 | Server: `music_tracks` collection, upload and convert, draft or published or off, licence field, owner-only publish, files served with caching | Tests cover the rights and the licence check |
| MU-1 | Music Studio page: upload, details, preview, publish, plus the place/mood assignment setting | Owner uploads a test track and previews it on a phone |
| MU-2 | The shared player: offline cache with a cap, Wi-Fi rule, ducking under speech, voice clips and book audio, plus family and child settings | Tests cover silence offline, ducking, and the off switch |
| MU-3 | Wire it in: City places, Read, lessons by subject (not practice), and the morning reveal | Owner phone check in English and Khmer |
