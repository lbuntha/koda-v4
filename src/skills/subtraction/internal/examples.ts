import { translate } from "../../../lib/i18n";
import type { WorkedExample } from "../../kit";
import { lessons } from "../lessons.json";

export const teachingLessons = lessons.filter((lesson) => lesson.params.question.mode);

/**
 * Two fixed problems for every method, as `[kind, numbers, other numbers]`.
 *
 * Fixed so the owner can record them, and two of them so the example is never
 * the question the child is being asked. The numbers are the ones the question
 * states: whole and known part for most methods, the two parts where the whole
 * is missing, and start, added, removed for the two-step story.
 */
type ExampleSpec = [kind: string, numbers: number[], other: number[]];

const EXAMPLES: Record<string, ExampleSpec> = {
  remove: ["take", [5, 2], [7, 3]],
  remainder: ["remainder", [6, 2], [8, 3]],
  separate: ["separate", [6, 4], [9, 3]],
  match_groups: ["match", [6, 4], [7, 5]],
  equation_match: ["equation", [6, 1], [7, 2]],
  count_back: ["back", [9, 2], [12, 3]],
  subtract_zero: ["zero", [4, 0], [7, 0]],
  subtract_all: ["all", [4, 4], [6, 6]],
  subtract_one: ["one", [6, 1], [9, 1]],
  fingers: ["fingers", [7, 2], [9, 4]],
  five: ["frame", [4, 1], [5, 3]],
  ten: ["frame", [8, 3], [9, 2]],
  from_five: ["partner", [5, 2], [5, 1]],
  from_ten: ["partner", [10, 3], [10, 4]],
  part_unknown: ["part", [7, 4], [9, 6]],
  subtrahend_unknown: ["gap", [11, 7], [14, 9]],
  minuend_unknown: ["parts", [6, 5], [8, 4]],
  path_back: ["path", [8, 3], [11, 4]],
  open_back: ["open", [46, 12], [58, 23]],
  count_up: ["up", [32, 28], [51, 46]],
  bridge_ten: ["bridge", [13, 5], [15, 8]],
  bridge_hundred: ["bridge", [120, 40], [130, 50]],
  compensate_subtrahend: ["compensate", [52, 19], [64, 28]],
  constant_difference: ["constant", [53, 28], [72, 37]],
  jump_tens_ones: ["jump", [68, 25], [79, 34]],
  family: ["family", [9, 4], [11, 3]],
  missing_addend: ["think", [12, 9], [15, 11]],
  doubles: ["double", [12, 6], [8, 4]],
  known_fact: ["known", [13, 7], [15, 8]],
  build_subtract: ["blocks", [46, 13], [58, 24]],
  multiples_ten: ["tens", [60, 20], [80, 30]],
  multiples_hundred: ["hundreds", [600, 200], [800, 300]],
  trade_ten: ["trade", [32, 15], [43, 26]],
  trade_hundred: ["tradeHundred", [325, 142], [436, 253]],
  chart_subtract: ["columns", [58, 26], [79, 45]],
  chart_three: ["three", [576, 243], [689, 354]],
  expanded: ["expanded", [67, 24], [85, 32]],
  check_addition: ["check", [56, 32], [78, 45]],
  left_right: ["leftRight", [76, 34], [89, 52]],
  standard: ["borrow", [42, 17], [63, 28]],
  cascade: ["cascade", [423, 187], [534, 268]],
  across_zero: ["acrossZero", [302, 145], [503, 237]],
  round_estimate: ["estimate", [612, 289], [723, 418]],
  reasonable: ["reasonable", [612, 289], [723, 418]],
  remove_result: ["leaves", [14, 5], [18, 6]],
  remove_change: ["went", [13, 8], [17, 9]],
  remove_start: ["start", [6, 9], [7, 12]],
  compare_difference: ["compare", [12, 8], [15, 9]],
  compare_bigger: ["bigger", [9, 4], [13, 5]],
  compare_smaller: ["smaller", [15, 6], [18, 5]],
  multi_step: ["multi", [8, 5, 4], [12, 6, 7]],
  compare_paths: ["routes", [52, 48], [71, 68]],
};

