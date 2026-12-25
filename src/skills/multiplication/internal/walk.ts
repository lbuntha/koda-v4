import { equalGroups, dealFrames, type Walk } from "../../kit/learn";
import { placeValueSplit } from "./data/multiplicationNumbers";
import { routeTo, type Asked } from "./examples";

const cards = (task: string, ...lines: string[]): Walk => ({ kind: "cards", task, cards: lines });
const parts = (n: number) => `${n} = ${placeValueSplit(n).join(" + ")}`;
const digits = (n: number) => String(n).split("").map(Number).reverse();

const nearest = (n: number): string => {
  const unit = n < 100 ? 10 : 100;
  const low = Math.floor(n / unit) * unit;
  return n % unit === 0 ? `${n}` : `${low}  ←  ${n}  →  ${low + unit}`;
};

/** Each lesson's real method on the child's own numbers, one step short of the answer. */
export function walkFor(asked: Asked): Walk {
  const { mode, values } = asked;
  const [a, b = 1, c = 0] = values;
  const groups = (task: string, count: number, size: number, look: "plate" | "row" = "plate"): Walk =>
    ({ kind: "groups", task, sizes: equalGroups(count, size), look, count: "total" });
  const hops = (count: number, size: number, find: "landing" | "jumps", task = `walk.${find}`): Walk =>
    ({ kind: "line", task, from: 0, jumps: equalGroups(count, size), find });
  switch (mode) {
    case "make_groups": case "repeated_addition": case "times_one": case "equal_groups_total":
      return groups("walk.total", a, b);
    // Counting empty groups would say "zero" at every one: the sum asks instead.
    case "times_zero": return cards("walk.total", `${a} × 0`, `${Array<number>(Math.min(a, 6)).fill(0).join(" + ")}${a > 6 ? " + …" : ""} = ?`);
    case "groups_to_equation": return groups("walk.equation", a, b);
    case "factor_roles": return groups("walk.roles", a, b);
    case "equal_or_not": return { kind: "groups", task: "walk.same", sizes: values, look: "plate", count: "each" };
    case "times_as_many": case "rate": return groups("walk.total", b, a);
    case "build_array": case "read_array": case "squares": return groups("walk.total", a, b, "row");
    case "rect_area": return groups("walk.total", b, a, "row");
    case "array_to_equation": return groups("walk.both", a, b, "row");
    case "commute": return cards("walk.turn", `${a} × ${b}`, `↻   ${b} × ${a}`, `${a} × ${b}   ?   ${b} × ${a}`);
    case "missing_dimension": case "missing_hop": case "groups_unknown": return hops(a / b, b, "jumps");
    case "size_unknown": return { kind: "fill", task: "walk.oneEach", total: a, frames: dealFrames(b, a / b), look: "plate", move: "walk.deal" };
    case "skip_count": case "hops_to_product": return hops(a, b, "landing");
    case "count_multiples": {
      // A long way along the line starts from a landing already on it.
      const last = Math.ceil(a / b);
      const skipped = Math.max(0, last - 5);
      return { kind: "line", task: "walk.landOn", from: skipped * b, jumps: equalGroups(last - skipped, b), find: "jumps" };
    }
    case "split_array": return cards("walk.cards", `${a} = 5 + ${a - 5}`, `5 × ${b} = ?`, `${a - 5} × ${b} = ?`, "? + ? = ?");
    case "doubles": return groups("walk.total", 2, a === 2 ? b : a);
    case "tens": return hops(a === 10 ? b : a, 10, "landing");
    case "fives": case "double_double": case "triple_double": case "add_a_group": case "subtract_a_group":
    case "break_apart": case "near_square": case "known_fact": {
      const { helpers, adjust } = routeTo(asked);
      const known = helpers.map((helper) => `${helper.a} × ${helper.b} = ${helper.product}`);
      const last = helpers[helpers.length - 1].product;
      const step = adjust.kind === "double" ? `${last} + ${last} = ?` : adjust.kind === "halve" ? `${last} = ? + ?`
        : adjust.kind === "add_group" ? `${last} + ${adjust.of} = ?` : adjust.kind === "subtract_group" ? `${last} − ${adjust.of} = ?`
          : `${helpers.map((helper) => helper.product).join(" + ")} = ?`;
      return cards("walk.cards", ...known, step);
    }
    case "find_cell": return cards("walk.meet", `${a}  →`, `↓  ${b}`, `${a} × ${b} = ?`);
    case "pattern_hunt": return cards("walk.hunt", `${a} × 1 = ${a}`, `${a} × 2 = ${a * 2}`, `${a} × 3 = ${a * 3}`, `${a} × 4 = ?`);
    case "commutative_pairs": return cards("walk.twin", `${a} × ${b}`, `↻   ${b} × ?`);
    case "associative": return cards("walk.cards", `${a} × ${b} = ${a * b}`, `${a * b} × ${c} = ?`);
    case "halve_double": return cards("walk.cards", `${a} = ${a / 2} + ${a / 2}`, `${b} + ${b} = ${b * 2}`, `${a / 2} × ${b * 2} = ?`);
    case "factor_pairs": return cards("walk.pairs", `1 × ${a} = ${a}`, ...[2, 3, 4, 5].filter((n) => n * n <= a).map((n) => `${n} × ? = ${a}`));
    case "prime_composite": return cards("walk.prime", ...[2, 3, 5, 7].filter((n) => n === 2 || n * n <= a).map((n) => `${n} × ? = ${a}`));
    case "times_ten_hundred": {
      const split = placeValueSplit(a);
      return split.length > 1
        ? cards("walk.cards", parts(a), ...split.map((part) => `${part} × ${b} = ?`), `${split.map(() => "?").join(" + ")} = ?`)
        : cards("walk.cards", `1 × ${b} = ${b}`, `${a} × ${b} = ?`);
    }
    case "multiples_of_ten": return cards("walk.cards", `${b} = ${b / 10} × 10`, `${a} × ${b / 10} = ?`, "? × 10 = ?");
    case "tens_times_tens": return cards("walk.cards", `${a} = ${a / 10} × 10`, `${b} = ${b / 10} × 10`, `${a / 10} × ${b / 10} = ?`, "? × 100 = ?");
    case "area_2x1": case "partial_products": return cards("walk.cards", parts(a), ...placeValueSplit(a).map((part) => `${part} × ${b} = ?`), "? + ? = ?");
    case "area_2x2": return cards("walk.cards", parts(a), parts(b),
      ...placeValueSplit(b).flatMap((right) => placeValueSplit(a).map((left) => `${left} × ${right} = ?`)), "? + ? + ? + ? = ?");
    case "no_regroup": case "regroup": return cards("walk.column", ...digits(a).map((digit, i) =>
      `${digit} × ${b}${i > 0 && mode === "regroup" ? " + ?" : ""} = ?`));
    case "two_digit": return cards("walk.cards", parts(b), `${a} × ${b % 10} = ?`, `${a} × ${b - (b % 10)} = ?`, "? + ? = ?");
    case "round_estimate": case "reasonable": return cards("walk.cards", nearest(a), ...(b >= 10 ? [nearest(b)] : []),
      b >= 10 ? "? × ? = ?" : `? × ${b} = ?`, ...(mode === "reasonable" ? [`${asked.claim}  ≈  ?`] : []));
    case "multi_step": return cards("walk.cards", `${a} × ${b} = ?`, `? ${asked.subtracts ? "−" : "+"} ${c} = ?`);
    case "compare_paths": return cards("walk.choose", `${a} × ${b}`, `${a} ÷ 2 = ?`, `${b} ÷ 2 = ?`, `${Math.max(a, b)} − ${Math.min(a, b)} = ?`);
    default: throw new Error(`multiplication: no walk for ${mode}`);
  }
}
