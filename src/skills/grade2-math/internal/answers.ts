import { edgesOf, finishSides, hasFourSides } from "./geometry";
import { toLatin } from "./numerals";
import { placesOf, worth, type Draft, type Reply } from "./question";

/*
 * How each way of answering works, with nothing drawn: where it starts, when it is right, and
 * what it looks like done. `Made` is what the child has done so far.
 */
export interface Made {
  /** What is typed in each box, and the box the next digit goes in. */
  boxes: string[];
  at: number;
  /** What has been put, tapped or moved: what it means depends on the reply. */
  list: number[];
  /** The card picked up, or the button chosen. -1 is none. */
  held: number;
  /** `pay`: the first way, once it is found. */
  first?: number[];
}
type Of<T extends Reply["type"]> = Extract<Reply, { type: T }>;

const zeros = (n: number): number[] => Array<number>(n).fill(0);
const span = (n: number) => Array.from({ length: n }, (_, i) => i);
const total = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const sorted = (list: readonly number[]) => [...list].sort((a, b) => a - b);

/* ---- the column sum: which boxes there are */

export interface Cell { top: boolean; place: number; want: string }
/** The boxes of a column sum in the order they are filled. A top box is there only when some column changes. */
export function cellsOf({ a, b, op }: Pick<Of<"column">, "a" | "b" | "op">): Cell[] {
  const result = String(op === "+" ? a + b : a - b), width = Math.max(String(a).length, String(b).length);
  const digit = (n: number, p: number) => Math.floor(n / 10 ** p) % 10;
  const top: string[] = Array<string>(Math.max(width, result.length)).fill("");
  if (op === "+") {
    let carry = 0;
    for (let p = 0; p < width; p += 1) {
      carry = digit(a, p) + digit(b, p) + carry >= 10 ? 1 : 0;
      if (carry && p + 1 < top.length && p + 1 < width) top[p + 1] = "1";
    }
  } else {
    const now = span(width).map((p) => digit(a, p));
    for (let p = 0; p < width; p += 1) {
      if (now[p] >= digit(b, p)) continue;
      // Open the nearest one to the left that is not empty; every empty one on the way keeps nine.
      let from = p + 1;
      while (now[from] === 0) from += 1;
      now[from] -= 1;
      for (let i = from - 1; i > p; i -= 1) now[i] += 9;
      now[p] += 10;
    }
    now.forEach((n, p) => { if (n !== digit(a, p)) top[p] = String(n); });
  }
  const changes = top.some(Boolean), cells: Cell[] = [];
  const add = (cell: Cell) => { if (!cells.some((c) => c.top === cell.top && c.place === cell.place)) cells.push(cell); };
  for (let p = 0; p < Math.max(result.length, op === "−" && changes ? width : 0); p += 1) {
    const topAt = (at: number) => { if (changes && at < width && (op === "−" || at > 0)) add({ top: true, place: at, want: top[at] }); };
    if (op === "−") { topAt(p + 1); topAt(p); }
    if (p < result.length) add({ top: false, place: p, want: result[result.length - 1 - p] });
    if (op === "+") topAt(p + 1);
  }
  return cells;
}

/* ---- where it starts */

export const hasTotal = (reply: Reply): boolean => reply.type === "hop" || reply.type === "guess" || reply.type === "frames" || reply.type === "fill" || ("total" in reply && reply.total !== undefined);

export function startOf(reply: Reply): Made {
  const made = (more: Partial<Made> = {}): Made => ({ boxes: hasTotal(reply) ? [""] : [], at: 0, list: [], held: -1, ...more });
  switch (reply.type) {
    case "write": return made({ boxes: reply.want.map(() => "") });
    case "column": return made({ boxes: cellsOf(reply).map(() => "") });
    case "sort": return made({ list: reply.cards.map(() => -1), held: 0 });
    case "blocks": return made({ list: [...reply.start, 0, 0, 0] });
    case "clock": return made({ list: [reply.begin] });
    case "share": return made({ list: zeros(reply.plates ?? 1) });
    case "array": return made({ list: reply.begin });
    case "chart": return made({ list: zeros(reply.names.length) });
    case "paint": return made({ list: zeros(reply.cols * reply.rows) });
    case "dots": return made({ list: reply.begin });
    case "turn": return made({ list: [reply.begin] });
    case "hop": case "pairs": case "frames": case "fill": return made({ list: [0] });
    default: return made();
  }
}

/* ---- what it looks like done */

