# Category Sort

Open **Thinking Games → Puzzles → Category Sort** with draft visibility enabled. With Vite running, the [preview](preview.html) uses the actual skill with a fixed seed, separate from learner progress.

|[First Folders](preview.html?stage=first)|[Five Folders](preview.html?stage=challenge)|
|---|---|
|![First picture round](first.png)|![Five linked columns](five.png)|

Drag a card to the folder it belongs in. You can also tap the card, then tap its folder. Tap a folder with no card selected to hear its name. The first board shows a hand demonstrating a move until you interact.

On linked boards, picking up one card brings all the cards below it. Start with the last card, or move a whole stack from one group.

On planning boards (levels 5, 6 and 9–12) some folders start closed. The next one opens when a folder is full. Cards for a closed folder must wait under a matching card or on an empty ribbon. Every board can be cleared, and none can be cleared by only filing the bottom cards. If the child reaches a dead end, Koda suggests undo. Undo restores the previous arrangement.

## Content

The skill has twelve levels of three boards each. Each board is one scored question. A wrong folder keeps the cards already sorted. Each board forgives one slip in eight cards; more slips, or the same card twice, count as a miss. Tapping a closed folder is never a miss. Koda offers Together after repeated mistakes. The streak counts correctly filed cards on the current board. Rearranging a stack earns no points. Completing a board uses the standard Koda round flow.

|Levels|Focus|
|---|---|
|1–3|Two picture folders, three groups, then words mixed with pictures|
|4–6|Linked cards, then planning with closed folders, up to five folders|
|7–9|New topics including body parts, jobs, insects, weather and music|
|10–12|Sorting household objects, reading names and mixed challenges|

The [board definitions](../../src/skills/category-sort/internal/rules.ts) give each level a pool of groups. Every play draws new ones, and groups that share an object, such as Music and Toys, never meet. Picture cards use Koda's shared rendered art plus three illustrated vegetables. The printable activity asks the learner to circle an item for a named category.

## Voice and review

The [English and Khmer recording sheet](voice.csv) lists the prompts, hints, encouragement, folder names and items. Koda uses recorded lines when available and otherwise uses the device voice. A device without Khmer speech may remain silent. No recordings are bundled with this draft.

Before release, review Khmer wording with a native speaker, check sound on the target phones and observe whether new players understand the linked cards. Regression coverage is in [category-sort.test.ts](../../src/skills/category-sort/category-sort.test.ts).