const WHOLE_MISSING = new Set(["minuend_unknown", "remove_start", "compare_bigger"]);
export const wholeIsMissing = (mode: string): boolean => WHOLE_MISSING.has(mode);

/** The number a question's stated numbers lead to. */
export function answerTo(mode: string, [a, b, c = 0]: number[]): number {
  if (mode === "multi_step") return a + b - c;
  return wholeIsMissing(mode) ? a + b : a - b;
}

/** The question in symbols, with the part the child must find left as "?". */
export function liveExpression(mode: string, [a, b, c = 0]: number[]): string {
  switch (mode) {
    case "subtrahend_unknown": case "remove_change": return `${a} − ? = ${b}`;
    case "minuend_unknown": case "remove_start": return `? − ${a} = ${b}`;
    case "missing_addend": return `${b} + ? = ${a}`;
    case "compare_bigger": return `${a} + ${b} = ?`;
    case "round_estimate": case "reasonable": return `${a} − ${b} ≈ ?`;
    case "family": return `${a}    ${b}    ${a - b}`;
    case "multi_step": return `${a} + ${b} − ${c} = ?`;
    case "compare_paths": return `${a} − ${b}`;
    default: return `${a} − ${b} = ?`;
  }
}

/** The three numbers a fact is made of: 5 − 2 and 5 − 3 are the same three. */
const factOf = (mode: string, values: number[]) =>
  [...values, answerTo(mode, values)].sort((x, y) => x - y).join();

const dots = (n: number, symbol = "●") => Array<string>(n).fill(symbol).join(" ") || "0";
const crossed = (left: number, gone: number) => [left && dots(left), gone && dots(gone, "✕")].filter(Boolean).join(" ");
const minus = (a: number, b: number) => `${a} − ${b} = ${a - b}`;
const plus = (a: number, b: number) => `${a} + ${b} = ${a + b}`;
const bar = (...parts: number[]) => parts.map((part) => `[ ${part} ]`).join(" ");
const back = (from: number, steps: number) => Array.from({ length: steps + 1 }, (_, i) => from - i).join(" → ");
const forward = (from: number, steps: number) => Array.from({ length: steps + 1 }, (_, i) => from + i).join(" → ");
const split = (n: number) => [n - (n % 100), (n % 100) - (n % 10), n % 10].filter(Boolean).join(" + ");
const blocks = (tens: number, ones: number) => [tens && dots(tens, "▮"), ones && dots(ones, "▪")].filter(Boolean).join("  ");
const frame = (left: number, gone: number, size: number) => {
  const cells = Array.from({ length: size }, (_, i) => (i < left ? "●" : i < left + gone ? "✕" : "□"));
  return [cells.slice(0, 5), cells.slice(5)].filter((row) => row.length).map((row) => row.join(" ")).join("\n");
};

