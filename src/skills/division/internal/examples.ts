import { translate } from "../../../lib/i18n";
import type { WorkedExample } from "../../kit";
import { lessons } from "../lessons.json";
import { friendliestTotal } from "./data/divisionEstimate";
import { digitSum, factorPairs, factorsOf, primeFactors } from "./data/divisionFactors";
import { digitsOf, shortDivisionSteps } from "./data/divisionNumbers";
import { friendlySplit } from "./data/divisionPlace";

export const teachingLessons = lessons.filter((lesson) => !lesson.params.question.practice);

/** A question as its numbers, in the order the question states them. */
export interface Asked {
  mode: string;
  values: number[];
  /** `which_meaning`: the group size is given, so the groups are what is missing. */
  counts?: boolean;
  /** Someone's claimed answer. */
  claim?: number;
  /** `too_big`: the answer whose leftover is too large. */
  wrong?: { quotient: number; remainder: number };
}

/**
 * Two fixed problems for every method, as `[kind, numbers, other numbers]`.
 *
 * Fixed so the owner can record them, and two of them so the example is never
 * the question the child is being asked. The total comes first, then what it
 * is divided by.
 */
const EXAMPLES: Record<string, [kind: string, numbers: number[], other: number[]]> = {
  share_out: ["share", [12, 3], [8, 4]],
  group_by_size: ["pack", [10, 2], [12, 4]],
  which_meaning: ["meaning", [12, 3], [10, 5]],
  to_equation: ["equation", [15, 3], [8, 2]],
  halve: ["half", [8, 2], [14, 2]],
  identity: ["self", [6, 1], [5, 5]],
  zero_rules: ["zero", [0, 3], [6, 0]],
  see_leftover: ["left", [11, 3], [14, 4]],
  total_and_side: ["row", [15, 3], [24, 4]],
  two_divisions: ["bothWays", [12, 3], [10, 2]],
  partial_row: ["rowLeft", [14, 4], [17, 5]],
  back_to_zero: ["hopBack", [15, 5], [12, 4]],
  count_hops: ["readHops", [18, 6], [20, 5]],
  forward_to_total: ["hopOn", [20, 5], [21, 7]],
  family: ["family", [24, 4], [35, 5]],
  table_divide: ["table", [24, 6], [27, 9]],
  missing_factor: ["missing", [42, 7], [48, 8]],
  easy_divisors: ["countUp", [30, 5], [40, 10]],
  repeated_halving: ["halves", [36, 4], [56, 8]],
  known_multiple: ["known", [54, 9], [21, 3]],
  known_fact: ["known", [56, 7], [66, 11]],
  record: ["record", [17, 5], [23, 4]],
  too_big: ["tooBig", [19, 4], [26, 6]],
  interpret: ["context", [17, 5], [22, 4]],
  choose_form: ["context", [26, 8], [19, 6]],
  tens_quotient: ["tens", [180, 3], [240, 6]],
  scale_down: ["scale", [350, 10], [2400, 100]],
  tens_into_tens: ["tensTens", [120, 40], [350, 70]],
  split_exact: ["split", [69, 3], [84, 4]],
  split_exchange: ["splitNew", [72, 4], [91, 7]],
  area_split: ["area", [52, 4], [78, 6]],
  chunks: ["chunk", [65, 5], [84, 7]],
  big_chunks: ["bigChunk", [276, 12], [480, 15]],
  short_exact: ["short", [84, 2], [96, 3]],
  short_exchange: ["carry", [75, 5], [92, 4]],
  short_remainder: ["carryLeft", [77, 3], [95, 4]],
  zero_digit: ["zeroDigit", [612, 6], [721, 7]],
  long_exact: ["long", [182, 13], [276, 12]],
  long_remainder: ["longLeft", [200, 14], [350, 16]],
  decimal_tail: ["decimal", [15, 2], [21, 4]],
  last_digit: ["lastDigit", [45, 5], [37, 2]],
  digit_sum: ["digitSum", [57, 3], [74, 9]],
  combined_test: ["twoTests", [132, 6], [326, 4]],
  factor_pairs: ["pairs", [12], [18]],
  common_factors: ["common", [12, 18], [20, 30]],
  prime_factors: ["primes", [12], [30]],
  compatible: ["friendly", [271, 9], [158, 4]],
  reasonable: ["range", [96, 4], [150, 6]],
  check_back: ["checkBack", [28, 4], [38, 5]],
  size_unknown: ["storyShare", [12, 4], [15, 3]],
  count_unknown: ["storyPack", [12, 3], [20, 4]],
  remainder_context: ["context", [22, 5], [30, 7]],
  unit_rate: ["storyRate", [18, 3], [20, 5]],
  times_comparison: ["storyTimes", [12, 3], [20, 4]],
  multi_step: ["storyMulti", [17, 5, 3], [20, 8, 4]],
  mean: ["mean", [4, 6, 5], [2, 7, 3]],
  compare_paths: ["routes", [96, 4], [120, 30]],
};

