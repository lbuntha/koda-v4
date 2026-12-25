import { digitsOf, type Digits, type Place } from "./data/subtractionNumbers";

/**
 * "Let's do it together", as data: what the child taps, on their own numbers.
 *
 * Every walk carries out the lesson's real method and stops one step short, so
 * the last thing (what is left, where the jump lands, what the parts make) is
 * always the child's to work out.
 */
export type BlockMove = { move: "take" | "break"; place: Place; count: number };

export type Walk =
  /** Cross out `take` of `total`; what is left is the child's to count. */
  | { kind: "objects"; total: number; take: number; look: "tray" | "frame" | "fingers" | "rows"; size?: 5 | 10 }
  /** Pair the two groups; the ones without a partner are left over. */
  | { kind: "pairs"; larger: number; smaller: number }
  /** Jumps on a line. `find` says what the child still has to work out. */
  | { kind: "line"; from: number; jumps: number[]; find: "landing" | "jumps" }
  | { kind: "blocks"; start: Digits; moves: BlockMove[] }
  /** One relationship at a time, each ending in the child's own sum. */
  | { kind: "cards"; cards: string[]; choose?: boolean };

export interface WalkExtra {
  helper?: { subtrahend: number; difference: number };
  unit?: 10 | 100;
  claim?: number;
}

const ones = (count: number, step: 1 | -1) => Array.from({ length: count }, () => step);

/** Back to a ten on the way when the ones do not reach: 34 − 17 is −10, −4, −3. */
export function jumpsBack(from: number, amount: number): number[] {
  const tens = amount - (amount % 10);
  const rest = amount % 10;
  const toTen = (from - tens) % 10;
  const jumps = [-tens, ...(toTen > 0 && toTen < rest ? [-toTen, toTen - rest] : [-rest])].filter(Boolean);
  // One short jump would be the whole question again, so it is counted back.
  return jumps.length === 1 && amount < 10 ? ones(amount, -1) : jumps;
}

/** Up to a ten, then by tens, then the rest. A short gap is counted in ones. */
export function jumpsUp(from: number, to: number): number[] {
  const gap = to - from;
  if (gap <= 10) return ones(gap, 1);
  const toTen = (10 - (from % 10)) % 10;
  const left = gap - toTen;
  return [toTen, ...Array<number>(Math.floor(left / 10)).fill(10), left % 10].filter(Boolean);
}

/** Pay each place in turn, breaking one bigger block when a place cannot pay. */
export function blockMoves(a: number, b: number): BlockMove[] {
  const held = digitsOf(a);
  const need = digitsOf(b);
  const moves: BlockMove[] = [];
  for (const [place, bigger] of [["ones", "tens"], ["tens", "hundreds"], ["hundreds", undefined]] as const) {
    if (held[place] < need[place] && bigger) {
      moves.push({ move: "break", place: bigger, count: 1 });
      held[bigger] -= 1;
      held[place] += 10;
    }
    if (need[place]) moves.push({ move: "take", place, count: need[place] });
    held[place] -= need[place];
  }
  return moves;
}

/** The written method: each trade keeps the number's worth, then each column. */
export function columnCards(a: number, b: number): string[] {
  const units = [1, 10, 100].filter((unit) => unit <= a);
  const top = units.map((unit) => Math.floor(a / unit) % 10);
  const bottom = units.map((unit) => Math.floor(b / unit) % 10);
  const worth = () => `${a} = ${top.map((digit, i) => digit * units[i]).reverse().join(" + ")}`;
  const trades: string[] = [];
  const sums = top.map((_, i) => {
    let donor = i;
    if (top[i] < bottom[i]) {
      do donor += 1; while (top[donor] === 0);
      for (; donor > i; donor -= 1) {
        top[donor] -= 1;
        top[donor - 1] += 10;
        trades.push(worth());
      }
    }
    return `${top[i]} − ${bottom[i]} = ?`;
  });
  return [...trades, ...sums];
}

const parts = (n: number) => `${n} = ${[n - (n % 10), n % 10].join(" + ")}`;
const between = (n: number, unit: number) => {
  const low = Math.floor(n / unit) * unit;
  return `${low}  ←  ${n}  →  ${low + unit}`;
};

