# Trace Studio redesign

**Why.** 70 Khmer letters in three unpublished sets had never been looked at, and the first screen did not say so. The letter editor had more than 25 icons without names, and going to the next letter meant going back to the set.

**Approaches.** (1) Tidy the two lists. (2) Lead every set by its next step, with one path from first page to publishing. (3) Split into a studio per activity. The owner approved (2) from a clickable mock on 2027-01-02.

## Rules

- **A letter or picture stands in one place:** no strokes yet → to look at → to fix → ready (`standing.ts`).
  - *To look at*: only a person's "Looks right" is missing (Koda may still be testing it).
  - *To fix*: a check fails, Koda's own writing test failed, or someone pressed "Needs fixing".
  - "Needs fixing" is kept as `tests.looked = { accepted: false, strokes }`. Changing a stroke clears it. The server already accepts only `accepted: true`, so nothing marked wrong can be published.
- **A set has one next step:** add → draw → look → fix → ages → publish → nothing. The first page lists the sets that have one.
- A live set whose letters were edited after publishing counts as changed.
- **First page:** waiting sets, search by set or letter name, Writing / Drawing / Colouring, and "Not in a set" when there are such items.
- **Set page:** letters with tick boxes, one bar of actions for the ticked ones, a second tab for name, cover and ages.
- **Looking:** one letter at a time beside its printed form. Right or needs fixing, then the next. Nobody can approve many at once: it is a judgement about each letter.
- **Editor:** named tools, the whole set in a strip on top, main stroke controls in view, the rest folded. Colouring pictures keep their four steps.

**Not changed.** Saved items, the drawing engine, offline drafts, publishing rules, creators' review.
