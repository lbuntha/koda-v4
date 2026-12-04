import { DIVIDE, MINUS, TIMES, dec, frac, num, vulgar, type Face, type FaceKind } from "./faces";
import { tx } from "./i18n";
import { gcd, pick, randInt, shuffle, type Rand } from "./rng";

/**
 * Topics: how a lesson's spec becomes groups of tiles.
 *
 * A topic makes one *group* at a time — a value and the ways it can be shown.
 * The board takes as many groups as it needs and as many faces from each as a
 * group holds. Every value here is computed, never typed, and the tests check
 * each face against an independent evaluation.
 */

export type Region = "US" | "GB" | "KH" | "INTL";

export interface Group {
  /** Tiles clear together when their keys match (and, for pairs, their sides differ). */
  key: string;
  /** The value, as the child would say it — shown when the group clears. */
  value: string;
  faces: Face[];
  /** Pairs: which side each face is on. Two tiles match when they are on different sides. */
  sides?: ("a" | "b")[];
  /** A pair whose two sides look the same (5 and 5 make 10). */
  symmetric?: boolean;
  /** Property boards: the rule this group follows ("even"). */
  property?: string;
  /** This group was made to look like another; names that group's key. */
  decoyOf?: string;
}

export interface TopicParams {
  min?: number;
  max?: number;
  /** Times tables, divisors, factors. */
  tables?: number[];
  /** Denominators. */
  dens?: number[];
  /** Units for measures: "length" | "mass" | "time" | "capacity". */
  units?: string[];
  /** Property boards: which properties appear. */
  props?: string[];
  /** Pairs: the number the two sides make. */
  target?: number;
  /** Rounding: to the nearest 10 or 100. */
  to?: number;
  /** Only this operation (add/sub mixes). */
  ops?: ("+" | "-")[];
  /** Regroup (carry or borrow) in two-digit sums: "never" | "always" | "any". */
  regroup?: "never" | "always" | "any";
}

export interface TopicCtx {
  rand: Rand;
  region: Region;
  p: TopicParams;
  /** Art ids for picture and object faces on this board. */
  art: string[];
  /** Face texts already on the board, so a topic can avoid them. */
  used?: ReadonlySet<string>;
}

export interface Topic {
  /** What clears a group: three the same, a pair, or three sharing a rule. */
  kind: "picture" | "equal" | "pair" | "property";
  make(ctx: TopicCtx): Group | null;
  /** A group built to look like `of` but worth something else. */
  decoy?(ctx: TopicCtx, of: Group): Group | null;
}

/* ---------- small builders ---------- */

const expr = (text: string): Face => ({ kind: "expr", text });
const numeral = (n: number | string): Face => ({ kind: "numeral", text: typeof n === "number" ? num(n) : n });
const word = (n: number): Face => ({ kind: "word", n, text: tx(`word.${n}`) });
const dots = (n: number): Face => ({ kind: "dots", n, text: tx("face.dots", { n }) });
const tenframe = (n: number): Face => ({ kind: "tenframe", n, text: tx("face.tenframe", { n }) });
const objects = (n: number, art: string): Face => ({ kind: "objects", n, art, text: tx("face.objects", { n }) });
const blocks = (n: number): Face => {
  const hundreds = Math.floor(n / 100);
  const tens = Math.floor((n % 100) / 10);
  const ones = n % 10;
  return { kind: "blocks", hundreds, tens, ones, text: tx("face.blocks", { hundreds, tens, ones }) };
};
const array = (rows: number, cols: number): Face => ({ kind: "array", rows, cols, text: tx("face.array", { rows, cols }) });
const pie = (n: number, d: number): Face => ({ kind: "pie", num: n, den: d, text: tx("face.pie", { n, d }) });
const bar = (n: number, d: number): Face => ({ kind: "bar", num: n, den: d, text: tx("face.bar", { n, d }) });
const grid = (n: number): Face => ({ kind: "grid", n, text: tx("face.grid", { n }) });
const area = (w: number, h: number): Face => ({ kind: "area", w, h, text: tx("face.area", { w, h }) });
const cubes = (l: number, w: number, h: number): Face => ({ kind: "cubes", l, w, h, text: tx("face.cubes", { l, w, h }) });
const ratioBars = (a: number, b: number): Face => ({ kind: "ratio", a, b, text: tx("face.ratio", { a, b }) });
const line = (at: number, min: number, max: number, step: number, label?: string): Face => ({
  kind: "numberline", at, min, max, step, label, text: tx("face.numberline", { at: label ?? dec(at) }),
});
const plus = (a: number | string, b: number | string): string => `${fmt(a)} + ${fmt(b)}`;
const minus = (a: number | string, b: number | string): string => `${fmt(a)} ${MINUS} ${fmt(b)}`;
const times = (a: number | string, b: number | string): string => `${fmt(a)} ${TIMES} ${fmt(b)}`;
const divide = (a: number | string, b: number | string): string => `${fmt(a)} ${DIVIDE} ${fmt(b)}`;
const fmt = (x: number | string): string => (typeof x === "number" ? (x < 0 ? `(${num(x)})` : num(x)) : x);

/** Keep faces whose text is new, and (when the lesson lists them) whose kind is allowed. */
function group(key: string, value: string, faces: Face[], extra: Partial<Group> = {}): Group {
  const seen = new Set<string>();
  const out = faces.filter((f) => (seen.has(f.text) ? false : (seen.add(f.text), true)));
  return { key, value, faces: out, ...extra };
}

const range = (p: TopicParams, lo: number, hi: number): [number, number] => [p.min ?? lo, p.max ?? hi];

/** Two different ways to split n into a + b with both parts ≥ 1. */
function splits(rand: Rand, n: number, count: number, minPart = 1): [number, number][] {
  const all: [number, number][] = [];
  for (let a = minPart; a <= n - minPart; a += 1) all.push([a, n - a]);
  return shuffle(rand, all).slice(0, count);
}