export const exampleKey = ({ mode }: Asked): string => mode;

/** A teaching lesson's own key, for the lines the owner records. */
export const lessonKey = (lesson: (typeof teachingLessons)[number]): string =>
  (lesson.params.question as { mode?: string }).mode ?? "compare_paths";

const YES_NO = new Set(["last_digit", "digit_sum", "combined_test"]);
/** Asked for something other than one whole number of equal groups. */
const NO_QUOTIENT = new Set([
  ...YES_NO, "which_meaning", "two_divisions", "family", "record", "too_big", "interpret", "choose_form", "short_remainder", "long_remainder",
  "decimal_tail", "chunks", "big_chunks", "factor_pairs", "common_factors", "prime_factors", "compatible", "reasonable", "check_back",
  "remainder_context", "compare_paths",
]);

/** The number a question's stated numbers lead to, where it asks for one. */
export function answerTo({ mode, values }: Asked): number | undefined {
  const [a, b, c] = values;
  if (NO_QUOTIENT.has(mode) || b === 0) return undefined;
  if (mode === "multi_step") return (a - b) / c;
  if (mode === "mean") return values.reduce((x, y) => x + y, 0) / values.length;
  return Math.floor(a / b);
}

/** The question in symbols, with the part the child must find left as "?". */
export function liveExpression({ mode, values, claim, wrong }: Asked): string {
  const [a, b, c] = values;
  switch (mode) {
    case "which_meaning": return `${a} ÷ ${b}`;
    case "missing_factor": return `${b} × ? = ${a}`;
    case "two_divisions": return `${b} × ${a / b} = ${a}`;
    case "family": return `${b}   ${a / b}   ${a}`;
    case "see_leftover": case "partial_row": case "record": case "short_remainder": case "long_remainder":
    case "chunks": case "big_chunks": case "interpret": case "choose_form": case "remainder_context": return `${a} ÷ ${b} = ? r ?`;
    case "too_big": return `${a} ÷ ${b} = ${wrong!.quotient} r ${wrong!.remainder} ?`;
    case "last_digit": case "digit_sum": case "combined_test": return `${a} ÷ ${b} ?`;
    case "factor_pairs": return `? × ? = ${a}`;
    case "common_factors": return `${a}   ${b}`;
    case "prime_factors": return `${a} = ? × ?`;
    case "compatible": return `${a} ÷ ${b} ≈ ?`;
    case "reasonable": return `${a} ÷ ${b} = ${claim} ?`;
    case "check_back": return `${a} ÷ ${b} = ${withLeft(a, b)}`;
    case "multi_step": return `(${a} − ${b}) ÷ ${c} = ?`;
    case "mean": return `(${values.join(" + ")}) ÷ ${values.length} = ?`;
    case "compare_paths": return `${a} ÷ ${b}`;
    default: return `${a} ÷ ${b} = ?`;
  }
}

