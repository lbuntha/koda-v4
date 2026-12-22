# SC13 · My City and visiting lessons

Local work based on eb23c2c8. The owner accepted the tree for now. Further art refinement and a physical phone check are pending. Chrome rendered these 390 × 844 views with the City scene, fixed daylight, a close camera and synthetic stages. The page controls and avatar were omitted.

| Start | First night | Second night | Third night |
| --- | --- | --- | --- |
| ![Seedling](tree-0.png) | ![Sapling](tree-1.png) | ![Tree](tree-2.png) | ![Mango tree](tree-3.png) |

One finished book or completed Library passage marks tonight's growth. The dotted outline glows mint when today’s learning is done. A new stage appears after local midnight. Reading three different days earns the fruiting tree. Rest days cost nothing. No new rewards are issued. The pilot counts new completions from installation onward.

The device and sync server keep the earliest three distinct learning dates per place. Roll out server support for the cityGrowth document before enabling clients. Maths grows School and Shop, the Market Day skill grows Shop, science grows the Lab and tracing grows School. The four scenes use the shared stagedProp kit.

Visit rules take local minutes and a repeat interval in calendar days. Default school hours are 07:00–17:00 Monday through Saturday, split at noon for a half day. Flexible shifts have no fixed exclusion. Parent hours apply every day. Admins can change the start, half-day split, end and each school day in Koda World. The City and weekly parent summary read these settings.

## Suggested retention check

Compare the share of first-time readers who finish another book on the next local day with the same measure before the pilot. Exclude preview traffic and readers whose full following day has yet to elapse. No new analytics are collected.

## Shared parts

- The system settings in `server/app/school_hours.json` seed Koda World and provide the offline defaults. Admins choose quarter-hour times and toggle individual weekdays. Only the schedule clips visit windows. Regular lessons stay available.
- The client and server share `server/app/city_growth.json`. Each place lists its qualifying subjects, kit artwork and ordered stages. Keep the order stable for existing learners. The matching kit builder supplies one dotted outline per unlock and can grow the same object or add new pieces.
- City Studio → Visits and growth opens the current program. Each creator can save a draft. Only the owner can publish. The shipped program in `server/app/city_program.json` has five recurring weekday visitors and two weekend events. Each lesson has two questions and the editor supports up to five. Update all configured languages before publishing.
- Visiting lessons use the standard tracker, first-try scoring and coin listener. The Visitors book stores the last meeting day privately on this device. Only growth dates synchronize through the new document. The morning reveal can be acknowledged separately on each device.
- The weekly email includes the coming week. The existing parent notification opens the child report with its schedule. The notification preferences and push wording are unchanged.

## Owner phone check

Use a test learner. Check English and Khmer on a portrait phone, then turn it sideways.

1. Finish a book. Confirm the mint outline, a single stage after midnight and no growth from reopening the book. Check that the reveal opens My City once.
2. Visit the market, lotus garden and science station from My City. Check that walking, door choices and the regular plan remain available.
3. Open a visitor and leave early. Finish the lesson on a second try. Check that only lesson completion pays and the Visitors book marks the meeting.
4. Check a morning shift, an afternoon shift and a weekend bedtime. Change the school split and a day in Koda World. Confirm the timer and week ahead respect those changes when settings refresh.
5. Check that the evening preview opens the book, a missed event returns, and a second learner sees only their own city.

## Browser evidence

Chrome rendered the City page in a 390 × 844 frame with a synthetic learner and local time. The interface uses the production stylesheet and bundled Khmer font. Scroll the panels to see more places and visits.

| City | My City | Visitors book | Lesson |
| --- | --- | --- | --- |
| ![City](city-en.png) | ![My City in Khmer](my-city-km.png) | ![Visitors book](book-en.png) | ![Khmer lesson](lesson-km.png) |