/** Every way to make an amount from the notes, the fewest first. */
export function waysToPay({ want, from }: Pick<Of<"pay">, "want" | "from">): number[][] {
  const found: number[][] = [];
  const add = (left: number, at: number, used: number[]) => {
    if (left === 0) { found.push(used); return; }
    if (at < 0 || used.length >= 10) return;
    for (let i = at; i >= 0; i -= 1) if (from[i] <= left) add(left - from[i], i, [...used, from[i]]);
  };
  add(want, from.length - 1, []);
  return found.sort((a, b) => a.length - b.length);
}

/** Open a block, one column at a time, until every column has enough to take from. */
function openFor(start: readonly number[], take: readonly number[]): number[] {
  const now = [...start];
  for (let p = 2; p > 0; p -= 1) if (now[p] < take[p]) {
    let from = p - 1;
    while (from > 0 && now[from] === 0) from -= 1;
    for (let i = from; i < p; i += 1) { now[i] -= 1; now[i + 1] += 10; }
  }
  return now;
}

export function solutionOf(reply: Reply): Made {
  const start = startOf(reply), typed = (n: number) => [String(n)];
  switch (reply.type) {
    case "write": return { ...start, boxes: reply.want, at: reply.want.length - 1, held: reply.verdict === undefined ? -1 : reply.verdict ? 1 : 0 };
    case "guess": return { ...start, held: 0, boxes: typed(reply.kg) };
    case "column": { const boxes = cellsOf(reply).map((c) => c.want); return { ...start, boxes, at: boxes.length - 1 }; }
    case "tiles": {
      const used: number[] = [];
      reply.want.forEach((word) => used.push(reply.tiles.findIndex((t, i) => t === word && !used.includes(i))));
      return { ...start, list: used };
    }
    case "choose": return { ...start, held: reply.right };
    case "order": return { ...start, list: span(reply.cards.length) };
    case "sort": return { ...start, list: reply.cards.map((c) => c.bin), held: -1 };
    case "pay": { const ways = waysToPay(reply); return reply.ways === 2 ? { ...start, first: ways[0], list: ways[1] } : { ...start, list: ways[0] }; }
    case "blocks": {
      const boxes = reply.total === undefined ? [] : typed(reply.total);
      if (reply.goal === "take") {
        const now = openFor(reply.start, reply.take!);
        return { ...start, boxes, list: [...now.map((v, i) => v - reply.take![i]), ...reply.take!] };
      }
      if (reply.goal === "other") {
        const [h, t, o] = reply.start;
        return { ...start, boxes, list: [...(h ? [h - 1, t + 10, o] : [h, t - 1, o + 10]), 0, 0, 0] };
      }
      return { ...start, boxes, list: [...placesOf(reply.n), 0, 0, 0] };
    }
    case "mark": return { ...start, list: [reply.want] };
    case "hop": return { ...start, list: [reply.hops], boxes: typed(reply.want) };
    case "clock": return { ...start, list: [reply.want] };
    case "share": return { ...start, list: span(reply.things / reply.each).map(() => reply.each), boxes: reply.total === undefined ? [] : typed(reply.total) };
    case "array": {
      // Another rectangle: its rows and columns the other way round, when nothing else is on hand.
      const [r, c] = reply.want;
      return { ...start, list: [r, c], boxes: reply.total === undefined ? [] : typed(reply.total) };
    }
    case "chart": return { ...start, list: reply.want.map((n) => n / reply.each) };
    case "cut": return { ...start, list: span(reply.parts - 1).map((i) => ((i + 1) * reply.width) / reply.parts) };
    case "paint": return { ...start, list: span(reply.cols * reply.rows).map((i) => (i < reply.each * reply.colours ? Math.floor(i / reply.each) + 1 : 0)) };
    case "dots": return { ...start, list: finishSides(reply.begin) };
    case "edges": return { ...start, list: edgesOf(reply.cols, reply.rows, reply.bite).flatMap((e, i) => (e.outside ? [i] : [])) };
    case "turn": return { ...start, list: [0] };
    case "pairs": return { ...start, list: [Math.floor(reply.n / 2)], held: reply.n % 2 };
    case "frames": return { ...start, list: [reply.op === "+" ? 10 - reply.a : reply.b], boxes: typed(reply.op === "+" ? reply.a + reply.b : reply.a - reply.b) };
    case "fill": return { ...start, list: [reply.cups], boxes: typed(reply.cups) };
  }
}