/** What the child sees beside each of the three steps. */
function picturesFor(kind: string, mode: string, values: number[]): [string, string, string] {
  const [a, b, c = 0] = values;
  const d = a - b;
  const tens = b - (b % 10);
  const ones = b % 10;
  const digit = (n: number, place: number) => Math.floor(n / place) % 10;
  const column = (place: number) => minus(digit(a, place), digit(b, place));
  const counted = () => `${dots(d)}\n${Array.from({ length: d }, (_, i) => i + 1).join(" ")}`;
  switch (kind) {
    case "take": case "fingers": case "separate": case "leaves":
      return [dots(a), crossed(d, b), counted()];
    case "remainder": return [crossed(d, b), dots(b, "✕"), counted()];
    case "match": return [`${dots(a)}\n${dots(b, "○")}`, `${dots(b)}\n${dots(b, "○")}`, dots(d)];
    case "equation": return [`${dots(a)}\n${a}`, `${crossed(d, b)}\n${a} − ${b}`, `${dots(d)}\n${minus(a, b)}`];
    case "back": case "path": return [String(a), back(a, b), String(d)];
    case "zero": return [dots(a), "− 0", dots(a)];
    case "all": return [dots(a), dots(a, "✕"), "0"];
    case "one": return [String(a), "− 1", back(a, 1)];
    case "frame": case "partner": {
      const size = mode.endsWith("five") || mode === "five" ? 5 : 10;
      return [frame(a, 0, size), frame(d, b, size), `${dots(d)}\n${d}`];
    }
    case "part": return [`${a}\n${bar(b)} [ ? ]`, crossed(d, b), `${a}\n${bar(b, d)}`];
    case "gap": case "think": case "went":
      return [`${b} + ? = ${a}`, forward(b, d), plus(b, d)];
    case "parts": case "start": return [bar(a, b), plus(a, b), minus(a + b, a)];
    case "open": case "jump": case "leftRight":
      return [`${b} = ${split(b)}`, minus(a, tens), minus(a - tens, ones)];
    case "up": return [`${b} ⟶ ${a}`, forward(b, d), minus(a, b)];
    case "bridge": {
      const stop = a > 100 ? 100 : 10;
      return [minus(a, a - stop), `${b} = ${a - stop} + ${b - (a - stop)}`, minus(stop, b - (a - stop))];
    }
    case "compensate": {
      const rounded = tens + 10;
      return [`${b} → ${rounded}`, minus(a, rounded), plus(a - rounded, rounded - b)];
    }
    case "constant": {
      const extra = 10 - ones;
      return [`${plus(a, extra)}\n${plus(b, extra)}`, minus(a + extra, b + extra), minus(a, b)];
    }
    case "family": return [`${a}\n${bar(b, d)}`, `${plus(b, d)}\n${plus(d, b)}`, `${minus(a, b)}\n${minus(a, d)}`];
    case "double": return [`${dots(b)}\n${dots(b)}`, `${dots(b)}\n${dots(b, "✕")}`, minus(a, b)];
    case "known": return [minus(a, b - 1), `${b} = ${b - 1} + 1`, minus(d + 1, 1)];
    case "blocks": return [blocks(digit(a, 10), digit(a, 1)), `− ${blocks(digit(b, 10), digit(b, 1))}`, `${blocks(digit(d, 10), digit(d, 1))}\n${d}`];
    case "tens": case "hundreds": {
      const unit = kind === "tens" ? 10 : 100;
      const symbol = kind === "tens" ? "▮" : "▦";
      return [dots(a / unit, symbol), `${dots(d / unit, symbol)} ${dots(b / unit, "✕")}`, `${d / unit} × ${unit} = ${d}`];
    }
    case "trade": case "borrow":
      return [`${digit(a, 1)} < ${digit(b, 1)}`, `${a} = ${a - (a % 10) - 10} + ${(a % 10) + 10}`,
        `${minus((a % 10) + 10, ones)}\n${minus(a - (a % 10) - 10, tens)}`];
    case "tradeHundred": {
      const rods = digit(a, 10) + 10;
      return [`${digit(a, 10)} < ${digit(b, 10)}`, `${a} = ${(digit(a, 100) - 1) * 100} + ${rods * 10} + ${a % 10}`,
        `${minus(a % 10, ones)}\n${minus(rods * 10, digit(b, 10) * 10)}\n${minus((digit(a, 100) - 1) * 100, digit(b, 100) * 100)}`];
    }
    case "columns": return [`${a}\n${b}`, column(1), column(10)];
    case "three": return [column(1), column(10), column(100)];
    case "expanded": return [`${a} = ${split(a)}\n${b} = ${split(b)}`, `${minus(a - (a % 10), tens)}\n${minus(a % 10, ones)}`, split(d) + ` = ${d}`];
    case "check": return [minus(a, b), `${d} + ${b}`, plus(d, b)];
    case "cascade": case "acrossZero": {
      const hundreds = (digit(a, 100) - 1) * 100;
      const middle = kind === "cascade"
        ? `${a} = ${digit(a, 100) * 100} + ${(digit(a, 10) - 1) * 10} + ${(a % 10) + 10}`
        : `${a} = ${hundreds} + 100 + ${a % 10}`;
      const open = `${a} = ${hundreds} + ${(digit(a, 10) + 9) * 10} + ${(a % 10) + 10}`;
      return [middle, open, minus(a, b)];
    }
    case "estimate": case "reasonable": {
      const ra = Math.round(a / 100) * 100;
      const rb = Math.round(b / 100) * 100;
      return kind === "estimate" ? [`${a} → ${ra}`, `${b} → ${rb}`, minus(ra, rb)]
        : [`${a} → ${ra}\n${b} → ${rb}`, minus(ra, rb), `${d * 10}  >  ${ra - rb}`];
    }
    case "compare": return [`${bar(a)}\n${bar(b)}`, `${bar(b, d)}\n${bar(b)}`, minus(a, b)];
    case "bigger": return [bar(a), bar(a, b), plus(a, b)];
    case "smaller": return [bar(a), `${bar(d)} [ ✕ ${b} ]`, minus(a, b)];
    case "multi": return [plus(a, b), `${a + b} − ${c}`, minus(a + b, c)];
    case "routes": return [`${b} ⟶ ${a}`, forward(b, d), minus(a, b)];
    default: throw new Error(`No example pictures for ${mode}`);
  }
}

