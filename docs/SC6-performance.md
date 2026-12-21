# SC6-03 · Koda City resident performance

The 3D city uses the first matching row. Browsers may omit either hardware hint.

| Reported device capabilities | Simulated residents |
| --- | ---: |
| At most 2 GB of memory or 2 logical processors | 4 |
| At most 4 GB of memory or 4 logical processors | 8 |
| At least 8 GB of memory or 8 logical processors | 14 |
| Other or unknown | 8 |

Residents stay active within 10 metres of Koda or within a 6-metre margin of
the camera view. Others pause and leave the collision crowd until they resume.
Reduced motion runs walking, waiting and bench time at 40% speed. The plain
view creates no residents.

## Frame timing

The baseline was commit `8dd7902c`, with 14 residents on every tier.
Lower times are better. All measurements used the same development machine.

| Browser frame interval | Before | After |
| --- | ---: | ---: |
| Mean | 27.36 ms | 16.67 ms |
| 95th percentile | 83.30 ms | 16.80 ms |

Headless Chrome 159.0.8154.113 loaded KodaCityPage with a local learner in
Vite at 390 × 844 with navigator.deviceMemory set to 2 GB and SwiftShader
enabled. After the canvas appeared, the test skipped 30 animation frame
intervals and sampled the next 120 without input. These are single runs.
Startup and shader compilation can affect the results. The SC6-04 phone
review below covered functionality. Frame times were measured in Chrome.

## Scene update time

| Simulated memory | Residents after | Mean before → after | 95th percentile before → after |
| --- | ---: | ---: | ---: |
| 2 GB | 4 | 0.252 → 0.048 ms | 0.370 → 0.070 ms |
| 4 GB | 8 | 0.244 → 0.074 ms | 0.350 → 0.101 ms |
| 8 GB | 14 | 0.235 → 0.097 ms | 0.317 → 0.134 ms |

Vitest used the Classic layout, default seed, normal motion and a fixed
48-degree camera at 390/844 aspect. Each sample timed one city update at
a 1/60-second simulation step and one microtask yield, excluding rendering.
Each tier pooled three runs of 1,800 samples after 300 warm-up steps per run.

## SC6-04 phone review

In mobile-sized Chrome (390 × 844), the English and Khmer previews both
loaded the 3D canvas, walked to school through Places and dismissed the
entry prompt. With a simulated friend present, the page contained
“Dara · Waiting” in English and “Dara · កំពុងរង់ចាំ” in Khmer.

Kakada confirmed that the real-phone review with A passed in English and
Khmer, including Dara's waiting label and the bench hand-back. This closes
SC6. The phone model and browser were not recorded.

To repeat the review, use a friend waiting at Koda School or a local
preview with a demo friend there.

1. Open Places and choose Koda School. Check that Koda stops beside the
   friend, the doorway stays clear and only Koda's arrival opens a prompt.
2. Check the friend's waiting label in each language. Residents should have
   neither names nor friend badges. Dismiss the entry prompt.
3. Tap a bench occupied by a resident. Check that the resident stands up,
   Koda sits down and the resident moves on without opening another panel.
4. Leave the bench and walk to another place. Check that Koda can still
   reach the door and that a resident can use the bench again.

| Language | Real-phone result with A |
| --- | --- |
| English | Passed |
| Khmer | Passed |