/* ---- is it right? */

export type Tip = "loose" | "trade" | "taken" | "samePay" | "leftOver" | "unequal" | "total" | "changed" | "cutEqual" | "allSquares" | "crossed" | "inside" | "unpaired" | "fillTen" | "verdict" | "notSame" | "notFull";
export type Verdict = { is: "right" | "half" } | { is: "wrong" | "almost"; tip?: Tip };
const RIGHT: Verdict = { is: "right" };
/** Without a tip of its own it is the lesson's hint. */
const wrong = (tip?: Tip): Verdict => ({ is: "wrong", tip });
/** Not a mistake: something is left to do. */
const almost = (tip: Tip): Verdict => ({ is: "almost", tip });
const right = (yes: boolean): Verdict => (yes ? RIGHT : wrong());
const number = (box: string | undefined) => (box ? Number(toLatin(box)) : NaN);

export function judge(reply: Reply, made: Made): Verdict {
  const { list, boxes, held } = made;
  /** The number that goes with what was built. */
  const summed = (want: number | undefined) => (want === undefined || number(boxes[0]) === want ? RIGHT : wrong("total"));
  switch (reply.type) {
    case "write": {
      if (!reply.want.every((w, i) => number(boxes[i]) === Number(w))) return wrong();
      return reply.verdict === undefined || (held === 1) === reply.verdict ? RIGHT : wrong("verdict");
    }
    case "guess": return right(number(boxes[0]) === reply.kg);
    case "column": {
      const cells = cellsOf(reply);
      if (cells.some((c, i) => !c.top && boxes[i] !== c.want)) return wrong();
      const missing = cells.some((c, i) => c.top && c.want && !boxes[i]);
      return missing ? almost("changed") : cells.some((c, i) => c.top && (boxes[i] || "0") !== (c.want || "0")) ? wrong("changed") : RIGHT;
    }
    case "tiles": return right(same(list.map((i) => reply.tiles[i]), reply.want));
    case "choose": return right(held === reply.right);
    case "order": return right(same(list, reply.cards.map((_, i) => i)));
    case "sort": return right(list.every((bin, i) => bin === reply.cards[i].bin));
    case "pay": {
      if (total(list) !== reply.want) return wrong();
      if (reply.ways === 1) return RIGHT;
      if (!made.first) return { is: "half" };
      return same(sorted(made.first), sorted(list)) ? almost("samePay") : RIGHT;
    }
    case "blocks": {
      const now = list.slice(0, 3), taken = list.slice(3);
      if (reply.goal === "take") {
        if (worth(taken) !== worth(reply.take!)) return worth(taken) < worth(reply.take!) ? almost("taken") : wrong("taken");
        return summed(reply.total);
      }
      if (worth(now) !== reply.n) return wrong();
      if (reply.goal === "other") return same(now, reply.start) ? almost("notSame") : RIGHT;
      if (now.some((v) => v > 9) && reply.n < 1000) return reply.goal === "trade" ? almost("trade") : wrong("loose");
      return summed(reply.total);
    }
    case "mark": return right(list[0] === reply.want);
    case "hop": return right(number(boxes[0]) === reply.want);
    case "clock": return right(list[0] % 720 === reply.want % 720);
    case "share": {
      if (total(list) !== reply.things) return almost("leftOver");
      const groups = list.filter(Boolean);
      if (!groups.every((n) => n === reply.each) || (reply.plates && groups.length !== reply.plates)) return wrong("unequal");
      return summed(reply.total);
    }
    case "array": {
      const [r, c] = list;
      if (reply.goal === "same") return r * c !== reply.want[0] * reply.want[1] ? wrong() : same(list, reply.begin) ? almost("notSame") : RIGHT;
      return same(list, reply.want) ? summed(reply.total) : wrong();
    }
    case "chart": return right(same(list.map((n) => n * reply.each), reply.want));
    case "cut": {
      const at = [0, ...sorted(list), reply.width], pieces = at.slice(1).map((v, i) => v - at[i]);
      return pieces.length !== reply.parts ? wrong() : pieces.every((p) => p === pieces[0]) ? RIGHT : wrong("cutEqual");
    }
    case "paint": {
      const counts = span(reply.colours).map((c) => list.filter((v) => v === c + 1).length);
      return counts.every((n) => n === reply.each) ? RIGHT : total(counts) < reply.each * reply.colours ? almost("allSquares") : wrong("unequal");
    }
    case "dots": return hasFourSides(list) ? RIGHT : wrong("crossed");
    case "edges": {
      const edges = edgesOf(reply.cols, reply.rows, reply.bite);
      if (list.some((i) => !edges[i].outside)) return wrong("inside");
      return right(list.length === edges.filter((e) => e.outside).length);
    }
    case "turn": return right(list[0] === 0);
    case "pairs": return list[0] < Math.floor(reply.n / 2) ? almost("unpaired") : right(held === reply.n % 2);
    case "frames": return list[0] !== (reply.op === "+" ? 10 - reply.a : reply.b) ? almost(reply.op === "+" ? "fillTen" : "taken") : summed(reply.op === "+" ? reply.a + reply.b : reply.a - reply.b);
    case "fill": return list[0] < reply.cups ? almost("notFull") : summed(reply.cups);
  }
}