const same = (one: number[], two: number[]) => one.join() === two.join();
const list = (n: number, of: (i: number) => string, by = " ") => Array.from({ length: n }, (_, i) => of(i)).join(by);
const dots = (n: number, symbol = "●") => list(n, () => symbol) || " ";
const plates = (groups: number, size: number) => list(groups, () => `[ ${dots(size)} ]`);
const rows = (count: number, width: number) => list(count, () => dots(width, "■"), "\n");
const withLeft = (n: number, d: number) => n % d === 0 ? `${n / d}` : `${Math.floor(n / d)} r ${n % d}`;
const divided = (n: number, d: number) => `${n} ÷ ${d} = ${withLeft(n, d)}`;
const times = (a: number, b: number) => `${a} × ${b} = ${a * b}`;
const sums = (parts: number[]) => `${parts.join(" + ")} = ${parts.reduce((x, y) => x + y, 0)}`;
const climb = (steps: number, size: number) => list(steps + 1, (i) => String(i * size), " → ");

/** What the child sees beside each of the three steps. */
function picturesFor(kind: string, { mode, values, claim, wrong }: Asked): [string, string, string] {
  const [a, b = 1, c = 0] = values;
  const q = Math.floor(a / b);
  const r = a % b;
  switch (kind) {
    case "share": case "half": case "storyShare": case "storyRate": return [plates(b, 1), plates(b, q), divided(a, b)];
    case "pack": case "storyPack": return [plates(1, b), plates(q, b), divided(a, b)];
    case "meaning": return [String(a), list(b, () => "[ ? ]"), `${a} ÷ ${b} = ?`];
    case "equation": return [`${a}`, `${a} ÷ ${b}`, divided(a, b)];
    case "self": return [plates(b, 0), plates(b, q), divided(a, b)];
    case "zero": return b === 0 ? [dots(a), `0 × ? = ${a}`, `0 × 1 = 0\n0 × 5 = 0`] : [plates(b, 0), `${b} × ? = 0`, divided(0, b)];
    case "left": return [plates(b, 1), `${plates(b, q)}   ${dots(r)}`, divided(a, b)];
    case "row": return [rows(b, 1), rows(b, q), divided(a, b)];
    case "bothWays": return [rows(b, q), divided(a, b), divided(a, q)];
    case "rowLeft": return [rows(1, b), `${rows(q, b)}\n${dots(r, "■")}`, divided(a, b)];
    case "hopBack": return [String(a), list(q + 1, (i) => String(a - i * b), " → "), divided(a, b)];
    case "readHops": return [dots(q, `↶ ${b}`), list(q, (i) => String(i + 1), "  "), divided(a, b)];
    case "hopOn": case "countUp": return ["0", climb(q, b), divided(a, b)];
    case "storyTimes": return [`[ ${b} ]`, list(q, () => `[ ${b} ]`), divided(a, b)];
    case "family": return [String(a), `${times(b, q)}\n${times(q, b)}`, `${divided(a, b)}\n${divided(a, q)}`];
    case "table": return [`${b}  →`, climb(q, b), divided(a, b)];
    case "missing": case "known": {
      const near = q > 5 ? 5 : 2;
      return [`${b} × ? = ${a}`, times(b, near), `${times(b, q)}\n${divided(a, b)}`];
    }
    case "halves": {
      const first = `${divided(a, 2)}`;
      const second = divided(a / 2, 2);
      return b === 8 ? [first, second, divided(a / 4, 2)] : [first, second, divided(a, 4)];
    }
    case "record": return [times(b, q), `${a} − ${b * q} = ${r}`, divided(a, b)];
    case "tooBig": return [`${wrong!.remainder}  ≥  ${b}`, `${wrong!.remainder} − ${b} = ${wrong!.remainder - b}\n${wrong!.quotient} + 1 = ${wrong!.quotient + 1}`, divided(a, b)];
    case "context": return [divided(a, b), "?", `${q}     ${q} + 1     ${r}`];
    case "tens": return [`${a} = ${a / 10} × 10`, divided(a / 10, b), times(q / 10, 10)];
    case "scale": return [times(1, b), `${a} = ? × ${b}`, divided(a, b)];
    case "tensTens": return [`${a} = ${a / 10} × 10\n${b} = ${b / 10} × 10`, divided(a / 10, b / 10), divided(a, b)];
    case "split": case "splitNew": case "area": {
      const parts = friendlySplit(a, b);
      return [`${a} = ${parts.join(" + ")}`, parts.map((part) => divided(part, b)).join("\n"), sums(parts.map((part) => part / b))];
    }
    case "chunk": case "bigChunk": {
      const step = [100, 50, 20, 10].find((n) => n * b <= a && (kind === "bigChunk" || n === 10))!;
      const left = a - step * b;
      return [times(b, step), `${a} − ${step * b} = ${left}\n${divided(left, b)}`, sums([step, q - step])];
    }
    case "short": case "carry": case "carryLeft": case "zeroDigit": {
      const steps = shortDivisionSteps(a, b);
      return [divided(steps[0].working, b), steps.slice(1).map((step) => divided(step.working, b)).join("\n"), divided(a, b)];
    }
    case "long": case "longLeft": {
      const [, first, second] = shortDivisionSteps(a, b);
      return [divided(first.working, b), `${times(b, first.quotientDigit)}\n${first.working} − ${b * first.quotientDigit} = ${first.carry}`, divided(second.working, b)];
    }
    case "decimal": return [divided(a, b), `${r}  →  ${r}.0`, `${a} ÷ ${b} = ${a / b}`];
    case "lastDigit": return [String(a), `${a}  →  ${a % 10}`, b === 5 ? "0   5" : b === 2 ? "0   2   4   6   8" : "0"];
    case "digitSum": return [sums(digitsOf(a)), climb(Math.ceil(digitSum(a) / b), b), divided(digitSum(a), b)];
    case "twoTests": return b === 6
      ? [String(a), `${a}  →  ${a % 10}\n${sums(digitsOf(a))}`, `${divided(a % 10, 2)}\n${divided(digitSum(a), 3)}`]
      : [String(a), `${a}  →  ${a % 100}`, divided(a % 100, 4)];
    case "pairs": {
      const found = factorPairs(a).map(([x, y]) => times(x, y));
      return [found[0], found.slice(0, 2).join("\n"), found.join("\n")];
    }
    case "common": return [`${divided(a, 2)}\n${divided(b, 2)}`, `${divided(a, 4)}\n${divided(b, 4)}`, shared(a, b).join("   ")];
    case "primes": {
      const primes = primeFactors(a);
      const rest = a / primes[0];
      return [`${a} = ${primes[0]} × ${rest}`, `${rest} = ${primes.slice(1).join(" × ")}`, `${a} = ${primes.join(" × ")}`];
    }
    case "friendly": {
      const near = friendliestTotal(a, b);
      return [`${a} ÷ ${b}`, `${times(b, near / b)}`, divided(near, b)];
    }
    case "range": return [`${times(b, 10)}\n${times(b, 100)}`, `${b * 10}  <  ${a}  <  ${b * 100}`, `${claim}  >  100`];
    case "checkBack": return [times(q, b), r ? `${q * b} + ${r} = ${a}` : `${q * b} + 0 = ${a}`, `${a} = ${a}`];
    case "storyMulti": return [`${a} − ${b}`, `${a} − ${b} = ${a - b}`, divided(a - b, c)];
    case "mean": return [sums(values), String(values.length), divided(values.reduce((x, y) => x + y, 0), values.length)];
    case "routes": return b % 10 === 0
      ? [`${a} ÷ ${b}`, `${a} = ${a / 10} × 10\n${b} = ${b / 10} × 10`, divided(a / 10, b / 10)]
      : [`${a} ÷ ${b}`, divided(a, 2), divided(a / 2, 2)];
    default: throw new Error(`No example pictures for ${kind} (${mode})`);
  }
}