/** n as b − c, with c from 1 to `span`. */
function differences(rand: Rand, n: number, count: number, span: number, top = Infinity): [number, number][] {
  const all: [number, number][] = [];
  for (let c = 1; c <= span; c += 1) if (n + c <= top) all.push([n + c, c]);
  return shuffle(rand, all).slice(0, count);
}

/** A three-face group for a value made to look like something else. */
function lookAlike(key: string, v: number, look: string, rand: Rand, of: string): Group {
  const [a, b] = v > 2 ? splits(rand, v, 1)[0] : [v + 1, 1];
  const other = v > 2 ? plus(a, b) : minus(a, b);
  return group(key, num(v), [expr(look), numeral(v), expr(other)], { decoyOf: of });
}

/* ---------- region ---------- */

export function currency(region: Region): { symbol: string; notes: number[]; after: boolean } {
  if (region === "KH") return { symbol: "៛", notes: [100, 500, 1000, 2000, 5000, 10000], after: true };
  if (region === "GB") return { symbol: "£", notes: [1, 2, 5, 10, 20], after: false };
  return { symbol: "$", notes: [1, 2, 5, 10, 20], after: false };
}
export const money = (n: number, region: Region): string => {
  const c = currency(region);
  return c.after ? `${num(n)}${c.symbol}` : `${c.symbol}${num(n)}`;
};

/* ---------- the topics ---------- */

const countTopic = (forms: FaceKind[]): Topic => ({
  kind: "equal",
  make({ rand, p, art }) {
    const [lo, hi] = range(p, 1, 10);
    const n = randInt(rand, lo, hi);
    const faces: Face[] = [];
    for (const kind of forms) {
      if (kind === "numeral") faces.push(numeral(n));
      if (kind === "dots" && n <= 10) faces.push(dots(n));
      if (kind === "tenframe" && n <= 20) faces.push(tenframe(n));
      if (kind === "objects" && n <= 10) faces.push(objects(n, pick(rand, art)));
      if (kind === "word" && n <= 20) faces.push(word(n));
    }
    return group(`n${n}`, num(n), faces);
  },
});

const addTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const [lo, hi] = range(p, 2, 10);
    const n = randInt(rand, Math.max(2, lo), hi);
    const ways = splits(rand, n, 2).map(([a, b]) => expr(plus(a, b)));
    const pictured = n <= 10 ? dots(n) : n <= 20 ? tenframe(n) : null;
    return group(`n${n}`, num(n), shuffle(rand, [...ways, numeral(n), ...(pictured ? [pictured] : [])]));
  },
  decoy({ rand }, of) {
    // 3 + 4 sits beside 3 × 4.
    const e = of.faces.find((f) => f.kind === "expr" && f.text.includes("+"));
    if (!e) return null;
    const [a, b] = e.text.split(" + ").map(Number);
    if (a < 2 || b < 2) return null;
    return lookAlike(`n${a * b}`, a * b, times(a, b), rand, of.key);
  },
};

const subTopic: Topic = {
  kind: "equal",
  make({ rand, p, art }) {
    const [lo, hi] = range(p, 0, 10);
    const top = p.max ?? 10;
    const n = randInt(rand, lo, Math.max(lo, hi - 2));
    const ways = differences(rand, n, 2, Math.min(9, top - n), top).map(([a, b]) => expr(minus(a, b)));
    if (ways.length < 2) return null;
    const pictured = n === 0 ? null : n <= 10 ? (rand() < 0.5 ? objects(n, pick(rand, art)) : dots(n)) : tenframe(n);
    return group(`n${n}`, num(n), shuffle(rand, [...ways, numeral(n), ...(pictured ? [pictured] : [])]));
  },
};

/** Add or take away within a range, both kinds in one group. */
const addSubTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const [lo, hi] = range(p, 2, 20);
    const ops = p.ops ?? ["+", "-"];
    const n = randInt(rand, Math.max(2, lo), hi);
    const faces: Face[] = [];
    if (ops.includes("+")) faces.push(...splits(rand, n, 1, Math.max(1, Math.floor(n / 10))).map(([a, b]) => expr(plus(a, b))));
    if (ops.includes("-")) faces.push(...differences(rand, n, 1, Math.max(3, Math.min(hi, 99)), Math.max(hi, n + 3)).map(([a, b]) => expr(minus(a, b))));
    faces.push(numeral(n));
    if (n <= 20) faces.push(tenframe(n));
    else if (n < 1000 && hi <= 100) faces.push(blocks(n));
    return group(`n${n}`, num(n), shuffle(rand, faces));
  },
  decoy: addTopic.decoy,
};

const familyTopic = (kind: "add" | "times"): Topic => ({
  kind: "equal",
  make({ rand, p }) {
    let a: number;
    let b: number;
    if (kind === "add") {
      const hi = p.max ?? 10;
      a = randInt(rand, 1, hi - 2);
      b = randInt(rand, 1, hi - a);
    } else {
      const tables = p.tables ?? [2, 3, 4, 5, 10];
      a = pick(rand, tables);
      b = randInt(rand, 2, 10);
    }
    if (a === b) return null;
    const c = kind === "add" ? a + b : a * b;
    const faces = kind === "add"
      ? [expr(plus(a, b)), expr(plus(b, a)), expr(minus(c, a)), expr(minus(c, b))]
      : [expr(times(a, b)), expr(times(b, a)), expr(divide(c, a)), expr(divide(c, b))];
    const [lo, hi2] = [Math.min(a, b), Math.max(a, b)];
    return group(`fam${kind}${lo}-${hi2}-${c}`, tx("value.family", { a: lo, b: hi2, c }), shuffle(rand, faces));
  },
});

const teensTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const n = randInt(rand, 11, 19);
    return group(`n${n}`, num(n), shuffle(rand, [expr(plus(10, n - 10)), numeral(n), tenframe(n), expr(plus(n - 10, 10))]));
  },
};

