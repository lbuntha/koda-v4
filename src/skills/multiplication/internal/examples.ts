import { translate } from "../../../lib/i18n";
import type { WorkedExample } from "../../kit";
import { lessons } from "../lessons.json";
import { applyAdjust, helperFor, strategiesFor, type Adjust, type Fact, type FactStrategy } from "./data/helperFacts";
import { factorPairsOf, isPrime, placeValueSplit } from "./data/multiplicationNumbers";

export const teachingLessons = lessons.filter((lesson) => !lesson.params.question.practice);

/** A question as its numbers, in the order the question states them. */
export interface Asked {
  mode: string;
  values: number[];
  /** The fact this one is built from, and the step from it. */
  helpers?: { a: number; b: number; product: number }[];
  adjust?: Adjust;
  /** Someone's claimed answer. */
  claim?: number;
  /** The second step of a two-step story. */
  subtracts?: boolean;
  /** What to look for along a row of the table. */
  fits?: (product: number) => boolean;
}

/**
 * Two fixed problems for every method, as `[kind, numbers, other numbers]`.
 *
 * Fixed so the owner can record them, and two of them so the example is never
 * the question the child is being asked. The numbers are the ones a question
 * states: groups then how many in each, or the total then the part known.
 */
const EXAMPLES: Record<string, [kind: string, numbers: number[], other: number[]]> = {
  make_groups: ["make", [3, 2], [4, 3]],
  equal_or_not: ["same", [3, 3, 2], [4, 4, 4]],
  repeated_addition: ["repeat", [3, 5], [4, 2]],
  groups_to_equation: ["equation", [2, 4], [3, 6]],
  factor_roles: ["roles", [3, 4], [5, 2]],
  times_one: ["one", [1, 5], [6, 1]],
  times_zero: ["zero", [4, 0], [6, 0]],
  build_array: ["rows", [2, 5], [3, 4]],
  read_array: ["rows", [3, 5], [4, 6]],
  commute: ["turn", [2, 5], [3, 6]],
  array_to_equation: ["both", [3, 4], [2, 7]],
  missing_dimension: ["side", [12, 3], [20, 5]],
  split_array: ["split", [7, 6], [8, 4]],
  skip_count: ["hops", [4, 5], [5, 2]],
  hops_to_product: ["hopsTo", [4, 3], [3, 6]],
  missing_hop: ["countHops", [15, 5], [12, 4]],
  count_multiples: ["multiple", [14, 4], [18, 3]],
  doubles: ["double", [2, 6], [2, 8]],
  tens: ["tens", [4, 10], [7, 10]],
  fives: ["fives", [5, 8], [5, 6]],
  double_double: ["doubleDouble", [4, 6], [4, 7]],
  triple_double: ["tripleDouble", [8, 6], [8, 7]],
  "add_a_group:3": ["addGroup", [3, 6], [3, 8]],
  "add_a_group:6": ["addGroup", [6, 7], [6, 8]],
  subtract_a_group: ["takeGroup", [9, 6], [9, 4]],
  "break_apart:7": ["breakApart", [7, 8], [7, 6]],
  "break_apart:12": ["breakApart", [12, 6], [11, 4]],
  near_square: ["nearSquare", [6, 7], [8, 9]],
  known_fact: ["known", [6, 9], [4, 8]],
  find_cell: ["find", [6, 7], [4, 9]],
  pattern_hunt: ["hunt", [3], [7]],
  squares: ["square", [4, 4], [6, 6]],
  commutative_pairs: ["swap", [3, 8], [5, 9]],
  associative: ["three", [2, 5, 3], [4, 5, 2]],
  halve_double: ["halve", [6, 15], [8, 25]],
  factor_pairs: ["pairs", [12], [18]],
  prime_composite: ["prime", [15], [13]],
  times_ten_hundred: ["scale", [24, 10], [36, 100]],
  multiples_of_ten: ["timesTens", [3, 40], [6, 20]],
  tens_times_tens: ["tensTens", [30, 40], [20, 60]],
  rect_area: ["area", [6, 3], [5, 4]],
  area_2x1: ["pieces", [23, 4], [35, 3]],
  partial_products: ["partial", [34, 6], [27, 5]],
  area_2x2: ["four", [23, 14], [32, 25]],
  no_regroup: ["column", [23, 3], [42, 2]],
  regroup: ["carry", [27, 3], [46, 2]],
  two_digit: ["twoRows", [23, 14], [31, 25]],
  round_estimate: ["estimate", [38, 6], [72, 4]],
  reasonable: ["claim", [48, 6], [71, 4]],
  equal_groups_total: ["storyTotal", [4, 5], [3, 6]],
  groups_unknown: ["storyGroups", [12, 3], [20, 4]],
  size_unknown: ["storySize", [12, 4], [15, 3]],
  times_as_many: ["storyTimes", [4, 3], [5, 4]],
  rate: ["storyRate", [6, 4], [5, 3]],
  multi_step: ["storyMulti", [3, 4, 5], [2, 6, 3]],
  compare_paths: ["routes", [9, 7], [4, 8]],
};