const QUESTION: Record<string, [question: string, solution: string]> = {
  subtrahend_unknown: ["goneQ", "partA"],
  part_unknown: ["partQ", "partA"],
  missing_addend: ["addQ", "partA"],
  minuend_unknown: ["wholeQ", "wholeA"],
  count_up: ["gapQ", "gapA"],
  match_groups: ["gapQ", "gapA"],
  family: ["familyQ", "familyA"],
  round_estimate: ["estimateQ", "estimateA"],
  reasonable: ["claimQ", "claimA"],
  compare_paths: ["routesQ", "routesA"],
  remove_result: ["leavesQ", "leavesA"],
  remove_change: ["wentQ", "wentA"],
  remove_start: ["startQ", "startA"],
  compare_difference: ["compareQ", "gapA"],
  compare_bigger: ["biggerQ", "groupA"],
  compare_smaller: ["smallerQ", "groupA"],
  multi_step: ["multiQ", "leavesA"],
};

export function subtractionExample(mode: string, lang?: string, live?: number[] | "alternate"): WorkedExample {
  const [kind, numbers, other] = EXAMPLES[mode];
  const clash = live === "alternate" || (live !== undefined && factOf(mode, live) === factOf(mode, numbers));
  const values = clash ? other : numbers;
  const [a, b, c = 0] = values;
  const answer = answerTo(mode, values);
  const estimate = Math.round(a / 100) * 100 - Math.round(b / 100) * 100;
  const line = (key: string) =>
    translate(`skills.subtraction.worked.${key}`, { a, b, c, answer, estimate, claim: answer * 10 }, lang);
  const [question, solution] = QUESTION[mode] ?? ["minusQ", "minusA"];
  const pictures = picturesFor(kind, mode, values);
  const expression = liveExpression(mode, values);
  return {
    question: line(question),
    questionVisual: mode === "reasonable" ? `${a} − ${b} = ${answer * 10} ?` : expression,
    steps: (["first", "next", "finish"] as const).map((key, i) => ({ text: line(`${kind}.${key}`), visual: pictures[i] })),
    solution: line(solution),
    solutionVisual: mode === "family" || mode === "compare_paths" ? minus(a, b)
      : expression.replace("?", String(mode === "round_estimate" || mode === "reasonable" ? estimate : answer)),
    returnLabel: line("return"),
    readSteps: true,
  };
}
