# Koda City online friends build plan

**Status** — M1 and M2 are implemented with one FastAPI process and in-memory presence. The local demo and M2 rollout have separate flags. The owner confirmed online visibility on the VPS. M3.1 is deployed on the VPS with personalized 3D avatars and all 13 City routes. Two-device visual acceptance is pending.

**Timing** — Build after the launch priorities (Khmer, parents, grade 1–6 math and reading), or only a small M1 demo first. On 2026-12-17 the VPS had 16 learners and 3 accepted buddy pairs, so most children would see only simulated neighbours until buddies are common.

> **2026-12-24:** the map is now `src/world/city/kodaStreet.ts` (revision 4, one street that starts at Koda's house). `classic.ts` and `classicV2.ts` are deleted; notes below about revisions 1 to 3 are history. See `docs/KODA_HOUSE_PLAN.md`, One map.

**Saved checkpoint — 2026-12-18.** Classic revision 3 is implemented locally through C3.1. All 108 automated tests and the focused TypeScript checks passed. Nine registry and destination checks also passed with revision 2 selected. [Aerial view](city/classic-03.jpg) · [District plan](koda-classic-03.svg) · [C3 and C3.1 handoff](#c3-and-c31-handoff--2026-12-18)

**Paused by request** — C4 (Phnom Penh) is deferred until the owner asks to start it. M3.2 remains paused.

**Smart City direction — 2026-12-18.** The [Smart City learning plan](KODA_SMART_CITY_LEARNING_PLAN.md) is saved for review. The next proposed development track is SC1–SC3 on Classic. Connect destinations, routes and arrival choices to Today’s Plan so children practice regularly, correct mistakes and see their growth. SC1-00 contracts are on main. SC1-01 recommendations, SC1-02 destination mapping, SC1-03 activity card, SC1-04 launcher tests and SC1-05 live integration are implemented locally. Integrated acceptance and device testing are pending. The [two-developer plan](KODA_SMART_CITY_TEAM_PLAN.md) includes GitHub setup, file ownership and parallel tickets for A and B.

**Remaining Classic checks** — Revision 3 has not been deployed to the VPS. Compare revisions 2 and 3 on the same phones, record load time, frame rate and memory, then verify river crossings, Home exits, busy doors and online redirects with Thana and Jutta.

**Resume prompt**

> Read docs/KODA_SMART_CITY_LEARNING_PLAN.md and the C3 and C3.1 handoff below. For Smart City development, read docs/KODA_SMART_CITY_TEAM_PLAN.md and use the SC1-00 contracts. A owns SC1 and takes SC1-06 after review and merge of SC1-01 through SC1-05. B owns SC2 and starts SC2-00 independently on main. Integrate at SC2-05 after SC1 acceptance and SC2-04. For Classic testing, verify the deployed build first. Deploy only when authorized. Record phone measurements, two-device results and rollback verification separately from local tests. Keep C4 and M3.2 paused until explicitly requested.

Work one phase at a time. Check a phase off after its completion check passes. Update this prompt and the handoff table with the next phase. Record local and VPS results separately.

## Product goal

Thana goes outside and sees approved friends moving through the same virtual city. When Sopheak heads for School, Thana sees Sopheak walk there. If Sopheak turns toward the Shop, the same character changes course. Arrival at the door and entering the building are separate actions. Other children can make independent trips concurrently. Simulated neighbours keep the streets lively even when no friends are online.

The design shares a friend's activity and destination. Each device animates the journey locally, so small differences in timing and paths are expected. No continuous position stream, real-world location or exact multiplayer physics is required.

## Facts this plan rests on (checked 2026-12-17)

- **One API process.** The VPS runs FastAPI as a single uvicorn process (`server/Dockerfile`, no workers). In-process memory is shared by every request, so no shared store is needed until there is more than one process.
- **A small, shared VPS.** 2 CPUs and 8 GB, shared with other projects. Every new container costs memory, updates and backups.
- **Polling already works there.** Play Together rooms poll once a second (`src/group/useRoom.ts`: `POLL_MS` 1 s, slowing to 3 s after misses, paused when the tab is hidden; `server/app/routers/rebus_rooms.py`), through the existing proxies and on phones with unstable internet.
- **Scale target.** Launch goal is 2,000 children. If 5–10% are in City at once, measure 100–200 concurrent clients and 100–200 polls per second before activity writes. Measure API query cost and 3D performance on low-end Android phones before expanding (see M3.2).

## How it serves Koda

Koda exists to help children study fast; coins come only from learning. City friends must support that, not compete with it:

- **A friend at School is a nudge to learn.** "Sopheak is at School. Go too?" leads to a lesson (M2).
- **No coins or XP from the City.** Walking, meeting or waving never pays. Learning inside a place pays as it does anywhere.
- **City time is screen time.** Time in City counts toward the parent's daily limit and the Free plan's minutes, like any other screen. Verify this before M2; the City code does not read play time today.

## Current structure to reuse

Recheck these entry points before editing. Keep the existing frontend, FastAPI service and MongoDB.

| Existing code | How to use it |
| --- | --- |
| `src/world/city/KodaCityPage.tsx` | Publish from the existing trip, walk, stop, arrival and successful entry callbacks. Preserve the stale-trip guard and Go in choice. |
| `src/world/city/cityScene.ts` and `visitors.ts` | Extend the current static visitor list with add, update and remove operations. Existing neighbours wander randomly. Friends follow received intentions only. |
| `src/world/city/places.ts` | Use stable CityPlaceId values, doors and existing translations. School and Shop are the first test destinations. |
| `src/skills/kit/world3d/activities/` and `avatar/` | Reuse roads, crowd steering, solids, door movement, actor and avatar loading. Keep networking outside the 3D kit. |
| `src/App.tsx`, `src/lib/sync/`, `src/components/friends/FriendsPage.tsx` | Active learner, screen transitions and later app-wide friend list. The kit's UI usePresence hook handles visual transitions. Give online presence its own module. |
| `src/lib/leaderboardApi.ts`, `server/app/repos/buddies.py`, `server/app/routers/leaderboard.py` | Reuse accepted relationships, block/removal rules and permitted buddy nickname. Existing leaderboard sharing alone does not grant live sharing. |
| `server/app/main.py`, `deps.py`, `security/`, `routers/`, `services/` | Match FastAPI authentication, permissions, tests and /v1 route registration. Existing group games keep their polling. |
| `src/group/useRoom.ts`, `server/app/routers/rebus_rooms.py` | The 1-second polling pattern (backoff, pause when hidden) to copy for presence in M1. |
| `server.ts`, `deploy/vps/` | Browser uses the same-origin /v1 proxy. Plain HTTP polling needs no proxy changes. A WebSocket (M3.2, only if measured need) would need upgrade routing through the dev path and the deployed proxies. |

## M1 — Smallest useful demo

**First decision to test** — Does seeing a friend move when they tap a destination make the city feel connected? Aim for a quick VPS demonstration with two signed-in test learners, two screens and the one existing FastAPI process. No new containers.

### Scope

- Use two synthetic learner accounts with an existing accepted buddy relationship. Require an explicit server-side test allowlist for both demo learners and an enable flag, off by default. Enable only for the named test pair on local or VPS test deployments. An empty allowlist grants nobody access. No real children or production sharing in M1.
- Show a small “1 friend in town” indicator and a distinct, named visitor using the current lightweight visitor model. Use approved nickname or a localized generic friend label. Neutral simulated neighbours stay unlabelled. Localize new child-facing strings in English and Khmer.
- Limit live sharing to the city screen. Show city entry, walking, redirect, cancellation, arrival, entering and leaving. Exercise School and Shop first. For unsupported destinations or leaving the city by another route, clear stale movement and presence.
- Defer custom outfits, a full list, other screens, chat, waves, invitations, public discovery and general rollout. Avoid a separate simulator in this first step. Two isolated browser profiles are enough to test the real connection.

### Build in this order

- [x] **1. Establish the test path.** Inspect current auth, buddy setup and local startup. Document a repeatable way to create or select the two test learners and connect them through existing buddy tools. Verify both profiles can enter City. Run the API with one worker. Keep secrets out of fixtures and logs.
- [x] **2. Make the scene react to data.** Add a keyed visitor reconciler to CityHandle. Feed it a small deterministic test sequence for join, walk, redirect, stop, enter and remove. Reuse the same actor across updates. Route from its current pose via existing roads. Invalidate previous movement promises on a new trip. Never open a remote friend's destination on the viewer's device. On removal dispose labels and owned resources, unregister from the crowd and cancel callbacks. Preserve the camera and local player's trip.
- [x] **3. Connect two clients.** Add a small FastAPI presence router and service with an **in-memory presence store** scoped to the API instance. Add a typed client in `src/lib/presence/` and a city adapter in `src/world/city/`. Use **1-second polling** like Play Together: post state changes, poll for a full authorized snapshot, back off after misses, pause while the tab is hidden. Independent of animation frames. Verify both send and receive through the frontend origin.
- [x] **4. Publish actual actions.** Send state when the local learner selects a place, redirects, cancels by tapping the ground, reaches the door or confirms entry. Send entry only after the local goIn succeeds. Clear the advertised destination for unsupported places. Remove presence on other exits, learner change or logout. Rejoin on return. Never echo remote visitors' actions as local events.
- [x] **5. Exercise real connections.** Run the acceptance script below, add automated coverage, and record results. Leave a short local and VPS runbook with exact commands, flags, test setup, URL, reset instructions and known limitations. Stop for feedback.

### M1 VPS checklist (no new containers)

- [x] Keep presence in API memory with expiry. MongoDB still stores the existing accounts, devices and buddy relationships. An API restart clears live activity and clients rejoin.
- [x] Pass the enable flag, demo pair and TTL through both Compose definitions. The default is off. The existing deploy script and proxies already handle the HTTP route.
- [ ] Verify the normal VPS deployment and rollback with the owner. Record the results separately from local verification.

### Implemented contract

- `POST /v1/presence` accepts version 1 commands. Join returns a server-generated session ID. Updates submit the session ID, increasing sequence number and current state. Clean exit sends leave. School and Shop are the only destinations. Unsupported destination choices publish idle.
- `GET /v1/presence` takes the session ID in `X-City-Session` and returns a complete authorized roster with a server revision per visitor. The GET renews the viewer’s lease. Both endpoints require the signed-in learner's bearer token. The server checks the exactly-two-learner allowlist, current accepted buddy relationship and learner/device status. Polling returns no live data after the next authorization check if a buddy is removed, blocked or a device is revoked.
- The latest join replaces a learner’s previous publisher. A replaced screen stops polling until City is reopened. The default lease is 60 seconds. Current street visitors are suppressed after about five seconds without a heartbeat, with a separate short window for confirmed door entry. Clients poll every second while visible, slow to three seconds and hide visitors after two failures, then rejoin if the lease is gone. City stays playable during failures. The demo uses a localized generic friend label.
- Confirmed entry stays visible to polling for up to 12 seconds, including after clean departure. A viewer animates it only for an actor already present for that session. Authorization loss, lease replacement or expiration clears the actor and cancels pending movement.

### Five-minute acceptance script after setup

| Step | Sopheak's screen | Thana's screen |
| --- | --- | --- |
| 1 | Open City after Thana | One labelled friend appears. Thana also appears on Sopheak's screen. |
| 2 | Tap School | Sopheak starts walking toward School without a refresh. |
| 3 | Tap Shop before arrival | The same actor turns from the current position. No jump back to the entrance or duplicate actor. |
| 4 | Wait at Shop | Sopheak waits at the door until the actual entry choice. |
| 5 | Choose Go in | Sopheak goes through the Shop door and leaves the street. Thana stays in City. |
| 6 | In Shop, tap Back to Home. In Koda’s room choose Go outside → Just walk around. Pick a destination, then tap the ground. | Friend reappears once and stops the old trip. |
| 7 | Reverse roles, refresh midway, then disconnect | Both directions work. Snapshot recovers the roster. No ghost after expiry. |

Try two isolated browser profiles first, then two physical devices using the same HTTPS VPS deployment. Record which were actually tested. Target visible response within about two seconds with 1-second polling on a healthy connection. Measure it before claiming success; if it feels slow, record the delay and which steps were affected before choosing a transport in M3.2.

**Required checks** — An unrelated third account sees nothing. Block, removal, expired login, invalid learner selection and disabled demo all deny access. Test reconnect, stale trip completion, duplicate sessions, background/resume and actor cleanup. Ensure the original neighbourhood, offline city, reduced motion and non-WebGL navigation still work. In reduced motion use stationary updates or a text status.

**Go/no-go** — Proceed only after bidirectional walking, redirect and entry are convincing and access checks pass, and only when the owner judges the timing right (see Timing). If motion looks wrong, fix the scene adapter before adding infrastructure. If the live transport is blocked, retain the deterministic scene tests and report the missing live verification explicitly.

### M1 local and VPS runbook

1. Use a local or VPS test deployment. Leave `CITY_PRESENCE_ENABLED=false` while preparing two synthetic learners in separate browser profiles. Two self-managed test students can use the existing Friends buddy invite and accept flow. For family accounts, use the adult views to connect the two child profiles, then sign in as those learners to test. Make sure each can enter City through Koda’s room → **Go outside** → **Just walk around**. Enable the 3D Home setting if it is off on the test deployment.
2. Obtain each signed-in learner ID from the authenticated `GET /v1/auth/me` response (`learnerId`). For local Docker put the values in the repository root `.env`. For VPS Docker put them on the test server in `deploy/vps/.env`.

   ```dotenv
   CITY_PRESENCE_ENABLED=true
   CITY_PRESENCE_DEMO_PAIR=first_learner_id,second_learner_id
   CITY_PRESENCE_TTL_SECONDS=60
   ```

3. Locally run `make dev-local`, or `docker compose up -d --no-deps api` when the stack is already running. Open `http://localhost:3001` (or the configured `APP_PORT`). For the VPS, use the existing `deploy/vps/push-from-mac.sh` or your regular image deployment and open the deployment’s HTTPS address. After changing only environment settings on the VPS, run `docker compose up -d --no-deps --pull never api` in its `deploy/vps` directory. Keep one API worker. The browser should show successful `/v1/presence` requests from the same app origin.
4. Run the acceptance script above. In one browser, look for the friend label and count before testing routes. A third signed-in synthetic learner should have no live indicator. For an unclean-disconnect check, turn off networking on one device and wait for its configured lease to expire. Restart the API and check that each visible City screen rejoins without reviving the previous trip.
5. To reset, leave City in both profiles and go outside again. To roll back, set `CITY_PRESENCE_ENABLED=false` and recreate the API container using the same command from step 3. City should still work and the buddy relationship should remain.

### M1 verification record

- The focused Vitest City, world3d and Friends suites passed (289 tests). The added scene check covers same-actor redirect, stop, arrival, confirmed entry and removal. The final City and presence rerun passed all 30 tests, including client coverage for hiding/resuming, rejoining after a restart and ordering entry before leave.
- Local Compose API tests for City and buddies passed (17 tests). They covered authorization, expiry and restart recovery, revocation, blocking, removal, generation replacement, stale writes and entry between polls.
- Two isolated Headless Chrome profiles on the development frontend saw each other in City. The viewer received the School walk, Shop redirect and entry, stayed in City, saw the friend return via Home and received the reverse-direction walk. The browser connection closed during the ground-tap check, so repeat that step on physical devices.
- A separate HTTP smoke test through the same frontend proxy verified both directions, denial for an unrelated learner, idle cancellation and confirmed entry after departure. The five write-to-snapshot measurements with an intentional one-second wait ranged from 1.15 to 1.98 seconds. These are HTTP measurements. Visual timing on physical devices is pending.
- API lint, service-worker type checking and both Compose config checks passed. The full frontend type check reported two existing errors in the local untracked Learn Khmer Studio previews and reported no errors in the M1 files. VPS deployment and the owner’s two-physical-device check are pending.

## M2 — Approved online friends

- [x] Add separate parent-controlled permissions for presence and public in-app activity, both off by default. Respect the existing account decision-maker rules. Require an accepted, unblocked pair with mutual opt-in. A status-only buddy may appear online but must never reveal a destination or street position. Recheck permission on every relevant change. Remove access on the next authorized snapshot after block or withdrawal.
- [x] Use the production permission policy when the rollout flag is on. Keep the M1 allowlist in demo mode. Store durable settings in MongoDB. Keep live travel state temporary. No public roster, precise lesson, score, device location, address, activity history, last-seen time or direct messaging.
- [x] Move the connection to the active learner session so it survives navigation. Use one shared store and selectors for City and FriendsPage. Derive online and away separately from activity. Treat a disconnected viewer as unable to refresh, and hide invisible users without explaining their privacy choice.
- [x] Add the existing glass-style Friends button, online count and accessible panel with approved nicknames, avatars and permitted activity labels. Include empty, reconnecting and reduced-motion states. Test in Khmer and English. Preserve existing Play Together and study feed.
- [x] Show “At School” or “Shopping” only after confirmed entry and when permitted. Clear stale activity on navigation. At Home or in private screens show only generic online status when enabled.
- [x] **Study nudge.** When a permitted friend enters School, offer “{friend} is at School. Go too?” — tapping walks the child there and on into a lesson. Gentle, dismissible, not repeated for the same friend and place within a session. English and Khmer.
- [x] **No pay from the City.** Assert in tests that City movement, meeting and presence events never create coin or XP entries.
- [x] **Screen time.** Count City time toward the parent's daily limit and the Free plan's minutes, as other screens do; close City when the limit is reached like other activities.

**Exit test** — Two opted-in buddies see permitted information across screens. Switching either account to status-only removes location on the next poll. Turning sharing off or blocking removes presence on both devices. No existing account is opted in by migration. A friend at School offers the nudge into a lesson; City pays no coins or XP; City time counts toward the daily limit.

### M2 runbook

1. Set `ONLINE_PRESENCE_ENABLED=true` in the local or VPS Compose environment and recreate the one API container. The variable defaults to false. When enabled, M2 takes precedence over the separate M1 demo flag. Use synthetic buddies for the test deployment.
2. From **Leaderboard**, choose the learner in the parent account. In **Online sharing with buddies**, save both choices for each learner. The same controls are available to self-managed students. Existing accounts start with both choices off. A profile with approved buddy identity can show its existing nickname and avatar. Other profiles use a generic friend label.
3. In two signed-in learner profiles, check the Friends list and City’s Friends button. Walk toward School and wait at the door. Confirm **Go in** before the other device displays **At School** or offers the study nudge. Accept the nudge to walk to School and open an available lesson, or dismiss it and verify it stays dismissed in the session. Check the English and Khmer UI and verify the daily time gate closes City.
4. From City, take the ordinary Back route to Home. Within the next successful poll, the friend should disappear from the street and remain **Online** in the Friends list. Backgrounding a visible learner sends an **Away** update. Closing the page sends a **Leave** update. If the browser cannot deliver either message, a buddy stops appearing in City about five seconds after the last heartbeat, plus the next poll. Away status can remain in Friends until the lease expires.
5. Change one learner to status-only, then turn off their sharing. Check that the other device loses the location and then the friend. Re-enable sharing and test a buddy block or removal. To roll back the feature, set `ONLINE_PRESENCE_ENABLED=false`, recreate the API container, and refresh both clients.

### M2 verification record

- The focused web suite passed 75 tests, with two additional targeted checks for immediate scene removal and private Shop tabs. It covered the Friends panel, one School nudge per buddy, preserving coins and XP on City actions, City screen time, English and Khmer catalogs, and the browser’s keepalive departure. Type checking passed for application code and the service worker, with the unrelated local preview directory excluded.
- The final presence API suite passed 10 tests. It covered both sharing choices off by default, parent/student access, mutual opt-in, approved names, status-only visibility, confirmed entry, switching back to generic online status, away, and permission withdrawal. API lint and both Compose config checks passed.
- The local two-learner test through the frontend proxy observed the clean City departure on the next snapshot, 1.08 seconds after the activity update with a one-second polling wait. The same check verified Away after backgrounding and an empty roster after clean app departure. The VPS rollout flag was subsequently verified on. Visual timing on two physical devices is pending.

### M2 troubleshooting and resume

- The VPS returned HTTP 403 on join for disabled sharing. The accepted test pair had both options off. Verify the correct learner under Leaderboard when display names repeat. Sharing applies to all eligible accepted buddies. Keep both settings opt-in.
- The client now distinguishes **Sharing off**, **Reconnecting**, and **Friends unavailable** from a successful empty roster. The City button sits below Back. A new lease restores idle City visibility after approval or reconnect without replaying an old trip. The focused web checks covered these changes, including a passing rerun of all five polling tests after updating the Away sequence expectation.
- Both settings were verified on for the accepted test pair. The owner saw online status and a friend name. M2 uses a generic purple street visitor and a separate profile image in Friends. On older clients reload both screens after saving the choices. Use two foreground windows or devices and select School or Shop from Places. Check for a labeled visitor in each direction, then confirm that Back removes the visitor. Background tabs send Away. The small unlabelled neighbours are simulated. M2 shares destination events, so free ground movement is not mirrored.

## M3.1 — Show each friend's Koda avatar in City

**Goal** — Two approved buddies recognize each other by their own 3D Koda and equipped outfit as they walk to any of the 13 destinations. Keep M2 polling, consent rules and Friends list.

- [x] Trace the local avatar and wardrobe choices to their saved source. Include only validated public cosmetic IDs in authorized City snapshots when identity and activity sharing permit. Keep private inventory, asset URLs and account details out of the response.
- [x] In `cityScene.ts`, attach an independent avatar rig to the existing friend actor. Reuse the avatar loader, animation driver and existing GLB assets. Preserve the name label, pose, route and door animation when the model loads or the outfit changes. Keep the generic visitor visible during loading and on failure.
- [x] Discard late loads after departure, replacement, permission changes or scene teardown. Release owned resources without disposing shared assets. Fall back to a generic visitor when identity approval is withdrawn. Remove the street actor when activity access ends.
- [x] Publish walking, redirect and arrival for all 13 places over the online protocol. AI & Robotics, Sports and Café remain closed. Entering Home or an Adventure session returns to generic online status. Public lobbies can show the place. Private activities and arbitrary ground coordinates stay hidden.
- [x] Keep lamp posts at least 1.2 scene units from every road segment. Plan detours on shortcuts with 0.85 units of clearance. Verify the route between two points on opposite sides of a post.
- [ ] Verify personalized avatars visually on two devices. Reload both clients after deployment. If a friend still uses the purple visitor, check buddy identity approval and model loading. Online status by itself does not grant avatar access.

**Two-device exit test** — Choose distinct outfits on two approved test profiles. Keep both devices in the foreground. On each screen verify the other learner's matching Koda, outfit and permitted label. Walk toward School, redirect to Library, enter and return. Repeat toward Fun Park and a closed building. Check lamp clearance at junctions. Check for one moving avatar per friend and no lingering model after Back. Record device details and any visible delay.

**Deployment record, 2026-12-17** — The VPS app and API image IDs both matched `39f70b08`. Presence availability was enabled and production health returned OK for the API and database. The 11 API tests and API lint passed. The focused web run passed 82 of 84 tests, with two scene timeouts under load. All 17 scene tests passed on the isolated rerun, including lamp clearance and all 13 arrivals. The scoped source type check excluded the worker and an unrelated measurement test with iterator typing errors. The simulated scene tests do not verify rendered outfits on physical devices. Resume with the two-device exit test above before M3.2.

### M3.1 follow-up — Busy doors, Home exit and glass labels

- [x] Reserve separate waiting spots on either side of the door. The player sees **Go in** and **Not now**. Other buddies see **Waiting** on the name and the destination in Friends. Keep the middle clear and release reservations on redirects and removals.
- [x] Start the camera facing Home, finish stepping through the doorway, then swing toward the path. Keep simulated neighbours away from the Home exit. The last destination chosen during the exit wins.
- [x] Project names and destinations into responsive glass labels, stack overlapping names and hide obstructed signs. All 13 place buttons use the existing scene picker with a stable destination ID. Names remain passive. No extra presence data is sent.
- [ ] **Two-device check.** Refresh Thana and Jutta’s devices and enter City together. Send one learner to the Shop, then send the other to the same door. Confirm the arriving Koda waits beside the first without pushing or moving that friend, and the visitor sees the waiting label. Try **Not now**, redirect with a place label, then choose **Go in**.
- [ ] Test leaving Home while a friend is waiting nearby. Choose another destination before Koda clears the door. Confirm Koda exits cleanly, the camera follows, and the final choice is used. Check portrait and landscape, plus English and Khmer labels. Record any issues here before starting M3.2.

**Local checks** — The City, Friends and language suites passed 54 tests. The six changed TypeScript files had no diagnostics. An isolated Chrome check projected English and Khmer glass labels without overlap and tapped Shop at widths of 320, 390, 768 and 1440 CSS pixels. Verify the final camera and door animations on the devices.

**VPS follow-up** — Both running images matched `9e43d72f`. The production API and database returned OK and online presence was enabled. All 22 final scene checks passed, including the open Fun Park gate. The 54 focused City, Friends and language tests passed. An isolated Chrome check confirmed tappable labels without overlap at 320, 390, 768 and 1440 CSS pixels. Two-device visual acceptance remains pending. Continue with the acceptance steps above.

### M2 follow-up — Admin-set check gaps and the room's online label (2026-12-18)

- [x] Admin → System settings → Koda World sets three check gaps in seconds: in Koda City (`presence.citySeconds`, default 1), elsewhere in Koda (`presence.outsideSeconds`, default 15) and for a child whose sharing is off (`presence.sharingOffSeconds`, default 300). `/online-presence/availability` returns them; phones use them on their next start. Walking into the City and saving sharing on the same phone check at once.
- [x] The server remembers a viewer's own sharing choice and device check for 5 seconds, so a poll skips those two lookups; saving a sharing choice forgets it at once. Buddy, block and peer checks stay fresh on every poll.
- [x] Koda's room shows "N online" under the top-right buttons only when an approved buddy is online (not away). A tap opens the glass Online friends list. Checked at 606 px in Chrome; the bar alone was too wide for 390 px, so the label has its own row.

## Multi-city layouts — Step-by-step roadmap

**Goal** — Add cities through map data and assets. Each city has its own streets, skyline and landmarks. The same activity IDs open the same learning content, purchases, outfits and learner progress in every city.

**Build order** — C1 → C2.1 river fix → C2.2 streets → C3 shared assets → C3.1 Classic redesign → proposed SC1–SC3 learning pilot on Classic. C4–C7 and M3.2.1 remain deferred. Expand the maps in C8 and C9. C10 is a future authoring tool. Schedule the remaining M3.2 crowd and infrastructure work based on measurements.

### C1–C3 — Shared foundations

- [x] **C1 — Map format and city registry.** Start with the existing map in `src/world/city/places.ts`. Separate shared activity definitions from each building’s location and appearance. Define a stable city ID, schema version, map revision, translated name, thumbnail and asset references. Give each building a local ID and a shared activity ID. Describe terrain, paths, entrances, waiting areas, spawn points, camera bounds and scenery in data. Register the current layout as Koda City Classic with stable ID `classic`. Keep the deployed geometry as the first revision. Include map bounds, walkable surfaces, water boundaries, bridge deck and ramps, and camera bounds. Store one source of geometry for drawing, navigation and collision checks. Sketch the next revision using the district plan below. Resolve unavailable or invalid selections to that layout.
  - **Complete when** the existing City loads through the registry, all 13 destinations retain their labels and actions, and validation catches duplicate IDs, broken references and unsupported versions. Record how to register a new map.
- [ ] **C2.1 — Fix the Classic river crossing first.** The original river in `classicV2.ts` spans x = 56–64, with the bridge centered at z = 6. Revision 1 accepted ground taps beyond the river and could route directly across water. Local revision 2 includes the fix. Device verification is open. Use these coordinates only in Classic’s layout data.
  1. Derive both banks, bridge approaches and rail boundaries from the map. Connect the sidewalk on each bank to the deck. Follow the ramp and deck height so feet stay on the surface. Make the camera follow Koda to both banks.
  2. A water tap stops at a reachable spot on the near bank. A tap on reachable land across the river routes over a bridge. With no valid crossing, keep Koda on reachable ground and cancel any false arrival or entry prompt.
  3. Check the full path, including shortcuts, links from the tap to the street, final steps to doors and detours around people. Constrain each movement step to a valid surface with room for the actor. Apply this to Koda, buddies and simulated neighbours, including running, redirects, reduced motion and late arrivals.
  4. Validate spawn points, door queues and saved positions. Recover an invalid position at a nearby reachable anchor. Reject map revisions with broken bridge links or paths through water.
  - **Complete when** a player can cross both ways on the deck, turn back midway and pass another walker without falling through rails. Try taps in water, beyond the bank, beside both ends of the bridge and on a disconnected island. Repeat with the bridge moved and removed. Record a two-device crossing and confirm no actor walks on water. Ship this fix independently of the visual rebuild.
- [x] **C2.2 — Streets and navigation.** Reuse the road graph in `src/skills/kit/world3d/activities/roads.ts`. Move plaza-specific road generation and orientation assumptions out of the shared scene. Define sidewalks, junctions, crossings, bridges, door direction and waiting spots per map. Share path geometry between rendering and routing. Check that every open entrance is reachable from Home.
  - **Complete when** the current plaza and a small street grid both support turns, alternate routes, redirects, clear doorways and obstacle avoidance. Reject routes through buildings and water crossings outside designated bridges.
- [ ] **C3 — Building and scenery library.** Extract reusable buildings, doors, parks, landmarks, trees, lamps and street furniture from `cityScene.ts`. Configure placement, dimensions, rotation, collision shapes and camera views from map data. Load assets for the selected city, share materials, instance repeated objects, simplify distant scenery and release unused resources on exit.
  - **Complete when** two distinct Shop designs open the same activity and share the same entry, waiting, label and camera behavior. Record loading time, frame time and memory on a reference phone.

### C1 handoff · 2026-12-18

Classic is the default and fallback. Its local building IDs currently match the shared activity IDs. Menus and online presence keep using activity IDs. The selector and saved preferences come in C5.

**Register another bundled layout**

1. Create a typed `CityLayout` beside `src/world/city/classic.ts`. Use a unique lowercase ID, schema 1 and a positive integer revision. Bump the revision when geometry changes. Schema 1 supports radial paths or authored street lines, a central plaza and a north–south river with optional bends.
2. Give each building a unique local ID and assign each activity in `activities.ts` once. The building style selects the existing procedural asset. Set entrance facing in radians from +z or use `"plaza"`. Set waiting offsets, spawn points, terrain, paths, scenery and camera limits. Add a thumbnail under `public/city/` and a name key in both English and Khmer.
3. Import the layout into `cityRegistry.ts` and append it to `createCityRegistry(classic, …)`. Register one current revision per ID. Invalid bundled definitions fail validation. Unavailable selections and stale revisions resolve to Classic. Use a local test with `resolveCity(id, revision)` before connecting the C5 selector.
4. Run `node_modules/.bin/vitest run --maxWorkers=1 src/world/city`. Check the thumbnail, both translations and every destination. The registry checks IDs and activity references. C2 also checks spawn positions, bridge approaches, street segments and routes from Home.

**Integration** — `places.ts` joins the registry to shared actions. `cityScene.ts` reads the map geometry and `doorWaiting.ts` uses each entrance’s queue spacing. The schematic preview is [Classic revision 1](../public/city/classic.svg). Revision 1 had no ramps. See revision 2 below for the current geometry.

**Local checks** — Compared all 13 building records with the pre-C1 source. Geometry, styles, colors, labels and actions matched. Focused strict TypeScript passed. All 45 city tests passed across five files, including registry validation and the 13 actions in `cityRegistry.test.ts` and translation checks in `places.test.ts`. The test environment emitted two canvas warnings. A visual WebGL check is still pending.

**VPS** — No C1 deployment or two-device verification.

### C2 handoff · 2026-12-18

**C2.1 implemented locally** — `classicV2.ts` revision 2 adds 1.5 m ramps and extends camera travel to the far bank. `citySurface.ts` derives the walkable strip between the rails, approach heights and protected banks. `riverRoads.ts` connects both promenades. Koda, simulated neighbours and buddy actors use the same step constraint after steering and collisions. The current app restores an origin building, with no persisted raw position to migrate.

**C2.2 implemented locally** — `cityStreets.ts` generates paving and road connections. `buildingGeometry.ts` supplies rotated footprints, facing and door positions. `cityRegistry.ts` checks every door from Home. The shared kit checks shortcuts, disconnected roads and detours in `roads.ts` and `activities.ts`. `actor.ts` and `crowd.ts` handle surface height, boundaries and passing room. `cityScene.ts`, `doorWaiting.ts` and `KodaCityPage.tsx` handle the camera, queue positions and cancelled arrivals.

**Authoring** — Set `paths.streets.kind` to `radial` for Classic or `network` for an array of sidewalk and crossing lines. Use identical vertices wherever routes should join. Provide numeric door facing for street frontages. Each ramp must meet the bank setback. See the two-door grid fixture in `cityStreets.test.ts`. It is a navigation test, outside the selectable catalog. Curved rivers and full city art remain future work.

**Local verification** — 102 tests passed in 11 files with `node_modules/.bin/vitest run --maxWorkers=2 src/world/city src/skills/kit/world3d/activities/{activities,roads,crowd}.test.ts src/skills/kit/world3d/avatar/actor.test.ts`. Focused strict TypeScript and `git diff --check` passed. The test browser emitted two canvas warnings. WebGL visuals remain unverified. Test suites cover moved and missing bridges, water taps, opposing walkers, running, mid-crossing reversals, reduced motion, disconnected destinations, all 13 Classic doors and alternate grid routes.

**Device acceptance still open** — Deploy the current frontend when authorized. Use Thana and Jutta on separate devices. Record both screens as each player taps the river, runs to the opposite bank, reverses on the deck, returns Home and meets the other at Shop. Verify height, camera framing, rail clearance, busy-door behavior and no false entry prompts. Repeat in reduced motion. M3.1 publishes destination activity, so free ground taps do not stream live coordinates to the other phone. Test local crossings on each device and use a shared destination for the online check.

### C3.1 — Redesign Classic as a complete small town

**Proposed layout** — Keep the fountain as the central landmark. Give each district a recognizable silhouette and connect adjacent blocks with sidewalks so short trips can skip the plaza. Put the promenade along the west bank and a garden lookout across the bridge. The following grouping is a design proposal for the first sketch.

| District | Existing destinations | Street design |
| --- | --- | --- |
| Residential south | Home, Shop, Café | Low houses, planted front yards, awnings and a clear route from Home to the corner shop |
| Civic center | City Hall, Friends | Fountain square, benches, shaded meeting area and two clear approaches |
| Learning north | School, Library, Science, AI & Robotics | Campus courtyards, a tree-lined avenue and marked crossings |
| Riverside east | Art, Fun Park, Sports, Adventure | Studio frontage, park paths, promenade, bridge and lookout |

**C1 concept sketch** — North is up. Each dot marks a door with space on either side for waiting. The first route runs from Home through Shop and the fountain to the garden. Keep the east–west sight line open. Test 3 m sidewalks, 4 m crossings and a 4 m clear bridge in the detailed C3.1 design.

```text
      LEARNING NORTH                          RIVERSIDE EAST
  Library•──School•──Science•──AI & Robotics•       Art•     ║ river
     │         │                     │               │       ║
     │    CIVIC CENTER               └──Fun Park•────┤       ║
City Hall•──Fountain────────Friends•────────────Promenade══Bridge══Garden
     │         │                                     │       ║    lookout
     │       Shop•──────Café•              Adventure•┴Sports•║
     └───────Home•                                           ║
       RESIDENTIAL SOUTH
```

- [x] **Sketch before building.** Produce a top-down plan with all 13 doors, road widths, crossings, water, sight lines and waiting areas. Review street-level views from Home, the Shop and the bridge. Preserve the current opening status of each destination.
- [x] **Build one connected route.** Start with Home → Shop → fountain → promenade → bridge → lookout. Use the shared building kit for background homes and storefronts. Give playable entrances clear signs and keep decorative buildings outside the destination picker.
- [ ] **Finish the districts.** Connect the campus and park to the street network. Check each route in both directions, camera clearance, label taps, doorway queues, lighting and landmark visibility. Keep the street readable at Koda’s height in portrait and landscape.
- [ ] **Release by map revision.** Compare load time, memory and frame rate against the original Classic on the same phones. Use 30 FPS as a provisional target. Verify the existing 13 activities, progress, outfits, privacy and online redirects with two learners. Keep the river-safe revision available for rollback. Coordinate the map revision across clients before enabling shared trips on changed streets.
- [x] **Prove reuse before C4.** Load a small alternate map with a bent river, two bridges and different building orientations through the same registry. Confirm the closest valid crossing is selected by route length and rerouting works when one bridge closes. Record any changes still required in shared code.

### C3 and C3.1 handoff · 2026-12-18

**Local build** — Classic revision 3 is the default. Revision 2 remains in `classicV2.ts`. Both layouts use the original 13 activity IDs, translations and opening states. The new market façade and the old Shop use the same door, waiting, camera, label and purchase flow. No progress, outfit, privacy or presence schema changes were made.

**Design review** — [Top-down plan](koda-classic-03.svg) · [Chrome aerial preview](city/classic-03.jpg) · [Home](city/home.jpg) · [Shop](city/shop.jpg) · [Bridge and lookout](city/bridge.jpg). These are scenery views from a local WebGL harness. The harness omitted avatar assets, UI overlays, visitors and shadows. Checked street views at 640 × 360 and 360 × 640. Corrected Shop trim alignment and moved Friends clear of the avenue.

**Implementation**

- `cityKit.ts`, `cityBuildings.ts`, `cityScenery.ts` and `townBlocks.ts` separate shared materials, interactive buildings, landscape and static blocks from actor control in `cityScene.ts`. Repeated blocks, paths, trees and lamps use instancing. Instance buffers and the shadow map are disposed on exit.
- `classic.ts` and `cityLayout.ts` specify the street grid, districts, buildings, camera settings, boulevard crossings, gardens, benches, skyline, trees and lookout. `places.ts` and `doorWaiting.ts` use the scene’s layout. Background buildings have physical footprints and stay out of the destination picker.
- `citySurface.ts`, `cityStreets.ts` and `riverRoads.ts` support multiple crossings. To bend a river, supply ordered `{ z, offset }` entries in `terrain.river.bends`. Offsets shift the centerline along x. Keep the entire bridge width on a straight section. The test map in `cityRevisions.test.ts` reuses the registry with two bridges and a rotated entrance. Removing the nearest bridge and rebuilding the graph selects the other crossing. This is a test fixture. Live closure controls are outside this phase.

**Local checks** — 108 tests across 12 files passed, including Home → Shop → fountain promenade → bridge → garden → Home, both Shop designs, all doors in both directions and the two-bridge fixture. Focused strict TypeScript and whitespace checks passed. Vitest reported two missing canvas-context warnings. Chrome was checked separately. With the revision 2 rollback flag enabled, all nine registry and destination checks passed again.

**Rendering sample** — A single desktop headless Chrome run using software WebGL at 900 × 600 measured scene construction at 130 ms for revision 2 and 154 ms for revision 3. Aerial draw calls were 328 and 374 respectively. Revision 3 rendered 44,558 triangles. Grouping paths and lamps reduced its earlier 583 calls to 374. The sample includes neither mobile FPS nor phone memory measurements.

**Release and rollback still open**

1. Measure cold load, sustained frame time and memory on the same reference phones with both layouts. Aim for at least 30 FPS. Repeat the C2 and M3.1 two-device checks in both orientations with the actual avatar, shadows, touch labels and busy doors. Verify outfits, progress, privacy and online redirects with Thana and Jutta.
2. Build with `VITE_CITY_CLASSIC_REVISION=2` to restore the river-safe layout. Omit the variable for revision 3. Deploy one matching build to both clients and reload both before testing. M3.1 carries destination IDs only. Shared coordinate trips stay disabled until client revision isolation is implemented.
3. Record device, build and acceptance evidence before checking off C3 performance, district review and release. No VPS deployment or device measurements were performed in this step.

### C4–C7 — Prove the design with two cities

- [ ] **C4 — Phnom Penh pilot (deferred by owner).** Sketch all 13 destinations around a riverside promenade, green spaces, tree-lined boulevards, low-rise shops and a modern skyline. Build one playable block linking Home, Shop and the riverside. Mark pedestrian crossings and check sight lines from Koda’s height.
  - **Complete when** two phones can play the Home exit, a label redirect, a busy Shop door and a return walk. Check English and Khmer in portrait and landscape. Use 30 FPS on a representative lower-end phone as a provisional target and record actual results.
- [ ] **C5 — Choose City.** Show available cities before going outside. Save each learner’s last choice. Handle offline starts, missing assets and retired maps. Clear old routes, labels and models on switching. Keep preview maps local until C7 can isolate online visits.
  - **Complete when** switching between the original map and Phnom Penh, reopening the app, changing learner and interrupting a load all lead to the correct playable map. Offer only destinations supported by the active map.
- [ ] **C6 — Bangkok pilot.** Build a small second city with a different street pattern, a bridge or canal crossing and differently oriented buildings. Reuse Home and Shop so the same tasks can be compared directly.
  - **Complete when** Bangkok loads through the same registry and the C4 checks pass without city-specific branches in movement, camera, activity or Friends code. Record any missing capabilities in the map format.
- [ ] **C7 — Online friends across cities.** Include the selected virtual city ID and map revision in presence updates and snapshots. Validate destinations on the server. Render a walker only on a compatible map. Show the city name and a switch action to eligible buddies with mutual activity permission. Use generic online status when sharing is restricted. Clear stale trips on switch, reconnect or consent changes. Treat older clients as using the original map.
  - **Complete when** Thana and Jutta can start in different cities, switch to the same city and see each other once. Verify switching back, older clients, incompatible revisions, status-only sharing, blocking and removal. Confirm that a late update from the previous city cannot restart a trip.

**Checkpoint for M3.2.1** — Record the phone results for both maps and resolve switching or visibility issues. Continue with the navigation checks below using both pilots.

### C8–C10 — Expansion and authoring

- [ ] **C8 — Expand both maps.** After M3.2.1, complete Phnom Penh’s 13 destinations, then Bangkok’s. Check every entrance and return route. Verify a third sample district can be registered using only layout data and assets.
- [ ] **C9 — City life and performance.** Add traffic routes, pedestrian signals, local vehicles, boats, lighting and activities in measured increments. Introduce neighborhood loading and quality settings as needed. Compare load time, frame time, memory and heat against the C3 and C4 phone records after each change.
- [ ] **C10 — City Studio.** Under Admin → Koda World, support creating and duplicating maps, drawing roads, placing and rotating buildings, assigning activities, adding scenery and configuring traffic. Reuse the runtime schema and validation. Complete when an admin can preview a map in 3D, publish a valid revision and roll back to the previous one.

## M3.2 — Crowds and scaling

### M3.2.1 — Navigation and trips already in progress

- [ ] Improve direct navigation, returns and joining a journey in progress. Use server start time, origin anchor and estimated duration. Reconcile with confirmed arrival. Never invent trips for friends already inside.
- [ ] Check route reconstruction on both Phnom Penh and Bangkok using the C7 city ID and map revision. Test joining midway, redirecting, returning and switching cities during a trip.

### Crowd performance and infrastructure

- [ ] Support many simultaneous walkers. Start with the existing budget of 14 pedestrians, up to 8 real friends and 4–6 detailed nearby avatars. Fill spare slots with neighbours. Prioritize visible friends and keep assignments stable. Keep every authorized online friend in the panel. Tune limits using measured frame time, memory, loading and heat on representative phones. Consider 15–20 pedestrians only if measurements support it.
- [ ] Add a development-only scenario simulator using the same visitor contract for zero, two, eight and crowded groups. Include crossing paths, reroutes, simultaneous entry, reconnects and permission changes. Keep synthetic visitors separate from production data.
- [ ] **Only if the API moves to multiple workers or replicas**, add Redis then: a pinned image on the internal API network (no host port, health check, restart policy, memory budget), with `deploy.sh` pulling it and the no-pull option preserved. Implement the M1 store interface on Redis (TTL keys, Pub/Sub notifications) and test event delivery across workers. Keep MongoDB for durable permissions and relationships. Use expiring presence records, atomic session ownership, ordered revisions and cross-worker notifications. Each worker owns its local sockets. Route only to authorized subscribers. Reconcile missed notifications through fresh snapshots, periodic expiry checks and resync after Redis reconnect. If shared state fails, suspend online sharing and retain local play.
- [ ] Switch to a WebSocket only if M1/M2 measurements show polling is too slow or too heavy. Then: same-origin WSS through the actual reverse proxies with upgrade routing (server.ts, Caddy/Nginx), credentials in the first frame (never in the URL), timeouts longer than heartbeat intervals, graceful restart and bounded per-client queues, with polling kept as the fallback. Coalesce superseded movement updates. Preserve removals and authorization changes.
- [ ] Load-test two or more workers with friends on separate workers. Increase connected clients, concurrent trips, buddy fan-out and reconnect bursts independently. Measure active sockets, updates per second, p95 delivery delay, dropped updates, Redis load, process memory and mobile frame time. Keep metrics aggregate and free of child identifiers. Publish measured limits and rollout thresholds before wider release.

**Exit test** — Concurrent friends take different routes, enter and return without duplicates. A worker restart recovers the correct roster. Blocking propagates across workers. A Redis outage leaves local City usable. No capacity number is a guarantee before testing.

## M4 — Optional social interactions

- [ ] Tap a friend for Wave and preset Hello using existing actor moves and choice bubbles. Add cooldowns, recipient controls and busy states. No free text.
- [ ] Let Join walk to the same shared public destination. Never enter a private session automatically. Link invitations to existing Play Together room approval and game flows.
- [ ] Evaluate cooperative walks, public shared interiors, classrooms and events separately. Anonymous public users and stranger discovery remain outside this plan.

## Verification and handoff for each build

Use the current repository scripts. Start with focused Vitest and FastAPI tests, then run applicable broader checks. Existing entry points include `npm test -- src/world/city src/skills/kit/world3d src/components/friends`, `npm run lint`, `make test-api` and `make lint-api`. Include new presence test paths as they are added. Check the Makefile for local database prerequisites. Record failures and untested environments accurately.

Roll out behind a disabled-by-default switch. Keep normal City usable with the feature disabled. Rollback closes live sessions, clears remote visitors and restores the normal neighbour population without deleting friendships. Prepare deployment files and instructions for the owner. Leave the actual VPS deployment to the owner.

| Milestone | Status | Evidence and next decision |
| --- | --- | --- |
| M1 two-client VPS demo, in-memory store, 1 s polling | Implemented | Run the VPS acceptance script with two synthetic profiles and record the owner’s feedback. |
| M2 permissions, Friends UI, study nudge, no pay, screen time | Implemented | Try the M2 runbook and record departure timing on two devices. |
| M3.1 personalized avatars, all destinations, waiting areas, Home exit and glass labels | Deployed | VPS image `9e43d72f` is healthy. Two-device busy-door and Home-exit checks are pending. |
| Multi-city layouts | Implemented locally through C3.1 | VPS deployment and phone checks remain open. C4 Phnom Penh is on hold until requested. |
| Smart City learning | [SC1–SC12 plan saved](KODA_SMART_CITY_LEARNING_PLAN.md) | SC1-01 through SC1-05 ready for local review. A next verifies SC1-06. B starts SC2-00 in parallel. |
| M3.2 navigation, crowds and scaling | Deferred | Begin M3.2.1 after both city pilots pass C7. Consider Redis and WebSockets when the conditions above apply. |
| M4 interactions | Optional | Prioritize from feedback. |