const shared = (a: number, b: number) => factorsOf(a).filter((n) => b % n === 0);

const SPOKEN: Record<string, [question: string, solution: string]> = {
  share: ["shareQ", "shareA"], half: ["halfQ", "divideA"], pack: ["packQ", "packA"], meaning: ["meaningQ", "meaningA"], equation: ["equationQ", "divideA"],
  row: ["rowQ", "rowA"], bothWays: ["bothWaysQ", "bothWaysA"], rowLeft: ["rowLeftQ", "rowLeftA"], left: ["shareQ", "leftA"],
  hopBack: ["hopQ", "hopA"], readHops: ["hopQ", "hopA"], hopOn: ["hopQ", "hopA"], family: ["familyQ", "familyA"], missing: ["missingQ", "missingA"],
  record: ["divideQ", "leftA"], tooBig: ["tooBigQ", "leftA"], carryLeft: ["divideQ", "leftA"], longLeft: ["divideQ", "leftA"], decimal: ["divideQ", "decimalA"],
  pairs: ["pairsQ", "pairsA"], common: ["commonQ", "commonA"], primes: ["primesQ", "primesA"], friendly: ["friendlyQ", "friendlyA"], range: ["rangeQ", "rangeA"],
  checkBack: ["checkQ", "checkA"], storyShare: ["storyShareQ", "storyShareA"], storyPack: ["storyPackQ", "storyPackA"], storyRate: ["storyRateQ", "storyRateA"],
  storyTimes: ["storyTimesQ", "storyTimesA"], storyMulti: ["storyMultiQ", "storyMultiA"], mean: ["meanQ", "meanA"], routes: ["routesQ", "routesA"],
};