/** `undefined` for the methods a child cannot get wrong: every tap is the work itself. */
export function walkFor(mode: string, values: number[], extra: WalkExtra = {}): Walk | undefined {
  const [a, b, c = 0] = values;
  const tens = b - (b % 10);
  switch (mode) {
    case "remainder": case "count_back": case "path_back":
      return undefined;
    case "remove": case "separate": case "equation_match": case "part_unknown":
      return { kind: "objects", total: a, take: b, look: "tray" };
    case "fingers": return { kind: "objects", total: a, take: b, look: "fingers" };
    case "five": case "ten": case "from_five": case "from_ten":
      return { kind: "objects", total: a, take: b, look: "frame", size: mode.endsWith("five") ? 5 : 10 };
    case "doubles": return { kind: "objects", total: a, take: b, look: "rows" };
    case "subtract_all": case "subtract_one":
      if (a <= 10) return { kind: "objects", total: a, take: b, look: "tray" };
      return mode === "subtract_one"
        ? { kind: "line", from: a, jumps: [-1], find: "landing" }
        : { kind: "cards", cards: [String(a), `− ${a}`, `${a} − ${a} = ?`] };
    case "subtract_zero": return { kind: "cards", cards: [String(a), "− 0", `${a} − 0 = ?`] };
    case "match_groups": return { kind: "pairs", larger: a, smaller: b };
    case "count_up": case "subtrahend_unknown": case "missing_addend": case "remove_change": case "compare_difference":
      return { kind: "line", from: b, jumps: jumpsUp(b, a), find: "jumps" };
    case "minuend_unknown": case "remove_start": case "compare_bigger":
      return { kind: "line", from: Math.max(a, b), jumps: jumpsUp(Math.max(a, b), a + b), find: "landing" };
    case "open_back": case "jump_tens_ones": case "remove_result": case "compare_smaller":
      return { kind: "line", from: a, jumps: jumpsBack(a, b), find: "landing" };
    case "multi_step":
      return { kind: "line", from: a + b, jumps: jumpsBack(a + b, c), find: "landing" };
    case "bridge_ten": case "bridge_hundred": {
      const first = a - (mode === "bridge_ten" ? 10 : 100);
      return { kind: "line", from: a, jumps: [-first, first - b].filter(Boolean), find: "landing" };
    }
    case "compensate_subtrahend":
      return { kind: "line", from: a, jumps: [-(tens + 10), tens + 10 - b], find: "landing" };
    case "constant_difference": {
      const add = 10 - (b % 10);
      return { kind: "cards", cards: [`${a} + ${add} = ${a + add}`, `${b} + ${add} = ${b + add}`, `${a + add} − ${b + add} = ?`] };
    }
    case "build_subtract": case "multiples_ten": case "multiples_hundred": case "trade_ten": case "trade_hundred": case "chart_subtract":
      // Only rods in the tens lesson, so 100 is ten of them, as on its desk.
      return mode === "multiples_ten"
        ? { kind: "blocks", start: { hundreds: 0, tens: a / 10, ones: 0 }, moves: [{ move: "take", place: "tens", count: b / 10 }] }
        : { kind: "blocks", start: digitsOf(a), moves: blockMoves(a, b) };
    case "chart_three": case "standard": case "cascade": case "across_zero":
      return { kind: "cards", cards: columnCards(a, b) };
    case "expanded":
      return { kind: "cards", cards: [parts(a), parts(b), `${a - (a % 10)} − ${tens} = ?`, `${a % 10} − ${b % 10} = ?`, "? + ? = ?"] };
    case "left_right":
      return { kind: "cards", cards: [parts(b), `${a} − ${tens} = ?`, `? − ${b % 10} = ?`] };
    case "check_addition":
      return { kind: "cards", cards: [`${a} − ${b} = ?`, `? + ${b} = ${a}`] };
    case "family":
      return { kind: "cards", cards: [`[ ${b} ] [ ${a - b} ]`, `${b} + ${a - b} = ?`, `${a} − ${b} = ?`] };
    case "known_fact": {
      const near = extra.helper ?? { subtrahend: b - 1, difference: a - b + 1 };
      const more = b > near.subtrahend;
      return { kind: "cards", cards: [
        `${a} − ${near.subtrahend} = ${near.difference}`,
        `${near.subtrahend} ${more ? "+" : "−"} 1 = ${b}`,
        `${near.difference} ${more ? "−" : "+"} 1 = ?`,
      ] };
    }
    case "round_estimate": case "reasonable": {
      const unit = extra.unit ?? 100;
      return { kind: "cards", cards: [between(a, unit), between(b, unit), "? − ? = ?",
        ...(mode === "reasonable" && extra.claim !== undefined ? [`${extra.claim}  ≈  ?`] : [])] };
    }
    case "compare_paths":
      return { kind: "cards", choose: true, cards: [`${b}  ⟶  ${a}`, b % 10 ? `${b} + ${10 - (b % 10)} = ${tens + 10}` : `${b} = ${b / 10} × 10`, parts(b)] };
    default: return undefined;
  }
}

/** How many taps a walk takes. */
export const walkLength = (walk: Walk): number =>
  walk.kind === "objects" ? walk.take : walk.kind === "pairs" ? walk.smaller
    : walk.kind === "line" ? walk.jumps.length : walk.kind === "blocks" ? walk.moves.length : walk.cards.length;