/** Two lessons share a mode when the number being practised tells them apart. */
export const exampleKey = ({ mode, values }: Asked): string => {
  if (mode === "add_a_group") return `${mode}:${values[0] === 3 ? 3 : 6}`;
  if (mode === "break_apart") return `${mode}:${values[0] === 7 ? 7 : 12}`;
  return mode;
};

/** A teaching lesson's own key, for the lines the owner records. */
export function lessonKey(lesson: (typeof teachingLessons)[number]): string {
  const { mode = "compare_paths", drivers } = lesson.params.question as { mode?: string; drivers?: number[] };
  return exampleKey({ mode, values: [drivers?.[0] ?? 0] });
}

const TOTAL_FIRST = new Set(["missing_dimension", "missing_hop", "groups_unknown", "size_unknown"]);

/** The number a question's stated numbers lead to, where it asks for one. */
export function answerTo({ mode, values, subtracts }: Asked): number | undefined {
  const [a, b = 1, c = 0] = values;
  if (["equal_or_not", "count_multiples", "pattern_hunt", "factor_pairs", "prime_composite", "commute", "factor_roles", "compare_paths", "reasonable", "commutative_pairs", "round_estimate"].includes(mode)) return undefined;
  if (TOTAL_FIRST.has(mode)) return a / b;
  if (mode === "associative") return a * b * c;
  if (mode === "multi_step") return a * b + (subtracts ? -c : c);
  return a * b;
}

/** The question in symbols, with the part the child must find left as "?". */
export function liveExpression({ mode, values, subtracts, claim }: Asked): string {
  const [a, b, c] = values;
  switch (mode) {
    case "equal_or_not": return values.join("   ");
    case "repeated_addition": return `${values[0] > 6 ? `${a} × ${b}` : Array(a).fill(b).join(" + ")} = ?`;
    case "missing_dimension": case "missing_hop": case "groups_unknown": return `? × ${b} = ${a}`;
    case "size_unknown": return `${b} × ? = ${a}`;
    case "count_multiples": return `? × ${b} = ${a}`;
    case "commute": case "factor_roles": case "commutative_pairs": case "compare_paths": return `${a} × ${b}`;
    case "pattern_hunt": return `${a} × ?`;
    case "associative": return `${a} × ${b} × ${c} = ?`;
    case "factor_pairs": return `? × ? = ${a}`;
    case "prime_composite": return String(a);
    case "round_estimate": return `${a} × ${b} ≈ ?`;
    case "reasonable": return `${a} × ${b} = ${claim} ?`;
    case "multi_step": return `${a} × ${b} ${subtracts ? "−" : "+"} ${c} = ?`;
    default: return `${a} × ${b} = ?`;
  }
}

const STRATEGY: Record<string, FactStrategy> = {
  fives: "fives", double_double: "double_double", triple_double: "triple_double",
  add_a_group: "add_a_group", subtract_a_group: "subtract_a_group", break_apart: "break_apart", near_square: "near_square",
};

