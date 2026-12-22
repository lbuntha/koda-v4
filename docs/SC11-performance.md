# SC11 · District loading and resident detail

## Run the route

Open `/scripts/sc11/index.html` on the local Vite development server.
Tap **Run benchmark**, keep the tab visible and leave the camera alone.
It remounts Classic revisions 3 → 2 → 3. Each scene uses daytime, seed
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
Reference-phone comparisons, first-load investigation, and larger
resident and activity workloads remain open. Check shadows, rapid pans,
bus travel, map return, reduced motion and direct study on devices.
