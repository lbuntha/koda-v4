# World Explorers · Grade 1 review

The draft skill is [grade1-community](../../src/skills/grade1-community). Keep the original C1 IDs for progress. The [lesson map](lesson-map.csv) lists all 77 app references. C2–C11 use the planning ID as the lesson ID and prefix it with `g1c-` for the concept. Each lesson after the first in a unit requires the previous concept. Each practice requires all six and adds no new concept. The course registers lessons and practice separately in units 384–405.

In [examples.json](../../src/skills/grade1-community/examples.json), each topic starts with a worked example. Subsequent entries supply at least five independent cases. The activities shuffle the response cards, keep question data stable during edits, and prepare an editable error or incomplete route for question three. A practice draws four of the first five objectives and ends with the sixth. Returning in the same session rotates the omitted objective in first. Practice skips the demonstration and hints. The score covers the closed task only. Ask about the child's reasoning separately.

| Unit | Observe on a fresh example |
|---|---|
| C1 Garden Maps | Reach the gate around a tree, undo a move and try another legal route. |
| C2 Land and Water | Stay on the river while tracing. Reach the gate on foot using a bridge. |
| C3 Communities and Work | Compare the two specific scenes. Ask which worker must finish before the next one starts. |
| C4 Rules and Public Services | Use the duty list and public service descriptions. The rule and law examples are fictional. |
| C5 Working Together | Count each vote once. Change the agreed tie rule and see whether the choice changes. |
| C6 From Resource to Market | Find a swap both friends can make. Explain why the shop uses tokens. |
| C7 Choices and Saving | Enter the amount with plus and minus. Check any two different items against the budget. Tokens are imaginary units. |
| C8 Time and Timelines | Use a Monday-first 2026 calendar. Put three events in order and repair a missing step. |
| C9 Then and Now | Read the real photograph caption. The dated pairs are fictional illustrated scenes. Discuss what changed in those scenes only. |
| C10 Symbols and Celebrations | Compare the flags and replay the fictional family accounts separately. A family example makes no claim about all families. |
| C11 People and Evidence | Check a detail against both accounts. Try a case where neither source mentions it. |

## Sources and attribution

- C9 uses [The Blue Marble](https://science.nasa.gov/resource/the-blue-marble/), photographed December 7, 1972 by the Apollo 17 crew. Credit NASA Johnson Space Center, AS17-148-22727. The local 320-pixel JPEG comes from the NASA Science image service.
- C10 uses [UNESCO's Angkor entry](https://whc.unesco.org/en/list/668) for the temple and province. Koda's shared models represent landmarks and flags as simplified illustrations.
- C11 uses the Vann Molyvann Project's [biography](https://www.vannmolyvannproject.org/biography/) and [National Sports Complex description](https://www.vannmolyvannproject.org/copy-of-exhibition-of-the-vann-molyvann-project-at-us-embassy-phnom-penh), and [NASA's account of Katherine Johnson](https://science.nasa.gov/resource/pioneers-and-innovators-women-of-color/).

## Before release

Studio gets English and Khmer lines from the skill's `voiceLines` function. No audio files are included. Check the default voice, replay, feedback timing, Cambodian names and Khmer wording with a fluent speaker on a real device. Review printing and keyboard and touch input. Run the skill contracts and activity tests in CI. Record anonymous first attempts, hesitation, support and later transfer with children before publishing.