/** Is there anything to check yet? `slip` is Koda's work as it was: something in it has to change. */
export function ready(reply: Reply, made: Made, slip?: Made): boolean {
  if (slip && same(slip.list, made.list) && same(slip.boxes, made.boxes) && slip.held === made.held) return false;
  const { list, boxes, held } = made;
  if (hasTotal(reply) && !boxes[0]) return false;
  switch (reply.type) {
    case "write": return boxes.every(Boolean) && (reply.verdict === undefined || held >= 0);
    case "column": return cellsOf(reply).every((c, i) => c.top || boxes[i]);
    case "guess": return held >= 0;
    case "order": return list.length === reply.cards.length;
    case "sort": return list.every((bin) => bin >= 0);
    case "dots": return list.length === 4;
    case "tiles": case "pay": case "mark": case "cut": case "edges": return list.length > 0;
    case "chart": case "paint": return list.some(Boolean);
    case "pairs": return held >= 0;
    default: return true;
  }
}

/** What the learning log keeps. */
export function givenAs(reply: Reply, { boxes, list, held }: Made): string {
  if (reply.type === "tiles") return list.map((i) => reply.tiles[i]).join(" ");
  if (reply.type === "column") return cellsOf(reply).map((c, i) => (c.top ? "" : boxes[i])).reverse().join("");
  const shown = boxes.length ? boxes.join(", ") : reply.type === "pairs" ? (held ? "odd" : "even") : list.join(", ");
  return reply.type === "write" && held >= 0 ? `${shown}, ${held ? "right" : "not right"}` : shown;
}

/* ---- Koda's mistake: the usual one, for the child to put right */

export function slipOf({ reply }: Draft): Made | null {
  const done = solutionOf(reply), start = startOf(reply), n = done.list.length;
  switch (reply.type) {
    case "write": {
      if (reply.verdict !== undefined) return null;
      if (reply.slip && !same(reply.slip, reply.want)) return { ...done, boxes: reply.slip };
      const last = reply.want.length - 1, v = Number(reply.want[last]);
      return { ...done, boxes: reply.want.map((w, i) => (i === last ? String(v >= 20 ? v - 10 : v > 1 ? v - 1 : v + 1) : w)) };
    }
    case "column": {
      const cells = cellsOf(reply);
      // The little boxes forgotten, and the columns worked out without them.
      if (!cells.some((c) => c.want && c.top)) return { ...done, boxes: cells.map((c, i) => (i === 0 ? String((Number(c.want) + 1) % 10) : c.want)) };
      const off = (c: Cell) => { const top = cells.find((t) => t.top && t.place === c.place); return top?.want && (reply.op === "+" || c.place > 0) ? String((Number(c.want) + (reply.op === "+" ? 9 : 1)) % 10) : c.want; };
      return { ...done, boxes: cells.map((c) => (c.top ? "" : off(c))), at: cells.findIndex((c) => c.top && c.want) };
    }
    case "order": return { ...done, list: [done.list[1], done.list[0], ...done.list.slice(2)] };
    case "sort": return { ...done, list: done.list.map((bin, i) => (i === 0 ? (bin + 1) % reply.bins.length : bin)) };
    case "mark": { const next = reply.want + reply.by; return { ...done, list: [next <= reply.to ? next : reply.want - reply.by] }; }
    case "clock": return { ...done, list: [((reply.want + reply.steps[reply.steps.length - 1] - 60) % 720) + 60] };
    case "share": return n > 1 ? { ...done, list: done.list.map((v, i) => (i === 0 ? v + 1 : i === 1 ? v - 1 : v)) } : null;
    case "array": return reply.goal === "make" ? { ...done, list: [done.list[0], done.list[1] + 1] } : null;
    case "chart": return { ...done, list: done.list.map((v, i) => (i === 1 ? (v > 1 ? v - 1 : v + 1) : v)) };
    case "cut": return { ...done, list: done.list.map((v, i) => (i === 0 ? v - 1 : v)) };
    case "blocks": return reply.goal === "build" ? { ...start, list: done.list[1] === done.list[2] ? [done.list[0], done.list[1], done.list[2] - 1, 0, 0, 0] : [done.list[0], done.list[2], done.list[1], 0, 0, 0], boxes: done.boxes } : null;
    default: return null;
  }
}