const tensOnesTopic = (hundreds: boolean): Topic => ({
  kind: "equal",
  make({ rand, p }) {
    const [lo, hi] = range(p, hundreds ? 101 : 11, hundreds ? 999 : 99);
    const n = randInt(rand, lo, hi);
    const h = Math.floor(n / 100);
    const t = Math.floor((n % 100) / 10);
    const o = n % 10;
    if (t === 0 || o === 0) return null;
    const parts = [h ? h * 100 : 0, t * 10, o].filter(Boolean);
    const words = hundreds ? tx("face.hto", { h, t, o }) : tx("face.tensOnes", { t, o });
    return group(`n${n}`, num(n), shuffle(rand, [expr(parts.join(" + ")), numeral(n), blocks(n), expr(words)]));
  },
});

const tenMoreTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const [lo, hi] = range(p, 20, 90);
    const n = randInt(rand, lo, hi);
    return group(`n${n}`, num(n), shuffle(rand, [expr(plus(n - 10, 10)), expr(minus(n + 10, 10)), numeral(n), blocks(n)]));
  },
};

/** Two-digit sums and differences, with or without regrouping. */
const twoDigitTopic = (op: "+" | "-"): Topic => ({
  kind: "equal",
  make({ rand, p }) {
    const [lo, hi] = range(p, 20, 99);
    const n = randInt(rand, lo, hi);
    const faces: Face[] = [];
    for (let tries = 0; tries < 40 && faces.length < 2; tries += 1) {
      if (op === "+") {
        const a = randInt(rand, 10, n - 10);
        const b = n - a;
        const carry = (a % 10) + (b % 10) >= 10;
        if (p.regroup === "never" && carry) continue;
        if (p.regroup === "always" && !carry) continue;
        faces.push(expr(plus(a, b)));
      } else {
        const b = randInt(rand, 10, 60);
        const a = n + b;
        if (a > 99 && (p.max ?? 99) <= 99) continue;
        const borrow = a % 10 < b % 10;
        if (p.regroup === "never" && borrow) continue;
        if (p.regroup === "always" && !borrow) continue;
        faces.push(expr(minus(a, b)));
      }
    }
    if (faces.length < 2) return null;
    return group(`n${n}`, num(n), shuffle(rand, [...faces, numeral(n), blocks(n)]));
  },
});

const bigAddSubTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const [lo, hi] = range(p, 100, 999);
    const n = randInt(rand, lo, hi);
    const a = randInt(rand, 50, n - 50);
    const b = randInt(rand, 20, Math.min(500, 999 - n));
    if (a <= 0 || b <= 0) return null;
    return group(`n${n}`, num(n), shuffle(rand, [expr(plus(a, n - a)), expr(minus(n + b, b)), numeral(n), blocks(n)]));
  },
  decoy({ rand }, of) {
    // 352 + 214 beside 352 − 214.
    const e = of.faces.find((f) => f.kind === "expr" && f.text.includes(" + "));
    if (!e) return null;
    const [a, b] = e.text.split(" + ").map((s) => Number(s.replace(/,/g, "")));
    if (a <= b) return null;
    return lookAlike(`n${a - b}`, a - b, minus(a, b), rand, of.key);
  },
};

const bondTopic: Topic = {
  kind: "pair",
  make({ rand, p }) {
    const target = p.target ?? 10;
    const a = randInt(rand, 1, target - 1);
    const b = target - a;
    const lo = Math.min(a, b);
    const faceA = rand() < 0.5 || target > 20 ? numeral(a) : tenframe(a);
    return group(`bond${target}-${lo}`, tx("value.makes", { a, b, target }), [faceA, numeral(b)], {
      sides: ["a", "b"],
      symmetric: a === b,
    });
  },
};

const productPairTopic: Topic = {
  kind: "pair",
  make({ rand, p }) {
    const tables = p.tables ?? [2, 3, 4, 5, 6, 7, 8, 9];
    const a = pick(rand, tables);
    const b = randInt(rand, 2, 9);
    const c = a * b;
    return group(`n${c}`, num(c), [expr(times(a, b)), numeral(c)], { sides: ["a", "b"] });
  },
};

const oddEven = (n: number): string => (n % 2 === 0 ? "even" : "odd");
const isPrime = (n: number): boolean => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d += 1) if (n % d === 0) return false;
  return true;
};

/** A property board: every number has exactly one of the listed properties. */
const propertyTopic = (classify: (n: number, p: TopicParams) => string | null, numbers: (rand: Rand, p: TopicParams) => number): Topic => ({
  kind: "property",
  make({ rand, p, used }) {
    const props = p.props ?? [];
    const want = pick(rand, props);
    const picked = new Set<number>();
    for (let tries = 0; tries < 400 && picked.size < 3; tries += 1) {
      const n = numbers(rand, p);
      if (classify(n, p) === want && !used?.has(num(n))) picked.add(n);
    }
    if (picked.size < 3) return null;
    return group(`p-${want}`, tx(`prop.${propLabel(want)}`, { n: propArg(want) }), [...picked].map((n) => numeral(n)), { property: want });
  },
});
const propLabel = (prop: string): string => prop.replace(/\d+$/, "").replace(/-$/, "");
const propArg = (prop: string): string => prop.match(/\d+$/)?.[0] ?? "";

const multipleOf = (n: number, p: TopicParams): string | null => {
  const hits = (p.props ?? []).filter((prop) => n % Number(propArg(prop)) === 0);
  return hits.length === 1 ? hits[0] : null;
};
const roundsTo = (n: number, p: TopicParams): string => `round-${Math.round(n / (p.to ?? 10)) * (p.to ?? 10)}`;

