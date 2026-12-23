# SC11 · District loading and resident detail

## Run the route

Open `/scripts/sc11/index.html` on the local Vite development server.
Tap **Maps** or **Busy city**, keep the tab visible and leave the camera alone.
**Maps** remounts Classic revisions 3 → 2 → 3. **Busy city** measures a walk,
a crowd (20 walkers and 8 friends, past today's budget on purpose), a bus ride,
fast camera flights across the map, the far view and night. Each scene uses daytime, seed
42 and the normal resident budget. Koda starts walking to school on
frame one. The sample covers the start of the walk, not arrival.
Run three times on each reference phone and keep the median for each
map and metric. Record the device, OS, browser, viewport, motion setting,
resident count and commit. Compare on the same device and power mode.
The page has no analytics or upload step.

Load measures the time from the button or preceding map's last sample
to the second update, including the first render. Skip 30 frames and
sample 120 animation frame intervals. P95 is the 114th sorted interval.
Heap is a single browser-reported JS heap sample, sensitive to garbage
collection. A dash means unavailable. Buffer size counts the matrix
and colour arrays of attached town blocks only. It excludes CPU
descriptors, textures, driver allocations and other scene geometry.

## Local measurements · 2026-12-23

One run per version, using headless Chrome with SwiftShader, 390 × 844
and 8 GB / 8 core hints (14 residents). Baseline source was `9ed2322a`
with the benchmark added. Commit `ebe8f3a7` provides the baseline scene with the final results table. These development runs use software rendering.
The SC6 2 GB sample used fewer residents and a different route.

| Version | Map | Load ms | Mean ms | P95 ms | Heap MiB | Town parts | Buffers KiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 3 | 729.6 | 125.13 | 150.0 | 33.76 | 929 | 58.06 |
| Districts | 3 | 1123.7 | 117.22 | 133.4 | 35.13 | 761 | 49.79 |
| Baseline | 2 | 939.0 | 93.19 | 116.6 | 28.46 | 0 | 0 |
| Districts | 2 | 1338.3 | 89.86 | 100.1 | 32.70 | 0 | 0 |
| Baseline | 3 return | 828.2 | 120.41 | 149.9 | 30.48 | 929 | 58.06 |
| Districts | 3 return | 737.5 | 117.50 | 133.4 | 30.17 | 761 | 49.79 |

Classic 3 retained 168 fewer parts and used 14% less instance-buffer
space at the sample point. First load and the switch to revision 2 took
longer. Even revision 2, which has no town blocks, changed substantially.
These runs do not establish a consistent timing or total memory improvement.

A separate Docker smoke test at 390 × 844 reproduced 761 → 0 → 761
attached parts. Mean intervals were 135.13, 119.30 and 123.47 ms.
Other checks ran concurrently, so keep this run separate from the table.

## SC11-02 · Was the first load slower? · 2026-12-23

No. Built pages of `ebe8f3a7` (before) and `ccb5d05b` (after), four runs each
taken in turn, in headless Chrome on an Apple M1 with its real graphics chip,
390 × 844 and the processor slowed six times. Each run used a new browser
profile. Medians, with the lowest and highest run in brackets:

| Map | Load before | Load after | Mean frame before | Mean frame after |
| --- | ---: | ---: | ---: | ---: |
| 3, first load | 1206 ms (1159–1354) | 1268 ms (1195–1379) | 17.9 ms | 17.4 ms |
| 2 | 584 ms (576–654) | 585 ms (577–681) | 16.8 ms | 16.7 ms |
| 3 again | 566 ms (550–593) | 581 ms (539–649) | 17.5 ms | 17.6 ms |

The ranges overlap on every map. The 0.4 second gap in the first
comparison was noise from single runs: it also showed on revision 2, which has
no town blocks. No code change was needed. The gain is small on today's map
too (745 parts instead of 929). It matters once the city grows (SC16).

## SC11-03 · Busy city · 2026-12-23

Three runs, same setup, on the SC11 branch from `7c5dccbc`. Medians:

| Run | Mean frame | 95% of frames within | Longest frame, any run |
| --- | ---: | ---: | ---: |
| Walk | 17.8 ms | 33.3 ms | 49.9 ms |
| Crowd of 28 | 25.1 ms | 33.4 ms | 50.1 ms |
| Bus ride | 16.8 ms | 16.8 ms | 33.4 ms |
| Fast camera | 16.8 ms | 16.8 ms | 33.5 ms |
| Far view | 17.1 ms | 16.8 ms | 50.0 ms |
| Night | 17.4 ms | 16.8 ms | 49.9 ms |

People cost the most, so keep the 4, 8 and 14 budgets. Everything stayed
above 30 frames a second on average here. A slowed computer is not a phone:
its graphics chip is much stronger.

Fast camera moves cannot show a missing building. The camera moves first, then
the areas in view load, then the frame is drawn. Areas within 32 m of Koda stay
loaded, past the 26 m the shadows reach.

## SC11-04 · Real phones · open

On the same Wi-Fi as the development computer, open
`http://<computer address>:3001/scripts/sc11/index.html`. Run **Busy city**
three times on each phone and note the phone, its system and the numbers.
The development page loads slower than the real app, so compare frame times,
not load times. Include one low-cost Android phone.

## Scope and checks

Decorative boxes share one instanced mesh per loaded 32 m cell.
Full part bounds cover long roads. A 6 m view margin and a 32 m
learner radius keep nearby cells loaded. Exit thresholds are 16 m
and 42 m. Eviction releases the instance buffers. Static descriptions,
solids, routes, playable buildings and objects remain available citywide.
Distant scheduled residents lose facial detail beyond 36 m and regain
it inside 30 m. Friends, activity state and the 4/8/14 budgets are unchanged.

Tests exercise 1,000 decorative parts in 20 synthetic cells, camera
panning, returning, colour packing, eviction, and resident detail.
Reference-phone results remain open (SC11-04). Check reduced motion and
direct study on devices too.