/* ---- each move gives what is there now, or null when it cannot be done */

const put = (list: readonly number[], at: number, value: number) => list.map((v, i) => (i === at ? value : v));
export const MOVES = {
  /** A full box starts again: no need to rub out first. */
  digit: (d: string, room = 4, onward = false) => (m: Made): Made => {
    const now = m.boxes[m.at] ?? "", text = now.length >= room || now === "0" ? d : now + d;
    return { ...m, boxes: m.boxes.map((b, i) => (i === m.at ? text : b)), at: onward && text.length >= room ? Math.min(m.at + 1, m.boxes.length - 1) : m.at };
  },
  rubOut: (m: Made): Made | null => (m.boxes[m.at] ? { ...m, boxes: m.boxes.map((b, i) => (i === m.at ? b.slice(0, -1) : b)) } : m.at > 0 && m.boxes.some(Boolean) ? { ...m, at: m.at - 1 } : null),
  box: (at: number) => (m: Made): Made => ({ ...m, at }),
  say: (held: number) => (m: Made): Made => ({ ...m, held }),
  place: (card: number) => (m: Made): Made | null => (m.list.includes(card) ? null : { ...m, list: [...m.list, card] }),
  unplace: (card: number) => (m: Made): Made => ({ ...m, list: m.list.filter((c) => c !== card) }),
  toggle: (card: number) => (m: Made): Made => (m.list.includes(card) ? MOVES.unplace(card)(m) : { ...m, list: [...m.list, card] }),
  hold: (card: number) => (m: Made): Made => ({ ...m, held: card, list: put(m.list, card, -1) }),
  drop: (bin: number) => (m: Made): Made | null => {
    if (m.held < 0) return null;
    const list = put(m.list, m.held, bin);
    return { ...m, list, held: list.indexOf(-1) };
  },
  putDown: (value: number) => (m: Made): Made | null => (m.list.length >= 10 ? null : { ...m, list: [...m.list, value] }),
  pickUp: (at: number) => (m: Made): Made => ({ ...m, list: m.list.filter((_, i) => i !== at) }),
  set: (value: number) => (m: Made): Made => ({ ...m, list: [value] }),
  /** One of the numbers, up or down, between two ends. */
  by: (at: number, step: number, most: number, least = 0) => (m: Made): Made | null => {
    const next = m.list[at] + step;
    return next < least || next > most ? null : { ...m, list: put(m.list, at, next) };
  },
  /** Ten of these become one of the next. */
  trade: (p: number) => (m: Made): Made | null => (p > 0 && m.list[p] >= 10 ? { ...m, list: put(put(m.list, p, m.list[p] - 10), p - 1, m.list[p - 1] + 1) } : null),
  /** One of these becomes ten of the next. */
  open: (p: number) => (m: Made): Made | null => (p < 2 && m.list[p] > 0 && m.list[p + 1] < 20 ? { ...m, list: put(put(m.list, p, m.list[p] - 1), p + 1, m.list[p + 1] + 10) } : null),
  take: (p: number) => (m: Made): Made | null => (m.list[p] > 0 ? { ...m, list: put(put(m.list, p, m.list[p] - 1), p + 3, m.list[p + 3] + 1) } : null),
  putBack: (p: number) => (m: Made): Made | null => (m.list[p + 3] > 0 ? { ...m, list: put(put(m.list, p, m.list[p] + 1), p + 3, m.list[p + 3] - 1) } : null),
  turnClock: (by: number) => (m: Made): Made => ({ ...m, list: [((m.list[0] + by - 60 + 1440) % 720) + 60] }),
  deal: (plate: number, things: number) => (m: Made): Made | null => (total(m.list) >= things ? null : { ...m, list: put(m.list, plate, m.list[plate] + 1) }),
  newGroup: (most: number) => (m: Made): Made | null => (m.list.length >= most || !m.list[m.list.length - 1] ? null : { ...m, list: [...m.list, 0] }),
  swap: (m: Made): Made => ({ ...m, list: [m.list[1], m.list[0]] }),
  paint: (at: number, colours: number) => (m: Made): Made => ({ ...m, list: put(m.list, at, (m.list[at] + 1) % (colours + 1)) }),
  dot: (i: number, fixed: number) => (m: Made): Made | null =>
    m.list.includes(i) ? (m.list.indexOf(i) < fixed ? null : { ...m, list: m.list.slice(0, m.list.indexOf(i)) }) : m.list.length >= 4 ? null : { ...m, list: [...m.list, i] },
};