/** The known fact a harder one is reached from: the lesson's own when it has one. */
export function routeTo({ mode, values, helpers, adjust }: Asked): { helpers: { a: number; b: number; product: number }[]; adjust: Adjust } {
  if (helpers?.length && adjust) return { helpers, adjust };
  const fact: Fact = [values[0], values[1]];
  const row = (STRATEGY[mode] && helperFor(fact, STRATEGY[mode])) || strategiesFor(fact)[0];
  return { helpers: row.helpers.map(([a, b]) => ({ a, b, product: a * b })), adjust: row.adjust };
}

export const roundEasy = (n: number): number => n < 10 ? n : n < 100 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100;

const same = (one: number[], two: number[]) => [...one].sort((x, y) => x - y).join() === [...two].sort((x, y) => x - y).join();
const dots = (n: number, symbol = "●") => Array<string>(n).fill(symbol).join(" ") || "○";
const plates = (sizes: number[]) => sizes.map((n) => `[ ${n ? dots(n) : " "} ]`).join(" ");
const grid = (rows: number, cols: number) => Array<string>(rows).fill(dots(cols, "■")).join("\n");
const climb = (steps: number, size: number, from = 0) => Array.from({ length: steps + from }, (_, i) => (i + 1 - from) * size).join(" → ");
const times = (...n: number[]) => `${n.join(" × ")} = ${n.reduce((x, y) => x * y, 1)}`;
const sums = (parts: number[]) => `${parts.join(" + ")} = ${parts.reduce((x, y) => x + y, 0)}`;
const split = (n: number) => `${n} = ${placeValueSplit(n).join(" + ")}`;

/** What the last small move does, written out. */
const moved = (products: number[], adjust: Adjust): string => {
  const last = products[products.length - 1];
  const end = applyAdjust(products, adjust);
  switch (adjust.kind) {
    case "double": return `${last} + ${last} = ${end}`;
    case "halve": return `${last} = ${end} + ${end}`;
    case "add_group": return `${last} + ${adjust.of} = ${end}`;
    case "subtract_group": return `${last} − ${adjust.of} = ${end}`;
    case "sum": return sums(products);
  }
};

