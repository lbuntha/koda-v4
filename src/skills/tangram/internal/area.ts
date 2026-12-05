import { PUZZLES, type PuzzleId } from "./geometry";
import { randInt, seededRandom, shuffle, type Rand } from "./rng";

/*
 * Every task is measured in small triangles: the small triangle is one unit.
 * Answers are spread on purpose — counts of 2, 3, 4 and 8, all three compare
 * answers, and fractions of 1/8, 1/4 and 1/2 — so no button is always right.
 */
export const AREA_TASKS = {
  mediumCount: { kind: "count", first: "pairTriangle" },
  squareCount: { kind: "count", first: "pairSquare" },
  slantCount: { kind: "count", first: "doubleSlant" },
  trapCount: { kind: "count", first: "trapThree" },
  trioCount: { kind: "count", first: "trioSquare" },
  largeCount: { kind: "count", large: true },
  bigCount: { kind: "count", first: "duoLarge" },
  equalPair: { kind: "compare", first: "pairTriangle", second: "pairSquare" },
  equalSlant: { kind: "compare", first: "pairSquare", second: "doubleSlant" },
  equalFull: { kind: "compare", first: "square", second: "arrow" },
  equalBand: { kind: "compare", first: "triangle", second: "band" },
  moreThree: { kind: "compare", first: "trioSquare", second: "pairSquare" },
  moreTrap: { kind: "compare", first: "trapThree", second: "pairSquare" },
  moreBig: { kind: "compare", first: "duoLarge", second: "square" },
  moreHexagon: { kind: "compare", first: "hexagon", second: "duoLarge" },
  half: { kind: "fraction", first: "pairSquare", lit: [0] },
  trioHalf: { kind: "fraction", first: "trioSquare", lit: [0] },
  halfWhole: { kind: "fraction", first: "triangle", lit: [0, 1] },
  quarter: { kind: "fraction", first: "square", lit: [0] },
  trioQuarter: { kind: "fraction", first: "trioSquare", lit: [1] },
  eighth: { kind: "fraction", first: "square", lit: [2] },
  squareEighth: { kind: "fraction", first: "square", lit: [5] },
} as const satisfies Record<string, AreaSpec>;

export type AreaId = keyof typeof AREA_TASKS;

interface AreaSpec {
  kind: "count" | "compare" | "fraction";
  first?: PuzzleId;
  second?: PuzzleId;
  /** Count the large triangle itself, drawn from four small ones. */
  large?: boolean;
  /** Solution indexes of the bright pieces in a fraction task. */
  lit?: readonly number[];
}

export interface AreaQuestion {
  kind: AreaSpec["kind"];
  first?: PuzzleId;
  second?: PuzzleId;
  large?: boolean;
  lit?: readonly number[];
  choices: string[];
  answer: string;
}

const area = (puzzle: PuzzleId) => PUZZLES[puzzle].target.size / 4;
const LARGE_AREA = 4;
/** Each piece's area in small triangles, in tray order. */
const PIECE_AREAS = [4, 4, 2, 1, 1, 2, 2];

/** One task's figures, choices and answer. With `rand`, sides swap and the count window moves. */
export function areaQuestion(id: AreaId, rand?: Rand): AreaQuestion {
  const task: AreaSpec = AREA_TASKS[id];
  switch (task.kind) {
    case "compare": {
      const swap = rand ? rand() < .5 : false;
      const [first, second] = swap ? [task.second!, task.first!] : [task.first!, task.second!];
      const difference = area(first) - area(second);
      return { kind: "compare", first, second, choices: ["left", "same", "right"], answer: difference === 0 ? "same" : difference > 0 ? "left" : "right" };
    }
    case "fraction": {
      const puzzle = PUZZLES[task.first!];
      const lit = task.lit ?? [];
      const bright = lit.reduce((sum, index) => sum + PIECE_AREAS[puzzle.solution[index].piece], 0);
      return { kind: "fraction", first: task.first, lit, choices: ["1/8", "1/4", "1/2"], answer: `1/${area(task.first!) / bright}` };
    }
    default: {
      const answer = task.large ? LARGE_AREA : area(task.first!);
      const start = Math.max(1, answer - (rand ? randInt(rand, 0, 2) : 1));
      return { kind: "count", first: task.first, large: task.large, choices: [0, 1, 2].map((step) => String(start + step)), answer: String(answer) };
    }
  }
}

/** The tasks of one round: seeded, no repeats until the list runs out. */
export function drawTasks(tasks: readonly AreaId[], count: number, seed: string): AreaQuestion[] {
  const rand = seededRandom(`${seed}:area`);
  const order: AreaId[] = [];
  while (order.length < count) order.push(...shuffle(rand, tasks));
  return order.slice(0, count).map((id, index) => areaQuestion(id, seededRandom(`${seed}:area:${index}`)));
}
