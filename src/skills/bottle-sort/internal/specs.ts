import type { RackSpec } from "./types";

/**
 * Generation parameters for every lesson in the plan's lesson map.
 *
 * Kept beside the generator rather than only in `lessons.json` so Phase 0 can
 * prove the invariants across all 33 before any lesson, engine or UI exists.
 * Phase 1's lessons.json passes these same fields through `params.question`.
 */
export const RACK_SPECS: RackSpec[] = [
  { id: "one-pour", mode: "plain", colours: 2, bottles: 3, cap: 4, scramble: 1, steps: [1, 1] },
  { id: "two-pours", mode: "plain", colours: 2, bottles: 4, cap: 4, scramble: 2, steps: [2, 2] },
  { id: "use-the-empty-bottle", mode: "plain", colours: 3, bottles: 5, cap: 4, scramble: 6, steps: [2, 4] },
  { id: "pour-the-whole-run", mode: "plain", colours: 3, bottles: 5, cap: 4, scramble: 5, steps: [3, 4] },
  { id: "sort-three-colours", mode: "plain", colours: 3, bottles: 5, cap: 4, scramble: 7, steps: [3, 5] },
  { id: "short-and-tall", mode: "capacity", colours: 3, bottles: 5, cap: 4, caps: [3, 5, 4, 3, 5], scramble: 8, steps: [3, 5] },
  { id: "will-it-fit", mode: "capacity", colours: 3, bottles: 5, cap: 4, caps: [4, 3, 5, 4, 3], scramble: 8, steps: [4, 6] },
  { id: "fill-to-the-top", mode: "capacity", colours: 3, bottles: 5, cap: 4, caps: [5, 3, 4, 5, 3], scramble: 9, steps: [4, 6] },
  { id: "count-before-you-pour", mode: "plain", colours: 3, bottles: 5, cap: 4, scramble: 8, steps: [4, 6] },
  { id: "practice-pouring", mode: "plain", colours: 3, bottles: 5, cap: 4, scramble: 8, steps: [3, 6] },

  { id: "four-colours", mode: "plain", colours: 4, bottles: 6, cap: 4, scramble: 13, steps: [5, 7] },
  { id: "taller-bottles", mode: "plain", colours: 4, bottles: 6, cap: 5, scramble: 15, steps: [5, 7] },
  { id: "one-space-left", mode: "plain", colours: 4, bottles: 5, cap: 4, scramble: 13, steps: [6, 8] },
  { id: "no-free-bottle", mode: "plain", colours: 4, bottles: 5, cap: 4, scramble: 14, steps: [6, 8] },
  { id: "the-locked-bottle", mode: "locked", colours: 3, bottles: 5, cap: 4, scramble: 10, steps: [4, 6], lock: { tube: 4, on: 0 } },
  { id: "two-locks", mode: "locked", colours: 4, bottles: 6, cap: 4, scramble: 13, steps: [7, 9], lock: { tube: 5, on: 0 } },
  { id: "the-one-way-bottle", mode: "oneway", colours: 3, bottles: 5, cap: 4, scramble: 11, steps: [4, 6], oneWay: 3 },
  { id: "think-before-you-pour", mode: "budget", colours: 4, bottles: 6, cap: 4, scramble: 13, steps: [6, 8], budget: "minimum+2" },
  { id: "the-shortest-way", mode: "budget", colours: 3, bottles: 5, cap: 4, scramble: 9, steps: [5, 7], budget: "minimum" },
  { id: "practice-planning", mode: "plain", colours: 4, bottles: 6, cap: 4, scramble: 13, steps: [5, 8] },

  { id: "what-is-underneath", mode: "hidden", colours: 3, bottles: 5, cap: 4, scramble: 11, steps: [4, 6], hidden: true },
  { id: "reveal-as-you-go", mode: "hidden", colours: 4, bottles: 6, cap: 4, scramble: 13, steps: [6, 8], hidden: true },
  { id: "guess-the-result", mode: "plain", colours: 3, bottles: 4, cap: 4, scramble: 5 },
  { id: "guess-two-ahead", mode: "plain", colours: 3, bottles: 5, cap: 4, scramble: 7 },
  { id: "sort-by-number", mode: "numbered", colours: 4, bottles: 6, cap: 4, scramble: 20, steps: [5, 8] , goal: "ascending" },
  { id: "sort-backwards", mode: "numbered", colours: 4, bottles: 6, cap: 4, scramble: 20, steps: [5, 8] , goal: "descending" },
  { id: "odd-and-even-bottles", mode: "numbered", colours: 4, bottles: 6, cap: 4, scramble: 12, steps: [5, 7] , goal: "parity" },
  { id: "sort-by-size", mode: "fractions", colours: 4, bottles: 6, cap: 4, scramble: 20, steps: [6, 9] , goal: "by-size" },
  { id: "count-by-twos", mode: "numbered", colours: 4, bottles: 6, cap: 4, scramble: 22, steps: [6, 9] , goal: "count-by-twos" },
  { id: "make-the-rainbow", mode: "pattern", colours: 4, bottles: 6, cap: 4, scramble: 24, steps: [8, 11] , goal: "pattern" },
  // "linked-bottles" is held back: see the note in pour.ts. It needs a rule
  // that conserves liquid before a rack for it can be generated.
  // The mixed rack, and the same rack wearing each technique in turn. The
  // lesson cycles them, which is what "everything at once" has to mean when a
  // single rack can only carry one rule: the child meets a cork, a one-way
  // bottle, a covered rack and a budget on the same eight bottles, and cannot
  // rely on which lesson they are in to know which rule applies.
  { id: "mixed-racks", mode: "plain", colours: 6, bottles: 8, cap: 5, scramble: 20, steps: [8, 11] },
  { id: "mixed-locked", mode: "locked", colours: 5, bottles: 7, cap: 5, scramble: 14, steps: [7, 10], lock: { tube: 6, on: 0 } },
  { id: "mixed-one-way", mode: "oneway", colours: 5, bottles: 7, cap: 5, scramble: 14, steps: [6, 9], oneWay: 6 },
  { id: "mixed-hidden", mode: "hidden", colours: 5, bottles: 7, cap: 5, scramble: 14, steps: [7, 10], hidden: true },
  { id: "mixed-budget", mode: "budget", colours: 5, bottles: 7, cap: 5, scramble: 14, steps: [6, 9], budget: "minimum+2" },
  { id: "practice-bottle-sort", mode: "plain", colours: 5, bottles: 7, cap: 4, scramble: 16, steps: [6, 9] },
];

export const specFor = (id: string): RackSpec | undefined => RACK_SPECS.find((s) => s.id === id);