/** What the child sees beside each of the three steps. */
function picturesFor(kind: string, asked: Asked): [string, string, string] {
  const [a, b = 1, c = 0] = asked.values;
  switch (kind) {
    case "make": case "storyTotal": return [plates(Array(a).fill(b)), climb(a, b), times(a, b)];
    case "same": return [plates(asked.values.slice(0, 1)), plates(asked.values), asked.values.slice(1).reduce((text, n, i) => `${text} ${n === asked.values[i] ? "=" : "≠"} ${n}`, String(a))];
    case "repeat": return [plates(Array(a).fill(b)), Array(a).fill(b).join(" + "), climb(a, b)];
    case "equation": case "roles": return [plates(Array(a).fill(b)), `${a} × ${b}`, times(a, b)];
    case "one": return [plates(Array(a).fill(b)), climb(a, b), times(a, b)];
    case "zero": return [plates(Array(a).fill(0)), `${Array(a).fill(0).join(" + ")}`, times(a, 0)];
    case "rows": case "square": return [grid(a, b), climb(a, b), times(a, b)];
    case "area": return [dots(a, "■"), grid(b, a), times(a, b)];
    case "turn": case "both": return [`${grid(a, b)}\n${a} × ${b}`, `${grid(b, a)}\n${b} × ${a}`, `${times(a, b)}\n${times(b, a)}`];
    case "side": case "countHops": case "storyGroups": return [`0`, climb(a / b, b, 1), `${times(a / b, b)}`];
    case "split": return [`${a} = 5 + ${a - 5}`, `${times(5, b)}\n${times(a - 5, b)}`, sums([5 * b, (a - 5) * b])];
    case "hops": return ["0", climb(a, b, 1), times(a, b)];
    case "hopsTo": return [dots(a, "↷"), dots(a, `+${b}`), climb(a, b, 1)];
    case "multiple": {
      const landings = climb(Math.ceil(a / b), b, 1);
      return ["0", landings, a % b ? `${Math.floor(a / b) * b} → ${a} ✕ → ${Math.ceil(a / b) * b}` : times(a / b, b)];
    }
    case "double": return [plates([b, b]), `${b} + ${b}`, times(2, b)];
    case "tens": return [dots(a, "▮"), climb(a, 10), times(a, 10)];
    case "fives": case "doubleDouble": case "tripleDouble": case "addGroup": case "takeGroup": case "nearSquare": case "known": {
      const { helpers, adjust } = routeTo(asked);
      const products = helpers.map((helper) => helper.product);
      const line = (i: number) => times(helpers[i].a, helpers[i].b);
      if (kind === "tripleDouble") return [line(0), `${products[0]} + ${products[0]} = ${products[1]}`, moved(products, adjust)];
      const middle = kind === "known" ? line(0) : kind === "fives" ? `5 + 5 = 10` : kind === "doubleDouble" ? "2 + 2 = 4"
        : kind === "takeGroup" ? "10 − 1 = 9" : `${helpers[0].a} + 1 = ${helpers[0].a + 1}`;
      return kind === "known" ? [`${a} × ${b}`, middle, moved(products, adjust)] : [line(0), middle, moved(products, adjust)];
    }
    case "breakApart": {
      const { helpers } = routeTo(asked);
      return [`${a} = ${helpers.map((helper) => helper.a).join(" + ")}`, helpers.map((helper) => times(helper.a, helper.b)).join("\n"), sums(helpers.map((helper) => helper.product))];
    }
    case "find": return [`${a} →`, `${a} →   ↓ ${b}`, times(a, b)];
    case "hunt": {
      const row = [1, 2, 3, 4].map((n) => n * a);
      return [row.join("   "), row.map((n) => `${n} ${n % 2 ? "✕" : "✓"}`).join("   "), row.filter((n) => n % 2 === 0).join("   ")];
    }
    case "swap": return [`${a} × ${b}`, `${b} × ${a}`, `${times(a, b)}\n${times(b, a)}`];
    case "three": return [`${a} × ${b} × ${c}`, times(a, b), times(a * b, c)];
    case "halve": return [`${a} = ${a / 2} + ${a / 2}`, `${b} + ${b} = ${b * 2}`, times(a / 2, b * 2)];
    case "pairs": {
      const found = factorPairsOf(a).map(([x, y]) => times(x, y));
      return [found[0], found.slice(0, 2).join("\n"), found.join("\n")];
    }
    case "prime": {
      const [, pair] = factorPairsOf(a);
      return [`2 × ${Math.floor(a / 2)} = ${Math.floor(a / 2) * 2}\n2 × ${Math.ceil(a / 2)} = ${Math.ceil(a / 2) * 2}`,
        pair ? times(...pair) : `3 × 4 = 12\n3 × 5 = 15`, pair ? times(...pair) : `1 × ${a} = ${a}`];
    }
    case "scale": return [split(a), placeValueSplit(a).map((part) => times(part, b)).join("\n"), times(a, b)];
    case "timesTens": return [times(b / 10, 10).split(" = ").reverse().join(" = "), times(a, b / 10), times(a * b / 10, 10)];
    case "tensTens": return [`${a} = ${a / 10} × 10\n${b} = ${b / 10} × 10`, times(a / 10, b / 10), times((a / 10) * (b / 10), 100)];
    case "pieces": case "partial": return [split(a), placeValueSplit(a).map((part) => times(part, b)).join("\n"), sums(placeValueSplit(a).map((part) => part * b))];
    case "four": {
      const parts = placeValueSplit(a).flatMap((left) => placeValueSplit(b).map((right) => [left, right]));
      return [`${split(a)}\n${split(b)}`, parts.map(([x, y]) => times(x, y)).join("\n"), sums(parts.map(([x, y]) => x * y))];
    }
    case "column": return [times(a % 10, b), times(Math.floor(a / 10), b), times(a, b)];
    case "carry": {
      const carried = Math.floor(((a % 10) * b) / 10);
      return [times(a % 10, b), `${((a % 10) * b) % 10}   ↰ ${carried}`, `${Math.floor(a / 10)} × ${b} + ${carried} = ${Math.floor(a / 10) * b + carried}`];
    }
    case "twoRows": return [times(a, b % 10), times(a, b - (b % 10)), sums([a * (b % 10), a * (b - (b % 10))])];
    case "estimate": return [`${a} → ${roundEasy(a)}`, String(b), times(roundEasy(a), b)];
    case "claim": return [`${a} → ${roundEasy(a)}`, times(roundEasy(a), b), `${a * b * 10}  >  ${roundEasy(a) * b}`];
    case "storySize": return [plates(Array(b).fill(0)), plates(Array(b).fill(1)), plates(Array(b).fill(a / b))];
    case "storyTimes": return [`[ ${a} ]`, Array(b).fill(`[ ${a} ]`).join(" "), times(a, b)];
    case "storyRate": return [plates([a]), Array(b).fill(`[ ${a} ]`).join(" "), climb(b, a)];
    case "storyMulti": return [times(a, b), `${a * b} + ${c}`, sums([a * b, c])];
    case "routes": {
      const { helpers, adjust } = routeTo(asked);
      return [`${a} × ${b}`, times(helpers[0].a, helpers[0].b), moved(helpers.map((helper) => helper.product), adjust)];
    }
    default: throw new Error(`No example pictures for ${kind}`);
  }
}

