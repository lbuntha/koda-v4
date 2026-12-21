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
