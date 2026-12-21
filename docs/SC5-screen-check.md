# SC5 phone layout checks

Baseline f1881938. Chrome component fixtures use sample titles and a simulated trip. Each column covers English and Khmer. A width pass checks for horizontal overflow in sections, headings and buttons. It does not establish readable 3D framing. The reduced-motion column uses the browser preference. The plain case omits the travel API.

| Screen | 390 × 844 | 844 × 390 | 360 × 640 | Reduced motion |
|---|---|---|---|---|
| Plan and activity | Pass | Pass | Pass | Pass |
| Walk, direct start and venue selection | Pass | Pass | Pass | Pass |
| Walking to School and Library | Fail | Fail | Fail | Fail |
| Arrival and return progress samples | Pass | Pass | Pass | Pass |
| Door and bench | Pass | Pass | Pass | Pass |
| Sign, garden and playground | Pass | Pass | Pass | Pass |
| Plain direct start control | Pass | Pass | Pass | Pass |

Walking fails the information check. Study time remains visible, but the estimate disappears on departure. Bubble placement also lacks a bound based on the space between the header and Koda. Long content can cover the title and the sign badge sits outside the scrollable area.

Open for device review with A in both languages and orientations: verify actual crowded waiting spots, nearby friends, route visibility behind buildings, rotation during motion, return progress after completing a lesson and direct launch without WebGL. Do not close SC5 on the basis of component captures.

## SC5-05 verification

Chrome ran the actual 3D City page with local sample data. Each row links to a browser capture. The School and Library rows used reduced motion and resized the same mounted page. Two simulated friends waited at the Library. The test launcher received the original book ID `starter-market` after confirmation in both languages.

| Capture | English | Khmer |
|---|---|---|
| School, 390 × 844 | [Pass](sc5/en-school-390.png) | [Pass](sc5/km-school-390.png) |
| School, 844 × 390 | [Pass](sc5/en-school-844.png) | [Pass](sc5/km-school-844.png) |
| School, 360 × 640 | [Pass](sc5/en-school-360.png) | [Pass](sc5/km-school-360.png) |
| Library, 390 × 844 | [Pass](sc5/en-library-390.png) | [Pass](sc5/km-library-390.png) |
| Library, 844 × 390 | [Pass](sc5/en-library-844.png) | [Pass](sc5/km-library-844.png) |
| Library, 360 × 640 | [Pass](sc5/en-library-360.png) | [Pass](sc5/km-library-360.png) |
| Friends waiting | [Pass](sc5/en-friends.png) | [Pass](sc5/km-friends.png) |
| City Hall plan | [Pass](sc5/en-plan.png) | [Pass](sc5/km-plan.png) |
| Library arrival | [Pass](sc5/en-arrival.png) | [Pass](sc5/km-arrival.png) |
| Direct study without WebGL | [Pass](sc5/en-plain.png) | [Pass](sc5/km-plain.png) |
| Walking upright | [Pass](sc5/walking-portrait.png) | [Pass](sc5/km-walking-portrait.png) |
| Rotating mid-trip | [Pass](sc5/walking-landscape.png) | [Pass](sc5/km-walking-landscape.png) |
| Arrival sideways | [Pass](sc5/arrival-landscape.png) | [Pass](sc5/km-arrival-landscape.png) |

With motion enabled, the English trip went from [portrait](sc5/walking-portrait.png) to [landscape](sc5/walking-landscape.png) before [arrival](sc5/arrival-landscape.png). The estimated walk changed from eight to seven seconds. Study time remained five minutes. Confirmation launched the same book. The Khmer run preserved the book through rotation and arrival too. Without WebGL, both languages launched the book directly without offering a walk.

The first browser run exposed a stale position after instant placement. The actor now updates its pose immediately. Landscape overlays dock beside the door, and portrait plan cards scroll below Koda.

### Joint phone check still open

Kakada and A should repeat this route on a physical phone using both languages. Check the notch, tap targets, screen reader names, rotation during the walk, long titles, full doorway, return after study and direct start with WebGL disabled. Record phone, OS, commit, results and any defects here before closing SC5.
