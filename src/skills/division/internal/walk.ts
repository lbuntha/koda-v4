import { dealFrames, equalGroups, packFrames, type Walk } from "../../kit/learn";
import { digitsOf, shortDivisionSteps } from "./data/divisionNumbers";
import { friendlySplit } from "./data/divisionPlace";
import { friendliestTotal } from "./data/divisionEstimate";
import type { Asked } from "./examples";

const cards = (task: string, ...lines: string[]): Walk => ({ kind: "cards", task, cards: lines });
const times = (a: number, b: number) => `${a} × ${b} = ${a * b}`;

/** Facts most children know, to step from. The one that is the answer is left out. */
const anchors = (divisor: number, answer: number, upTo = Infinity) =>
  [2, 5, 10].filter((n) => n !== answer && n * divisor <= upTo).map((n) => times(divisor, n));

/** Each lesson's real method on the child's own numbers, one step short of the answer. */
export function walkFor(asked: Asked): Walk {
  const { mode, values } = asked;
  const [a, b = 1, c = 0] = values;
  const q = b ? Math.floor(a / b) : 0;
  const deal = (task: string, look: "plate" | "row" = "plate"): Walk =>
    ({ kind: "fill", task, total: a, frames: dealFrames(b, q), look, move: "walk.deal" });
  const pack = (task: string, look: "plate" | "row" = "plate"): Walk =>
    ({ kind: "fill", task, total: a, frames: packFrames(q, b), look, move: "walk.pack" });
  const hops = (task: string, from: number, by: number): Walk => ({ kind: "line", task, from, jumps: equalGroups(q, by), find: "jumps" });
  const divide = (task = "walk.known") => cards(task, ...anchors(b, q, a), `${b} × ? = ${a}`);
  switch (mode) {
    case "share_out": case "halve": case "identity": return deal("walk.oneEach");
    case "group_by_size": return pack("walk.groups");
    case "which_meaning": return asked.counts
      ? cards("walk.unknown", `${a}`, `[ ${b} ]  [ ${b} ]  …  ?`)
      : cards("walk.unknown", `${a}`, Array<string>(b).fill("[ ? ]").join(" "));
    case "to_equation": return cards("walk.total", `${a}`, `${a} ÷ ?`, "? ÷ ? = ?");
    case "zero_rules": return b === 0
      ? cards("walk.zero", "0 × 1 = 0", "0 × 5 = 0", `0 × ? = ${a}`)
      : cards("walk.zero", `${b} × 2 = ${b * 2}`, `${b} × 1 = ${b}`, `${b} × ? = 0`);
    case "see_leftover": return deal("walk.oneAndLeft");
    case "total_and_side": return deal("walk.oneRow", "row");
    case "two_divisions": return cards("walk.cards", `${b} × ${q} = ${a}`, `${a} ÷ ${b} = ?`, `${a} ÷ ${q} = ?`);
    case "partial_row": return pack("walk.rowsLeft", "row");
    case "back_to_zero": case "count_hops": return hops("walk.jumps", a, -b);
    case "forward_to_total": case "table_divide": case "easy_divisors": return hops("walk.jumps", 0, b);
    case "family": return cards("walk.cards", times(b, q), `${q} × ${b} = ?`, `${a} ÷ ${b} = ?`, `${a} ÷ ${q} = ?`);
    case "missing_factor": case "known_multiple": case "known_fact": return divide();
    case "repeated_halving": return cards("walk.cards",
      ...(b === 8 ? [`${a} ÷ 2 = ${a / 2}`, `${a / 2} ÷ 2 = ${a / 4}`] : [`${a} ÷ 2 = ${a / 2}`]), `${b === 8 ? a / 4 : a / 2} ÷ 2 = ?`);
    case "record": return cards("walk.closest", ...anchors(b, q, a), `${b} × ?  ≤  ${a}`, `${a} − ? = ?`);
    case "too_big": {
      const { quotient, remainder } = asked.wrong!;
      return cards("walk.again", `${remainder}  ≥  ${b}`, `${remainder} − ${b} = ?`, `${quotient} + 1 = ?`);
    }
    case "interpret": case "choose_form": case "remainder_context":
      return cards("walk.wants", ...anchors(b, q, a), `${a} ÷ ${b} = ? r ?`);
    case "tens_quotient": return cards("walk.cards", `${a} = ${a / 10} × 10`, `${a / 10} ÷ ${b} = ?`, "? × 10 = ?");
    case "scale_down": return cards("walk.known", ...[1, 10, 50].filter((n) => n !== q && n * b <= a).map((n) => times(n, b)), `? × ${b} = ${a}`);
    case "tens_into_tens": return cards("walk.known", `${a} = ${a / 10} × 10`, `${b} = ${b / 10} × 10`, `${a / 10} ÷ ${b / 10} = ?`);
    case "split_exact": case "split_exchange": case "area_split": {
      const parts = friendlySplit(a, b);
      return cards("walk.cards", `${a} = ${parts.join(" + ")}`, ...parts.map((part) => `${part} ÷ ${b} = ?`), ...(parts.length > 1 ? [`${parts.map(() => "?").join(" + ")} = ?`] : []));
    }
    case "chunks": case "big_chunks": {
      const step = (mode === "chunks" ? [10, 5] : [100, 50, 20, 10, 5]).find((n) => n * b <= a && n !== q) ?? 1;
      return cards("walk.cards", times(b, step), `${a} − ${step * b} = ?`, `? ÷ ${b} = ?`, `${step} + ? = ?`);
    }
    case "short_exact": case "short_exchange": case "short_remainder": case "zero_digit":
      return cards("walk.places", ...shortDivisionSteps(a, b).map((step, i) =>
        i === 0 || mode === "short_exact" ? `${step.working} ÷ ${b} = ?` : `?${step.digit} ÷ ${b} = ?`));
    case "long_exact": case "long_remainder": {
      const steps = shortDivisionSteps(a, b);
      const start = steps.findIndex((step) => step.quotientDigit > 0);
      return cards("walk.places", times(b, 2), times(b, 5), `${steps[start].working} ÷ ${b} = ?`,
        ...steps.slice(start + 1).map((step) => `?${step.digit} ÷ ${b} = ?`));
    }
    case "decimal_tail": return cards("walk.point", `${a} ÷ ${b} = ? r ?`, `?0 ÷ ${b} = ?`);
    case "last_digit": return cards("walk.passes", `${a}  →  ${a % 10}`, `÷ ${b}:   ${b === 2 ? "0  2  4  6  8" : b === 5 ? "0  5" : "0"}`);
    case "digit_sum": return cards("walk.passes", `${digitsOf(a).join(" + ")} = ?`, `? ÷ ${b}`);
    case "combined_test": return b === 4
      ? cards("walk.passes", `${a}  →  ${String(a % 100).padStart(2, "0")}`, `${a % 100} ÷ 4 = ?`)
      : cards("walk.passes", `÷ 2:   0  2  4  6  8`, `${a}  →  ${a % 10}`, `${digitsOf(a).join(" + ")} = ?`, "? ÷ 3");
    case "factor_pairs": return cards("walk.pairs", times(1, a), ...[2, 3, 4, 5].filter((n) => n * n <= a).map((n) => `${n} × ? = ${a}`));
    case "common_factors": return cards("walk.fitsBoth", ...[2, 3, 5].map((n) => `${a} ÷ ${n}      ${b} ÷ ${n}`));
    case "prime_factors": return cards("walk.primes", ...[2, 3, 5].map((n) => `${n} × ? = ${a}`));
    case "compatible": {
      const tens = friendliestTotal(a, b) / b;
      return cards("walk.easyNear", ...[tens - 10, tens, tens + 10].filter((n) => n > 0).map((n) => `${b} × ${n} = ?`));
    }
    case "reasonable": return cards("walk.range", times(b, 10), times(b, 100), `${a}`);
    case "check_back": return a % b
      ? cards("walk.cards", `${q} × ${b} = ?`, `? + ${a % b} = ?`)
      : cards("walk.cards", `${q} × ${b} = ?`, `? = ${a} ?`);
    case "size_unknown": case "unit_rate": return a <= 40 && q <= 10 ? deal("walk.oneEach") : divide();
    case "count_unknown": case "times_comparison": return q <= 12 ? hops("walk.jumps", 0, b) : divide();
    case "multi_step": return cards("walk.cards", `${a} − ${b} = ?`, `? ÷ ${c} = ?`);
    case "mean": return cards("walk.cards", `${values.join(" + ")} = ?`, `? ÷ ${values.length} = ?`);
    case "compare_paths": return cards("walk.choose", `${a} ÷ 10 = ?`, `${b} ÷ 2 = ?`, `${b} × 12 = ${b * 12}`, String(a).split("").map((digit, i, all) => Number(digit) * 10 ** (all.length - 1 - i)).filter(Boolean).map((part) => `${part} ÷ ${b} = ?`).join("\n"));
    default: throw new Error(`division: no walk for ${mode}`);
  }
}