function spokenKeys(kind: string, { mode, values }: Asked): [string, string] {
  if (kind === "zero" && values[1] === 0) return ["zeroQ", "zeroA"];
  if (YES_NO.has(mode)) return ["fitsQ", values[0] % values[1] ? "fitsNo" : "fitsYes"];
  // Same sum, two questions: everyone has to go, or only the full ones count.
  if (kind === "context") return mode === "interpret" ? ["carsQ", "carsA"] : ["boxesQ", "boxesA"];
  return SPOKEN[kind] ?? ["divideQ", "divideA"];
}

export function divisionExample(key: string, lang?: string, live?: Asked | "alternate"): WorkedExample {
  const [kind, numbers, other] = EXAMPLES[key];
  // On the same rule where there is a choice, and never on the child's own numbers.
  const closer = typeof live === "object" && YES_NO.has(key) && live.values[1] === other[1] && !same(live.values, other);
  const values = live === "alternate" || closer || (typeof live === "object" && same(live.values, numbers)) ? other : numbers;
  const [a, b = 1, c = 0] = values;
  const q = Math.floor(a / b);
  const asked: Asked = {
    mode: key, values, claim: q * 10,
    wrong: { quotient: q - 1, remainder: (a % b) + b },
  };
  const answer = answerTo(asked) ?? q;
  const near = friendliestTotal(a, b);
  const line = (name: string) => translate(`skills.division.worked.${name}`, {
    a, b, c, answer, r: a % b, up: q + 1, claim: q * 10, wrongQ: q - 1, wrongR: (a % b) + b,
    exact: a / b, near, nearAnswer: near / b, count: values.length, values: values.join(", "),
    pairs: factorPairs(a).map(([x, y]) => `${x} × ${y}`).join(", "),
    shared: b ? shared(a, b).join(", ") : "", primes: primeFactors(a).join(" × "),
  }, lang);
  const [question, solution] = spokenKeys(kind, asked);
  const pictures = picturesFor(kind, asked);
  const expression = liveExpression(asked);
  const shown = answerTo(asked);
  return {
    question: line(question),
    questionVisual: expression,
    steps: (["first", "next", "finish"] as const).map((step, i) => ({ text: line(`${kind}.${step}`), visual: pictures[i] })),
    solution: line(solution),
    solutionVisual: expression.includes("? r ?") ? `${a} ÷ ${b} = ${withLeft(a, b)}` : shown === undefined ? pictures[2] : expression.replace("?", String(shown)),
    returnLabel: line("return"),
    readSteps: true,
  };
}