const roundingTopic: Topic = {
  kind: "property",
  make({ rand, p }) {
    const to = p.to ?? 10;
    const [lo, hi] = range(p, 100, 999);
    const target = Math.round(randInt(rand, lo, hi) / to) * to;
    const picked = new Set<number>();
    for (let tries = 0; tries < 100 && picked.size < 3; tries += 1) {
      const n = target + randInt(rand, -Math.floor(to / 2), Math.ceil(to / 2) - 1);
      if (n !== target && n > 0 && roundsTo(n, p) === `round-${target}`) picked.add(n);
    }
    if (picked.size < 3) return null;
    return group(`round-${target}`, tx("prop.round", { n: num(target) }), [...picked].map((n) => numeral(n)), { property: `round-${target}` });
  },
};

const moneyTopic: Topic = {
  kind: "equal",
  make({ rand, region }) {
    const c = currency(region);
    const notes = c.notes;
    // Two different handfuls that make the same amount, and the amount written.
    const first = shuffle(rand, notes).slice(0, randInt(rand, 2, 3)).sort((a, b) => b - a);
    const total = first.reduce((s, n) => s + n, 0);
    const second = makeChange(total, notes, first, rand);
    if (!second) return null;
    const face = (ns: number[]): Face => ({ kind: "money", notes: ns, symbol: c.symbol, text: ns.map((n) => money(n, region)).join(" + ") });
    return group(`m${total}`, money(total, region), shuffle(rand, [face(first), face(second), numeral(money(total, region))]));
  },
};

/** Another handful of notes worth `total`, different from `not`. */
function makeChange(total: number, notes: number[], not: number[], rand: Rand): number[] | null {
  for (let tries = 0; tries < 30; tries += 1) {
    const out: number[] = [];
    let left = total;
    while (left > 0 && out.length < 5) {
      const fit = notes.filter((n) => n <= left);
      if (!fit.length) break;
      const n = rand() < 0.6 ? fit[fit.length - 1 - Math.min(fit.length - 1, randInt(rand, 0, 1))] : pick(rand, fit);
      out.push(n);
      left -= n;
    }
    out.sort((a, b) => b - a);
    if (left === 0 && out.join() !== not.join()) return out;
  }
  return null;
}

const clockTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const minutes = (p.tables ?? [0, 30]).filter((m) => m % 15 === 0);
    const h = randInt(rand, 1, 12);
    const m = pick(rand, minutes);
    const digital = `${h}:${String(m).padStart(2, "0")}`;
    const said = m === 0 ? tx("clock.oclock", { h }) : m === 30 ? tx("clock.half", { h }) : m === 15 ? tx("clock.quarterPast", { h }) : tx("clock.quarterTo", { h: (h % 12) + 1 });
    const clock: Face = { kind: "clock", h, m, text: tx("face.clock", { time: digital }) };
    return group(`t${h}-${m}`, digital, shuffle(rand, [clock, numeral(digital), expr(said)]));
  },
};

const equalGroupsTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const a = randInt(rand, 2, 5);
    const b = pick(rand, p.tables ?? [2, 3, 4, 5]);
    const c = a * b;
    const repeated = Array.from({ length: a }, () => b).join(" + ");
    const other = Array.from({ length: b }, () => a).join(" + ");
    return group(`n${c}`, num(c), shuffle(rand, [expr(repeated), array(a, b), numeral(c), ...(b <= 5 ? [expr(other)] : [])]));
  },
};

const timesTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const a = pick(rand, p.tables ?? [2, 5, 10]);
    const b = randInt(rand, 2, 10);
    const c = a * b;
    const faces: Face[] = [expr(times(a, b)), expr(times(b, a)), numeral(c)];
    if (c <= 40) faces.push(array(Math.min(a, b), Math.max(a, b)));
    return group(`n${c}`, num(c), shuffle(rand, faces));
  },
  decoy({ rand }, of) {
    // 6 × 4 beside 6 + 4.
    const e = of.faces.find((f) => f.kind === "expr" && f.text.includes(TIMES));
    if (!e) return null;
    const [a, b] = e.text.split(` ${TIMES} `).map(Number);
    return lookAlike(`n${a + b}`, a + b, plus(a, b), rand, of.key);
  },
};

const divideTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const tables = p.tables ?? [2, 3, 4, 5, 10];
    const q = randInt(rand, 2, 10);
    const ways = shuffle(rand, tables).slice(0, 3).map((d) => expr(divide(q * d, d)));
    return group(`n${q}`, num(q), shuffle(rand, [...ways, numeral(q)]));
  },
};

/* ---------- fractions ---------- */

const reduce = (n: number, d: number): [number, number] => {
  const g = gcd(n, d);
  return [n / g, d / g];
};

const unitFractionTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const d = pick(rand, p.dens ?? [2, 3, 4]);
    const faces = [numeral(vulgar(1, d)), pie(1, d), bar(1, d), expr(tx(`frac.unit${d}`))];
    return group(`f1-${d}`, vulgar(1, d), shuffle(rand, faces));
  },
};

const equivTopic = (withLine: boolean): Topic => ({
  kind: "equal",
  make({ rand, p }) {
    const dens = p.dens ?? [2, 3, 4];
    const d = pick(rand, dens);
    const n = randInt(rand, 1, d - 1);
    if (gcd(n, d) !== 1) return null;
    const bigger = shuffle(rand, [2, 3, 4]).slice(0, 2).filter((k) => d * k <= 12 * (p.max ?? 1));
    const faces: Face[] = [numeral(vulgar(n, d)), ...bigger.map((k) => numeral(frac(n * k, d * k))), d <= 12 ? (rand() < 0.5 ? pie(n, d) : bar(n, d)) : bar(n, d)];
    if (withLine) faces.push(line(n / d, 0, 1, 1 / d, vulgar(n, d)));
    return group(`f${n}-${d}`, vulgar(n, d), shuffle(rand, faces));
  },
});

const mixedTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const d = pick(rand, p.dens ?? [2, 3, 4]);
    const w = randInt(rand, 1, 2);
    const n = randInt(rand, 1, d - 1);
    if (gcd(n, d) !== 1) return null;
    const improper = w * d + n;
    return group(`f${improper}-${d}`, `${w} ${vulgar(n, d)}`, shuffle(rand, [
      numeral(frac(improper, d)),
      numeral(`${w} ${vulgar(n, d)}`),
      bar(improper, d),
      line(improper / d, 0, 3, 1 / d, `${w} ${vulgar(n, d)}`),
    ]));
  },
};

const fractionTimesTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const d = pick(rand, p.dens ?? [3, 4, 5, 6, 8]);
    const k = randInt(rand, 2, d - 1);
    const [rn, rd] = reduce(k, d);
    const faces = [expr(`${k} ${TIMES} ${vulgar(1, d)}`), numeral(frac(k, d)), bar(k, d)];
    if (rd !== d) faces.push(numeral(vulgar(rn, rd)));
    return group(`f${rn}-${rd}`, vulgar(rn, rd), shuffle(rand, faces));
  },
};

const fractionAddTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    // ½ + ¼, ⅓ + ⅙, ½ + ⅛ … one denominator a multiple of the other.
    const [d1, d2] = pick(rand, [[2, 4], [2, 8], [4, 8], [3, 6], [2, 6], [3, 12], [4, 12], [5, 10], [2, 10]] as [number, number][]);
    const a = randInt(rand, 1, d1 - 1);
    const b = randInt(rand, 1, d2 - 1);
    const total = a * (d2 / d1) + b;
    if (total >= d2) return null;
    const [rn, rd] = reduce(total, d2);
    const faces = [expr(plus(vulgar(a, d1), vulgar(b, d2))), numeral(vulgar(rn, rd)), line(rn / rd, 0, 1, 1 / d2, vulgar(rn, rd))];
    if (rd !== d2) faces.push(numeral(frac(total, d2)));
    return group(`f${rn}-${rd}`, vulgar(rn, rd), shuffle(rand, faces));
  },
};

const fractionDivideTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    // How many fit: 3 ÷ ¼ = 12, ¾ ÷ ¼ = 3. Answers are whole numbers 2 to 12.
    const q = randInt(rand, 2, 12);
    const ways: string[] = [];
    for (let d = 2; d <= 12; d += 1) {
      if (q % d === 0 && q / d >= 1) ways.push(divide(q / d, vulgar(1, d)));
      for (let m = 1; m * q < d; m += 1) {
        if (gcd(m, d) === 1 && gcd(m * q, d) === 1) ways.push(divide(vulgar(m * q, d), vulgar(m, d)));
      }
    }
    if (ways.length < 2) return null;
    return group(`n${q}`, num(q), shuffle(rand, [...shuffle(rand, ways).slice(0, 2).map(expr), numeral(q)]));
  },
};

/* ---------- decimals and percent ---------- */

const tenthsTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const n = randInt(rand, 1, 9);
    return group(`d${n * 10}`, dec(n / 10), shuffle(rand, [numeral(dec(n / 10)), numeral(frac(n, 10)), grid(n * 10), expr(tx("frac.tenths", { n }))]));
  },
  decoy({ rand }, of) {
    // 0.3 beside 0.03.
    const n = Number(of.key.slice(1)) / 10;
    if (!n) return null;
    const v = n / 100;
    return group(`d${n}`, dec(v), shuffle(rand, [numeral(dec(v)), numeral(frac(n, 100)), grid(n)]), { decoyOf: of.key });
  },
};

const hundredthsTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const n = pick(rand, [5, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 15, 35, 45, 65]);
    const [rn, rd] = reduce(n, 100);
    const faces = [numeral(dec(n / 100)), numeral(frac(n, 100)), grid(n)];
    if (rd <= 20) faces.push(numeral(vulgar(rn, rd)));
    return group(`d${n}`, dec(n / 100), shuffle(rand, faces));
  },
};

const decimalOpsTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const t = randInt(rand, 5, 60); // tenths
    const a = randInt(rand, 1, t - 1);
    const b = randInt(rand, 1, 30);
    return group(`dd${t}`, dec(t / 10), shuffle(rand, [expr(plus(dec(a / 10), dec((t - a) / 10))), expr(minus(dec((t + b) / 10), dec(b / 10))), numeral(dec(t / 10))]));
  },
  decoy({ rand }, of) {
    const t = Number(of.key.slice(2));
    const v = t / 100; // 1.2 beside 0.12
    if (t % 10 === 0) return null;
    return group(`dd${v * 10}`, dec(v), shuffle(rand, [numeral(dec(v)), expr(plus(dec(v - 0.01), "0.01")), numeral(frac(t, 100))]), { decoyOf: of.key });
  },
};

const percentTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const n = pick(rand, [10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90]);
    const [rn, rd] = reduce(n, 100);
    return group(`d${n}`, `${n}%`, shuffle(rand, [numeral(`${n}%`), numeral(vulgar(rn, rd)), numeral(dec(n / 100)), grid(n)]));
  },
};

const fdpTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const [n, d] = pick(rand, [[1, 5], [2, 5], [3, 5], [4, 5], [1, 8], [3, 8], [1, 4], [3, 4], [1, 2], [7, 10], [3, 10], [9, 10], [1, 20], [3, 20], [1, 25], [6, 25]] as [number, number][]);
    const pct = (n / d) * 100;
    return group(`d${pct}`, `${dec(pct)}%`, shuffle(rand, [numeral(vulgar(n, d)), numeral(dec(n / d)), numeral(`${dec(pct)}%`), numeral(frac(n * 2, d * 2))]));
  },
};

const percentOfTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const [pc, n, d] = pick(rand, [[50, 1, 2], [25, 1, 4], [75, 3, 4], [10, 1, 10], [20, 1, 5], [40, 2, 5]] as [number, number, number][]);
    const whole = d * randInt(rand, 2, 20);
    const v = (whole * n) / d;
    return group(`n${v}`, num(v), shuffle(rand, [expr(tx("pct.of", { p: pc, n: whole })), expr(tx("frac.of", { p: vulgar(n, d), n: whole })), numeral(v)]));
  },
};

