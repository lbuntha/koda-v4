# Admin: 5 tabs, one job each

Goal: the owner finds and changes any setting in a few seconds, on a phone or a
computer, and nothing dangerous sits beside an everyday switch. MVP first;
the Content page waits until content work starts.

## Rules

1. Group by the job, never by how it was built.
2. One setting lives in one place. Other pages link to it.
3. Every setting shows its name, one plain sentence, and the right control (switch,
   number, time, choice). No JSON or raw text boxes.
4. Rarely used settings fold under "More". A changed setting says "Changed" and can go back to its default.
5. The server's list (`system_defaults.py`) stays the only list. Each setting gains
   `tab`, `control`, `advanced` and `order`, so a new setting needs no new screen.

## The 5 tabs

| Tab | Shown first | Under "More" | Comes from |
|---|---|---|---|
| Learning | Discovery page, Teaching Library, Play lessons together | Rebus Rush times and points | Discovery, Teaching Library, Rebus Rush tabs; `group.skills`, `rebus.*` |
| Rewards | Stars rule, coins, link to Shop Studio | Streak | Stars & coins, Shop tabs |
| Plans | Prices, 3/6/12 months, free offer, free minutes, subscriptions | | Billing tab; `plan.*` |
| Koda World | 3D home, child's house, friends' visits, music, sounds, link to Events | City times, thirsty days, online-check seconds | `world.*`, `presence.*`, `music.scenes`, Events menu entry |
| System | Open sign-up, notice to everyone, maintenance, sync | API keys and default models, content owners, confirm email later | System, API keys, Content owners tabs; `account.*`, `sync.*`, `system.*` |

## Leaves Admin

- Notifications: its own page goes from 9 sections to 3.
  - **Messages**: one row per message with Phone and Email switches, its time and wording.
  - **Send now**: announcements.
  - **History**: what was sent, and who was skipped and why ("email not confirmed"), devices.
- "Erase all progress" and "Clear registrations" move to Data Cleanup, behind a typed word.
- Retired: the Ask Koda chat, voice and price settings (families have no AI),
  `learning.subjects` as a setting, `world.furniturePreview`. Check every use first;
  stored values stay and older apps keep the answers they expect.
- Sidebar: Events opens inside Koda World; Teaching Library is no longer its own entry.

## For growth

- Search across all settings.
- History: who changed what, when, from and to; undo. Keys only say "changed".
- Lists (subscriptions, users) are paged and searched on the server.
- Settings are cached for families and refreshed after a change, so 2,000 phones do not re-read the database.
- Rights per tab later, when there is staff: one can manage Learning without seeing Plans or keys.

## Rules for scale (2,000 families and growing content)

- One shared part per job: `UIDisclosure`, `UISearchInput`, `UISettingRow`, `UIPagination`,
  `UIDataTable`. A new screen uses these; it never draws its own.
- A list that grows is paged, searched and sorted by the server, 50 rows at a time, on an index.
- A list never stops silently: it pages, or it says there is more.
- Hourly jobs go through every family, not only the first page (fixed 2026-12-26).
- A big panel loads only when it is opened.
- To review next: art pictures (up to 20,000 rows at once), Rebus and path stops (5,000), and
  the settings every device downloads each time it opens.

## One name per page (2026-12-26)

`nav.<id>` in `en.json`/`km.json` is where a page's name is written. The server's menu, the app's
first menu and the page's own title say the same (`menuNames.test.ts`). Capitals are only a look
(`MENU_NAME` in `themeSystem.ts`), the same on phone and computer. A menu row typed all in capitals
gets its shipped name back at the next start; a name written normally stays.

## Steps

| Step | What | Done when |
|---|---|---|
| 1 | Server: `tab`, `control`, `advanced`, `order` on each setting; retire the unused ones | Tests: every setting has one home; old apps still get their values |
| 2 | One shared settings row and section; the 5 tabs; old links still open the right tab | Phone 390px and computer, English and Khmer |
| 3 | Search, "Changed", back to default | Typing "email" or "coins" finds it |
| 4 | Notifications: 9 sections to 3 | Every switch today is on the table; skipped emails show why |
| 5 | Erase actions to Data Cleanup, typed word | Tests |
| 6 | Change history and undo | Tests |
| Later | Content page: one file format for Claude, OpenAI and Gemini agents; draft, check, review, publish many | When content work starts |
| Later | Rights per tab | When staff join |