/* ---- Koda's example: one tap before the end, the tap, and the end */

export function exampleOf(reply: Reply): { before: Made; tap: string; after: Made } {
  const after = solutionOf(reply), { list, boxes } = after, last = list.length - 1;
  const cut = (more: Partial<Made>, tap: string) => ({ before: { ...after, ...more }, tap, after });
  if (reply.type === "write" && reply.verdict !== undefined) return cut({ held: -1 }, `say-${after.held}`);
  if (reply.type === "column") {
    // The last box may be one that stays empty.
    const at = boxes.reduce((found, b, i) => (b ? i : found), 0);
    return { before: { ...after, at, boxes: boxes.map((b, i) => (i === at ? b.slice(0, -1) : b)) }, tap: `key-${boxes[at].slice(-1)}`, after: { ...after, at } };
  }
  if (boxes.length) {
    const box = boxes[boxes.length - 1];
    return cut({ boxes: [...boxes.slice(0, -1), box.slice(0, -1)] }, `key-${toLatin(box).slice(-1)}`);
  }
  switch (reply.type) {
    case "choose": return { before: startOf(reply), tap: `choice-${reply.right}`, after };
    case "order": return cut({ list: list.slice(0, -1) }, `card-${list[last]}`);
    case "tiles": return cut({ list: list.slice(0, -1) }, `tile-${list[last]}`);
    case "sort": return cut({ list: put(list, last, -1), held: last }, `bin-${list[last]}`);
    case "pay": return cut({ list: list.slice(0, -1) }, `money-${list[last]}`);
    case "blocks": {
      if (reply.goal === "trade") {
        const p = placesOf(reply.n)[1] < 10 && reply.start[2] >= 10 && reply.start[1] < 9 ? 2 : 1;
        const before = [...list];
        before[p] += 10; before[p - 1] -= 1;
        return cut({ list: before }, `trade-${p}`);
      }
      if (reply.goal === "other") return cut({ list: startOf(reply).list }, reply.start[0] ? "open-0" : "open-1");
      const p = [2, 1, 0].find((at) => list[at] > 0)!;
      return reply.goal === "take" ? cut({}, `take-${p}`) : cut({ list: put(list, p, list[p] - 1) }, `add-${p}`);
    }
    case "mark": return reply.want > reply.from ? cut({ list: [reply.want - reply.by] }, "on") : cut({ list: [reply.want + reply.by] }, "back");
    case "clock": { const by = reply.steps[reply.steps.length - 1]; return cut({ list: [((reply.want - by - 60 + 1440) % 720) + 60] }, `on-${by}`); }
    case "share": return cut({ list: put(list, last, reply.each - 1) }, `plate-${last}`);
    case "array": {
      if (reply.goal === "turn") return cut({ list: reply.begin }, "turn");
      return list[1] > 1 ? cut({ list: [list[0], list[1] - 1] }, "cols-more") : cut({ list: [list[0] - 1, list[1]] }, "rows-more");
    }
    case "chart": return cut({ list: put(list, last, list[last] - 1) }, `more-${last}`);
    case "cut": return cut({ list: list.slice(0, -1) }, `cut-${list[last]}`);
    case "paint": { const at = list.reduce((found, v, i) => (v ? i : found), 0); return cut({ list: put(list, at, list[at] - 1) }, `square-${at}`); }
    case "dots": return cut({ list: list.slice(0, -1) }, `dot-${list[last]}`);
    case "edges": return cut({ list: list.slice(0, -1) }, `edge-${list[last]}`);
    case "turn": return cut({ list: [3] }, "turn");
    case "pairs": return cut({ held: -1 }, `say-${after.held}`);
    default: return { before: startOf(reply), tap: "check", after };
  }
}