/* ---------- measures ---------- */

const UNIT: Record<string, { big: string; small: string; per: number }> = {
  length: { big: "m", small: "cm", per: 100 },
  mass: { big: "kg", small: "g", per: 1000 },
  capacity: { big: "L", small: "mL", per: 1000 },
  time: { big: "h", small: "min", per: 60 },
};

const unitsTopic = (decimals: boolean): Topic => ({
  kind: "equal",
  make({ rand, p }) {
    const u = UNIT[pick(rand, p.units ?? ["length", "mass", "time"])];
    const whole = randInt(rand, 1, 5);
    const part = decimals ? (u.per === 60 ? pick(rand, [0, 30]) : pick(rand, [0, u.per / 2, u.per / 4, u.per / 10])) : (u.per === 60 ? pick(rand, [0, 30]) : pick(rand, [0, u.per / 2]));
    const small = whole * u.per + part;
    const faces = [
      numeral(`${num(small)} ${u.small}`),
      numeral(part ? `${whole} ${u.big} ${num(part)} ${u.small}` : `${whole} ${u.big}`),
    ];
    if (decimals && part && u.per !== 60) faces.push(numeral(`${dec(small / u.per)} ${u.big}`));
    else faces.push(expr(`${num(small - u.per)} ${u.small} + 1 ${u.big}`));
    return group(`u${u.small}${small}`, `${num(small)} ${u.small}`, shuffle(rand, faces));
  },
});

const areaTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const w = randInt(rand, 2, 6);
    const h = randInt(rand, 2, 5);
    const n = w * h;
    return group(`n${n}`, num(n), shuffle(rand, [area(w, h), expr(times(w, h)), numeral(tx("unit.squares", { n }))]));
  },
};

const volumeTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const l = randInt(rand, 2, 4);
    const w = randInt(rand, 1, 3);
    const h = randInt(rand, 1, 3);
    const n = l * w * h;
    if (n < 4) return null;
    return group(`n${n}`, num(n), shuffle(rand, [cubes(l, w, h), expr(`${l} ${TIMES} ${w} ${TIMES} ${h}`), numeral(tx("unit.cubes", { n }))]));
  },
};

/* ---------- bigger operations ---------- */

const splitMultiplyTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const t = randInt(rand, 1, 9);
    const o = randInt(rand, 1, 9);
    const b = randInt(rand, 2, 9);
    const n = (10 * t + o) * b;
    return group(`n${n}`, num(n), shuffle(rand, [expr(times(10 * t + o, b)), expr(plus(10 * t * b, o * b)), numeral(n)]));
  },
};

const remainderTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const d = randInt(rand, 3, 9);
    const q = randInt(rand, 2, 9);
    const r = randInt(rand, 1, d - 1);
    const n = d * q + r;
    return group(`r${n}-${d}`, tx("value.remainder", { q, r }), shuffle(rand, [expr(divide(n, d)), numeral(tx("value.remainder", { q, r })), expr(`${d} ${TIMES} ${q} + ${r}`)]));
  },
};

const factorsTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const [lo, hi] = range(p, 12, 60);
    const n = randInt(rand, lo, hi);
    const pairs: [number, number][] = [];
    for (let a = 2; a * a <= n; a += 1) if (n % a === 0) pairs.push([a, n / a]);
    if (pairs.length < 2) return null;
    return group(`n${n}`, num(n), shuffle(rand, [...shuffle(rand, pairs).slice(0, 3).map(([a, b]) => expr(times(a, b))), numeral(n)]));
  },
};

const orderOpsTopic = (brackets: boolean): Topic => ({
  kind: "equal",
  make({ rand }) {
    const a = randInt(rand, 2, 9);
    const b = randInt(rand, 2, 9);
    const c = randInt(rand, 2, 6);
    if (brackets) {
      const n = (a + b) * c;
      return group(`n${n}`, num(n), shuffle(rand, [expr(`(${a} + ${b}) ${TIMES} ${c}`), expr(times(c, a + b)), numeral(n)]));
    }
    const n = a + b * c;
    return group(`n${n}`, num(n), shuffle(rand, [expr(`${a} + ${b} ${TIMES} ${c}`), expr(`${b} ${TIMES} ${c} + ${a}`), numeral(n)]));
  },
  decoy({ rand }, of) {
    // 2 + 3 × 4 beside (2 + 3) × 4, and the other way round.
    const e = of.faces.find((f) => f.kind === "expr" && /^\(?\d+ \+ \d+\)? ×/.test(f.text));
    if (!e) return null;
    const [a, b, c] = e.text.match(/\d+/g)!.map(Number);
    const other = brackets ? a + b * c : (a + b) * c;
    const look = brackets ? `${a} + ${b} ${TIMES} ${c}` : `(${a} + ${b}) ${TIMES} ${c}`;
    return lookAlike(`n${other}`, other, look, rand, of.key);
  },
});

const powersTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const cube = rand() < 0.35;
    const b = cube ? randInt(rand, 2, 5) : randInt(rand, 2, 12);
    const n = cube ? b ** 3 : b ** 2;
    const sup = cube ? "³" : "²";
    const long = cube ? `${b} ${TIMES} ${b} ${TIMES} ${b}` : times(b, b);
    return group(`n${n}`, num(n), shuffle(rand, [expr(`${b}${sup}`), expr(long), numeral(n)]));
  },
  decoy({ rand }, of) {
    // 4² beside 4 × 2.
    const e = of.faces.find((f) => f.kind === "expr" && /²$/.test(f.text));
    if (!e) return null;
    const b = Number(e.text.replace("²", ""));
    return lookAlike(`n${b * 2}`, b * 2, times(b, 2), rand, of.key);
  },
};

const rootsTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const r = randInt(rand, 2, 12);
    return group(`n${r}`, num(r), shuffle(rand, [expr(`√${r * r}`), expr(divide(r * r, r)), numeral(r)]));
  },
};

const longOpsTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const a = randInt(rand, 12, 49);
    const b = randInt(rand, 11, 25);
    const n = a * b;
    const d = pick(rand, [2, 3, 4, 5]);
    return group(`n${n}`, num(n), shuffle(rand, [expr(times(a, b)), expr(divide(n * d, d)), numeral(n)]));
  },
};

/* ---------- ratio, integers, algebra ---------- */

const ratioTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const a = randInt(rand, 1, 5);
    const b = randInt(rand, 1, 5);
    if (a === b || gcd(a, b) !== 1) return null;
    const [k1, k2] = shuffle(rand, [2, 3, 4, 5]).slice(0, 2);
    return group(`r${a}-${b}`, `${a} : ${b}`, shuffle(rand, [numeral(`${a} : ${b}`), numeral(`${a * k1} : ${b * k1}`), numeral(`${a * k2} : ${b * k2}`), ratioBars(a, b)]));
  },
};

const integersTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const n = randInt(rand, -9, -1);
    const a = randInt(rand, 0, 6);
    return group(`n${n}`, num(n), shuffle(rand, [numeral(n), line(n, -10, 2, 1), expr(minus(a, a - n))]));
  },
  decoy({ rand }, of) {
    // −3 beside 3.
    const n = -Number(of.key.slice(1));
    if (n <= 0) return null;
    return group(`n${n}`, num(n), shuffle(rand, [numeral(n), line(n, -2, 10, 1), expr(plus(n - 1, 1))]), { decoyOf: of.key });
  },
};

const integerOpsTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const n = randInt(rand, -9, 9);
    const a = randInt(rand, -9, -1);
    const b = randInt(rand, 1, 9);
    return group(`n${n}`, num(n), shuffle(rand, [expr(plus(a, n - a)), expr(minus(n + b, b)), expr(minus(n - b, -b)), numeral(n)]).slice(0, 4));
  },
};

const substituteTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const x = randInt(rand, 2, 6);
    const shapes = shuffle(rand, [
      (k: number, c: number) => ({ text: `${k}x + ${c}`, v: k * x + c }),
      (k: number, c: number) => ({ text: `${k}x ${MINUS} ${c}`, v: k * x - c }),
      (k: number, c: number) => ({ text: `${c} + ${k}x`, v: k * x + c }),
    ]);
    const k = randInt(rand, 2, 5);
    const c = randInt(rand, 1, 9);
    const first = shapes[0](k, c);
    if (first.v <= 0) return null;
    // A second expression with the same value at the same x.
    const k2 = k === 2 ? 3 : k - 1;
    const c2 = first.v - k2 * x;
    if (c2 === 0 || Math.abs(c2) > 20) return null;
    const second = c2 > 0 ? `${k2}x + ${c2}` : `${k2}x ${MINUS} ${-c2}`;
    const at = tx("alg.when", { x });
    return group(`n${first.v}-${x}`, num(first.v), shuffle(rand, [expr(`${first.text}, ${at}`), expr(`${second}, ${at}`), numeral(first.v)]));
  },
};

const likeTermsTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const n = randInt(rand, 3, 12);
    const a = randInt(rand, 1, n - 1);
    const b = randInt(rand, 1, 6);
    const coef = (k: number) => (k === 1 ? "x" : `${k}x`);
    return group(`x${n}`, coef(n), shuffle(rand, [expr(`${coef(a)} + ${coef(n - a)}`), expr(`${coef(n + b)} ${MINUS} ${coef(b)}`), numeral(coef(n))]));
  },
};

const solveTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const x = randInt(rand, 2, 12);
    const a = randInt(rand, 1, 12);
    const k = randInt(rand, 2, 6);
    const forms = shuffle(rand, [`x + ${a} = ${x + a}`, `${k}x = ${k * x}`, `x ${MINUS} ${a} = ${x - a}`, `${x * k} ${DIVIDE} x = ${k}`]).filter((t) => !t.includes("= -") && !/= 0$/.test(t));
    return group(`x=${x}`, `x = ${x}`, [...forms.slice(0, 2).map(expr), numeral(`x = ${x}`)]);
  },
};

/* ---------- shapes, tallies, time, two-step equations ---------- */

/** Flat shapes by their sides: the drawing, its name, its sides, its corners. */
const SHAPE_SIDES = [3, 4, 5, 6, 8];
const shapesTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const sides = pick(rand, SHAPE_SIDES);
    const drawing: Face = { kind: "shape", sides, turn: randInt(rand, 0, 3), text: tx("face.shape", { name: tx(`shape.${sides}`) }) };
    return group(`sides${sides}`, tx("shape.sides", { n: sides }), shuffle(rand, [
      drawing,
      expr(tx(`shape.${sides}`)),
      expr(tx("shape.sides", { n: sides })),
      expr(tx("shape.corners", { n: sides })),
    ]));
  },
};

/** Tally marks: groups of five, crossed. */
const tallyTopic: Topic = {
  kind: "equal",
  make({ rand, p }) {
    const [lo, hi] = range(p, 3, 20);
    const n = randInt(rand, lo, hi);
    const tally: Face = { kind: "tally", n, text: tx("face.tally", { n }) };
    const faces: Face[] = [tally, numeral(n)];
    if (n <= 10) faces.push(tenframe(n), dots(n));
    else faces.push(expr(plus(10, n - 10)), expr(plus(5, n - 5)));
    if (n <= 20) faces.push(word(n));
    return group(`n${n}`, num(n), shuffle(rand, faces));
  },
};