const SPOKEN: Record<string, [question: string, solution: string]> = {
  roles: ["rolesQ", "rolesA"], turn: ["turnQ", "turnA"], both: ["bothQ", "bothA"], side: ["sideQ", "sideA"],
  countHops: ["countHopsQ", "countHopsA"], hunt: ["huntQ", "huntA"], swap: ["swapQ", "swapA"], three: ["threeQ", "threeA"],
  pairs: ["pairsQ", "pairsA"], estimate: ["estimateQ", "estimateA"], claim: ["claimQ", "claimA"], area: ["areaQ", "areaA"],
  storyTotal: ["storyTotalQ", "applesA"], storyGroups: ["storyGroupsQ", "storyGroupsA"], storySize: ["storySizeQ", "storySizeA"],
  storyTimes: ["storyTimesQ", "storyTimesA"], storyRate: ["storyRateQ", "storyRateA"], storyMulti: ["storyMultiQ", "applesA"],
  routes: ["routesQ", "routesA"],
};

function spokenKeys(kind: string, values: number[]): [string, string] {
  if (kind === "same") return ["sameQ", values.every((n) => n === values[0]) ? "sameYes" : "sameNo"];
  if (kind === "multiple") return ["multipleQ", values[0] % values[1] ? "multipleNo" : "multipleYes"];
  if (kind === "prime") return ["primeQ", isPrime(values[0]) ? "primeYes" : "primeNo"];
  return SPOKEN[kind] ?? ["timesQ", "timesA"];
}

export function multiplicationExample(key: string, lang?: string, live?: Asked | "alternate"): WorkedExample {
  const [kind, numbers, other] = EXAMPLES[key];
  const values = live === "alternate" || (live && same(live.values, numbers)) ? other : numbers;
  const [a, b, c] = values;
  const asked: Asked = { mode: key.split(":")[0], values, claim: a * b * 10 };
  const answer = answerTo(asked) ?? a * b;
  const estimate = roundEasy(a) * roundEasy(b);
  const pair = factorPairsOf(a)[1] ?? [1, a];
  const line = (name: string) => translate(`skills.multiplication.worked.${name}`, {
    a, b, c, answer, estimate, claim: a * b * 10, sizes: values.join(", "), p: pair[0], q: pair[1],
    pairs: factorPairsOf(a).map(([x, y]) => `${x} × ${y}`).join(", "),
  }, lang);
  const [question, solution] = spokenKeys(kind, values);
  const pictures = picturesFor(kind, asked);
  const expression = liveExpression(asked);
  const shown = answerTo(asked) ?? (key === "round_estimate" ? estimate : undefined);
  return {
    question: line(question),
    questionVisual: expression,
    steps: (["first", "next", "finish"] as const).map((step, i) => ({ text: line(`${kind}.${step}`), visual: pictures[i] })),
    solution: line(solution),
    solutionVisual: shown === undefined ? pictures[2] : expression.replace("?", String(shown)),
    returnLabel: line("return"),
    readSteps: true,
  };
}