const clockWords = (h: number, m: number): string => {
  if (m === 0) return tx("clock.oclock", { h });
  if (m === 30) return tx("clock.half", { h });
  if (m === 15) return tx("clock.quarterPast", { h });
  if (m === 45) return tx("clock.quarterTo", { h: (h % 12) + 1 });
  return m < 30 ? tx("clock.past", { m, h }) : tx("clock.to", { m: 60 - m, h: (h % 12) + 1 });
};
const digital = (h: number, m: number): string => `${h}:${String(m).padStart(2, "0")}`;
const clockFace = (h: number, m: number): Face => ({ kind: "clock", h, m, text: tx("face.clock", { time: digital(h, m) }) });

/** Time to five minutes: the clock, the digits, the words. */
const clockFiveTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const h = randInt(rand, 1, 12);
    const m = pick(rand, [5, 10, 20, 25, 35, 40, 50, 55, 15, 45]);
    return group(`t${h}-${m}`, digital(h, m), shuffle(rand, [clockFace(h, m), numeral(digital(h, m)), expr(clockWords(h, m))]));
  },
};

/** Elapsed time: a start time plus (or minus) minutes lands on the clock. */
const elapsedTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const h = randInt(rand, 1, 11);
    const m = pick(rand, [0, 15, 30, 45, 10, 20, 40, 50]);
    const end = h * 60 + m;
    const from = (d: number) => {
      const s = end - d;
      return digital(Math.floor(s / 60), s % 60);
    };
    const to = (d: number) => {
      const e = end + d;
      return digital(((Math.floor(e / 60) - 1) % 12) + 1, e % 60);
    };
    const [d1, d2] = shuffle(rand, [10, 15, 20, 25, 30, 40, 45]).slice(0, 2);
    const faces: Face[] = [clockFace(h, m), numeral(digital(h, m))];
    if (end - d1 >= 60) faces.push(expr(tx("time.plus", { time: from(d1), n: d1 })));
    faces.push(expr(tx("time.minus", { time: to(d2), n: d2 })));
    return group(`t${h}-${m}`, digital(h, m), shuffle(rand, faces));
  },
};

/** Two-step equations: ax + b = c, ax − b = c, a(x + b) = c, all giving x. */
const solveTwoTopic: Topic = {
  kind: "equal",
  make({ rand }) {
    const x = randInt(rand, 2, 12);
    const a = randInt(rand, 2, 5);
    const b = randInt(rand, 1, 9);
    const forms = [`${a}x + ${b} = ${a * x + b}`, `${a}(x + ${b}) = ${a * (x + b)}`];
    if (a * x - b > 0) forms.push(`${a}x ${MINUS} ${b} = ${a * x - b}`);
    return group(`x=${x}`, `x = ${x}`, [...shuffle(rand, forms).slice(0, 2).map(expr), numeral(`x = ${x}`)]);
  },
};

const pictureTopic: Topic = {
  kind: "picture",
  make({ rand, art }) {
    const a = pick(rand, art);
    // The picture's name, for a screen reader: tile-match-fruit-apple → "apple".
    const face: Face = { kind: "picture", art: a, text: a.replace(/^tile-match-[a-z]+-/, "").replace(/-/g, " ") };
    return { key: `pic-${a}`, value: "", faces: [face, { ...face }, { ...face }, { ...face }] };
  },
};

export const TOPICS: Record<string, Topic> = {
  picture: pictureTopic,
  "count-5": countTopic(["numeral", "dots", "objects"]),
  count: countTopic(["numeral", "dots", "tenframe", "objects"]),
  words: countTopic(["numeral", "word", "dots", "objects"]),
  bond: bondTopic,
  add: addTopic,
  sub: subTopic,
  "family-add": familyTopic("add"),
  teens: teensTopic,
  addsub: addSubTopic,
  "tens-ones": tensOnesTopic(false),
  "ten-more": tenMoreTopic,
  add2: twoDigitTopic("+"),
  sub2: twoDigitTopic("-"),
  "odd-even": propertyTopic((n) => oddEven(n), (rand, p) => randInt(rand, p.min ?? 1, p.max ?? 50)),
  money: moneyTopic,
  clock: clockTopic,
  "equal-groups": equalGroupsTopic,
  hto: tensOnesTopic(true),
  addsub3: bigAddSubTopic,
  times: timesTopic,
  divide: divideTopic,
  "family-times": familyTopic("times"),
  "product-pair": productPairTopic,
  "unit-frac": unitFractionTopic,
  "equiv-frac": equivTopic(false),
  units: unitsTopic(false),
  multiples: propertyTopic(multipleOf, (rand, p) => randInt(rand, p.min ?? 2, p.max ?? 60)),
  "split-mult": splitMultiplyTopic,
  remainder: remainderTopic,
  factors: factorsTopic,
  prime: propertyTopic((n) => (isPrime(n) ? "prime" : n > 1 ? "composite" : null), (rand, p) => randInt(rand, p.min ?? 2, p.max ?? 50)),
  "frac-family": equivTopic(true),
  mixed: mixedTopic,
  tenths: tenthsTopic,
  rounding: roundingTopic,
  area: areaTopic,
  "order-ops": orderOpsTopic(false),
  hundredths: hundredthsTopic,
  "dec-addsub": decimalOpsTopic,
  "frac-times": fractionTimesTopic,
  "frac-add": fractionAddTopic,
  percent: percentTopic,
  powers: powersTopic,
  volume: volumeTopic,
  brackets: orderOpsTopic(true),
  "long-ops": longOpsTopic,
  "metric-dec": unitsTopic(true),
  ratio: ratioTopic,
  "percent-of": percentOfTopic,
  integers: integersTopic,
  "int-ops": integerOpsTopic,
  substitute: substituteTopic,
  "like-terms": likeTermsTopic,
  solve: solveTopic,
  "frac-divide": fractionDivideTopic,
  fdp: fdpTopic,
  roots: rootsTopic,
  shapes: shapesTopic,
  tally: tallyTopic,
  "clock-5": clockFiveTopic,
  elapsed: elapsedTopic,
  solve2: solveTwoTopic,
};

export type TopicName = keyof typeof TOPICS;
