import { edgesOf, finishLegs, finishSides, hasFourSides, hasLegs } from "./geometry";
import { stepTo, wayFor, type Trip } from "./maps/streets";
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
  /** `pay`: the ways found so far, before this one. */
  found?: number[][];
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
  const result = String(op === "×" ? a * b : op === "+" ? a + b : a - b), width = Math.max(String(a).length, String(b).length);
  const digit = (n: number, p: number) => Math.floor(n / 10 ** p) % 10;
  const top: string[] = Array<string>(Math.max(width, result.length)).fill("");
  if (op === "×") {
    let carry = 0;
    for (let p = 0; p < width; p += 1) {
      carry = Math.floor((digit(a, p) * b + carry) / 10);
      if (carry && p + 1 < width) top[p + 1] = String(carry);
    }
  } else if (op === "+") {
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
    if (op !== "−") topAt(p + 1);
  }
  return cells;
}

/* ---- where it starts */

export const hasTotal = (reply: Reply): boolean => reply.type === "hop" || reply.type === "guess" || reply.type === "deal" || reply.type === "frames" || reply.type === "fill" || ("total" in reply && reply.total !== undefined);

export function startOf(reply: Reply): Made {
  const made = (more: Partial<Made> = {}): Made => ({ boxes: hasTotal(reply) ? [""] : [], at: 0, list: [], held: -1, ...more });
  switch (reply.type) {
    case "write": return made({ boxes: reply.want.map(() => "") });
    case "column": return made({ boxes: cellsOf(reply).map(() => "") });
    case "sort": return made({ list: reply.cards.map(() => -1), held: 0 });
    case "blocks": return made({ list: [...reply.start, ...zeros(reply.start.length)] });
    case "parts": return made({ list: reply.rows.map(() => -1) });
    // The guess, whether it was run, and the answer.
    case "trial": return made({ list: [-1, 0, -1] });
    case "plot": return made({ list: reply.want.map(() => -1) });
    case "deal": return made({ boxes: reply.rest ? ["", ""] : [""], list: [...reply.start, ...zeros(reply.start.length)] });
    case "cut": return made({ list: reply.begin ?? [] });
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

/** Every set of things that will do, for `pick`. */
export function setsOf({ items, count, exact, most }: Of<"pick">): number[][] {
  const found: number[][] = [];
  const add = (from: number, used: number[], sum: number) => {
    if (used.length === count) { if (exact === undefined ? sum <= most! : sum === exact) found.push(used); return; }
    for (let i = from; i < items.length; i += 1) add(i + 1, [...used, i], sum + items[i].value);
  };
  add(0, [], 0);
  return found;
}

/** Dealing blocks out, the biggest first: each thing done, and where it ends. */
function dealt({ start, by }: Of<"deal">): { taps: string[]; list: number[] } {
  const now = [...start], each = zeros(start.length), taps: string[] = [];
  for (let p = 0; p < now.length; p += 1) {
    while (now[p] >= by) { now[p] -= by; each[p] += 1; taps.push(`deal-${p}`); }
    while (p < now.length - 1 && now[p] > 0) { now[p] -= 1; now[p + 1] += 10; taps.push(`open-${p}`); }
  }
  return { taps, list: [...now, ...each] };
}

/** Open a block, one column at a time, until every column has enough to take from. */
function openFor(start: readonly number[], take: readonly number[]): number[] {
  const now = [...start];
  for (let p = now.length - 1; p > 0; p -= 1) if (now[p] < take[p]) {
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
    case "pay": { const ways = waysToPay(reply); return { ...start, ...(reply.ways > 1 ? { found: ways.slice(0, reply.ways - 1) } : {}), list: ways[reply.ways - 1] }; }
    case "pick": return { ...start, list: setsOf(reply)[0] };
    case "blocks": {
      const boxes = reply.total === undefined ? [] : typed(reply.total), none = zeros(reply.start.length);
      if (reply.goal === "take") {
        const now = openFor(reply.start, reply.take!);
        return { ...start, boxes, list: [...now.map((v, i) => v - reply.take![i]), ...reply.take!] };
      }
      if (reply.goal === "other") {
        const at = reply.start.findIndex((v, i) => v > 0 || i === reply.start.length - 2);
        return { ...start, boxes, list: [...reply.start.map((v, i) => (i === at ? v - 1 : i === at + 1 ? v + 10 : v)), ...none] };
      }
      return { ...start, boxes, list: [...placesOf(reply.n, none.length), ...none] };
    }
    case "parts": return { ...start, list: reply.rows.map((r) => r.right ?? 0) };
    case "mark": return { ...start, list: [reply.want] };
    case "route": return { ...start, list: wayFor(reply) ?? [] };
    case "pin": return { ...start, list: [reply.right] };
    case "reading": return reply.mode === "type"
      ? { ...start, boxes: reply.answer, held: 1 }
      : { ...start, list: reply.answer.map((value) => reply.options.indexOf(value)), held: 1 };
    case "trial": return { ...start, list: [0, 1, reply.want] };
    case "plot": return { ...start, list: reply.want.map((n) => n / reply.by) };
    case "deal": { const { list } = dealt(reply), q = typed(Math.floor(worth(reply.start) / reply.by)); return { ...start, list, boxes: reply.rest ? [...q, String(worth(reply.start) % reply.by)] : q, at: reply.rest ? 1 : 0 }; }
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
    case "dots": return { ...start, list: reply.legs ? finishLegs(reply.begin, reply.legs, reply.board) : finishSides(reply.begin) };
    case "edges": return { ...start, list: edgesOf(reply.cols, reply.rows, reply.bite).flatMap((e, i) => (e.outside ? [i] : [])) };
    case "turn": return { ...start, list: [0] };
    case "pairs": return { ...start, list: [Math.floor(reply.n / 2)], held: reply.n % 2 };
    case "frames": return { ...start, list: [reply.op === "+" ? 10 - reply.a : reply.b], boxes: typed(reply.op === "+" ? reply.a + reply.b : reply.a - reply.b) };
    case "fill": return { ...start, list: [reply.cups], boxes: typed(reply.cups) };
  }
}

/* ---- is it right? */

export type Tip = "loose" | "trade" | "taken" | "samePay" | "leftOver" | "unequal" | "total" | "changed" | "cutEqual" | "allSquares" | "crossed" | "inside" | "unpaired" | "fillTen" | "verdict" | "overMost" | "deal" | "legs" | "tooFew" | "notSame" | "notFull" | "shorter" | "passBy" | "tooLong" | "tooShort";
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
      const found = made.found ?? [];
      if (found.some((way) => same(sorted(way), sorted(list)))) return almost("samePay");
      return found.length + 1 < reply.ways ? { is: "half" } : RIGHT;
    }
    case "pick": {
      if (list.length < reply.count) return almost("tooFew");
      const sum = total(list.map((i) => reply.items[i].value));
      return reply.exact !== undefined ? right(sum === reply.exact) : sum <= reply.most! ? RIGHT : wrong("overMost");
    }
    case "blocks": {
      const width = reply.start.length, now = list.slice(0, width), taken = list.slice(width);
      if (reply.goal === "take") {
        if (worth(taken) !== worth(reply.take!)) return worth(taken) < worth(reply.take!) ? almost("taken") : wrong("taken");
        return summed(reply.total);
      }
      if (worth(now) !== reply.n) return wrong();
      if (reply.goal === "other") return same(now, reply.start) ? almost("notSame") : RIGHT;
      // The first column may hold ten when there is no bigger one to trade for.
      if (now.some((v, i) => v > 9 && (i > 0 || reply.n < 10 ** width))) return reply.goal === "trade" ? almost("trade") : wrong("loose");
      return summed(reply.total);
    }
    case "parts": return right(reply.rows.every((r, i) => r.right === undefined || list[i] === r.right));
    case "mark": return right(list[0] === reply.want);
    case "pin": return right(list[0] === reply.right);
    case "route": {
      if (reply.via !== undefined && !list.includes(reply.via)) return almost("passBy");
      if (reply.exact !== undefined) return list.length === reply.exact ? RIGHT : wrong(list.length > reply.exact ? "tooLong" : "tooShort");
      return reply.most === undefined || list.length <= reply.most ? RIGHT : wrong("shorter");
    }
    // A guess is never marked.
    case "reading": {
      if (reply.mode === "type") {
        const clean = (s: string) => {
          const value = s.trim().replace(/\s+/g, " ").replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
          return reply.exactCase ? value : value.toLowerCase();
        };
        return right([reply.answer[0], ...(reply.alternatives ?? [])].some((v) => clean(v) === clean(boxes[0] ?? "")));
      }
      if (list.length !== reply.answer.length || new Set(list).size !== list.length) return wrong();
      const picked = list.map((i) => reply.options[i]);
      if (reply.alternatives?.includes(picked[0]) && list.length === 1) return RIGHT;
      return right(reply.answer.every((v, i) => reply.mode === "order" ? picked[i] === v : picked.includes(v)));
    }
    case "trial": return right(list[1] === 1 && list[2] === reply.want);
    case "plot": return right(same(list.map((n) => n * reply.by), reply.want));
    case "deal": {
      const width = reply.start.length, now = list.slice(0, width);
      if (now.some((v, p) => v >= reply.by || (v > 0 && p < width - 1))) return almost("deal");
      return solutionOf(reply).boxes.every((w, i) => number(boxes[i]) === Number(w)) ? RIGHT : wrong("total");
    }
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
    case "dots": if (reply.legs) return hasLegs(list, reply.legs, reply.board) ? RIGHT : wrong("legs");
      return hasFourSides(list) ? RIGHT : wrong("crossed");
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
  if (hasTotal(reply) && !boxes.every(Boolean)) return false;
  switch (reply.type) {
    case "write": return boxes.every(Boolean) && (reply.verdict === undefined || held >= 0);
    case "column": return cellsOf(reply).every((c, i) => c.top || boxes[i]);
    case "guess": return held >= 0;
    case "order": return list.length === reply.cards.length;
    case "reading": return (!reply.write || reply.write.startsWith("Optional:") || held === 1)
      && (reply.mode === "type" ? Boolean(boxes[0]?.trim()) : list.length === reply.answer.length);
    case "trial": return list[1] === 1 && list[2] >= 0;
    case "sort": case "parts": case "plot": return list.every((v) => v >= 0);
    case "dots": return list.length === (reply.legs ? 3 : 4);
    case "tiles": case "pick": case "pay": case "mark": case "cut": case "edges": return list.length > 0;
    case "chart": case "paint": return list.some(Boolean);
    case "pin": return list.length === 1;
    case "route": return list[list.length - 1] === reply.end;
    case "pairs": return held >= 0;
    default: return true;
  }
}

/** What the learning log keeps. */
export function givenAs(reply: Reply, { boxes, list, held }: Made): string {
  if (reply.type === "reading") return reply.mode === "type" ? "typed" : list.join(",");
  if (reply.type === "tiles") return list.map((i) => reply.tiles[i]).join(" ");
  if (reply.type === "pick") return list.map((i) => reply.items[i].label).join(" + ");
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
      const off = (c: Cell) => { const top = cells.find((t) => t.top && t.place === c.place); return top?.want && (reply.op !== "−" || c.place > 0) ? String((Number(c.want) + (reply.op === "−" ? 1 : 10 - Number(top.want))) % 10) : c.want; };
      return { ...done, boxes: cells.map((c) => (c.top ? "" : off(c))), at: cells.findIndex((c) => c.top && c.want) };
    }
    case "order": return { ...done, list: [done.list[1], done.list[0], ...done.list.slice(2)] };
    case "sort": return { ...done, list: done.list.map((bin, i) => (i === 0 ? (bin + 1) % reply.bins.length : bin)) };
    case "plot": return { ...done, list: done.list.map((v, i) => (i === n - 1 ? v - 1 : v)) };
    case "mark": { const next = reply.want + reply.by; return { ...done, list: [next <= reply.to ? next : reply.want - reply.by] }; }
    case "clock": return { ...done, list: [((reply.want + reply.steps[reply.steps.length - 1] - 60) % 720) + 60] };
    case "share": return n > 1 ? { ...done, list: done.list.map((v, i) => (i === 0 ? v + 1 : i === 1 ? v - 1 : v)) } : null;
    case "array": return reply.goal === "make" ? { ...done, list: [done.list[0], done.list[1] + 1] } : null;
    case "chart": return { ...done, list: done.list.map((v, i) => (i === 1 ? (v > 1 ? v - 1 : v + 1) : v)) };
    case "cut": return reply.begin ? null : { ...done, list: done.list.map((v, i) => (i === 0 ? v - 1 : v)) };
    case "blocks": {
      if (reply.goal !== "build") return null;
      // The tens and the ones changed about; one too few when they are the same.
      const o = reply.start.length - 1, [tens, ones] = [done.list[o - 1], done.list[o]];
      return { ...start, list: done.list.map((v, i) => (tens === ones ? (i === o ? v - 1 : v) : i === o ? tens : i === o - 1 ? ones : v)), boxes: done.boxes };
    }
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
  walk: (trip: Trip, to: number) => (m: Made): Made | null => { const list = stepTo(trip, m.list, to); return list && { ...m, list }; },
  /** In, or back out; no more than `most` at a time. */
  pick: (card: number, most: number) => (m: Made): Made | null => (m.list.includes(card) || m.list.length < most ? MOVES.toggle(card)(m) : null),
  toggle: (card: number) => (m: Made): Made => (m.list.includes(card) ? MOVES.unplace(card)(m) : { ...m, list: [...m.list, card] }),
  hold: (card: number) => (m: Made): Made => ({ ...m, held: card, list: put(m.list, card, -1) }),
  drop: (bin: number) => (m: Made): Made | null => {
    if (m.held < 0) return null;
    const list = put(m.list, m.held, bin);
    return { ...m, list, held: list.indexOf(-1) };
  },
  putDown: (value: number) => (m: Made): Made | null => (m.list.length >= 10 ? null : { ...m, list: [...m.list, value] }),
  pickUp: (at: number) => (m: Made): Made => ({ ...m, list: m.list.filter((_, i) => i !== at) }),
  /** A choice in one row; the others stay. */
  part: (row: number, value: number) => (m: Made): Made => ({ ...m, list: put(m.list, row, value) }),
  set: (value: number) => (m: Made): Made => ({ ...m, list: [value] }),
  /** One of the numbers, up or down, between two ends. */
  by: (at: number, step: number, most: number, least = 0) => (m: Made): Made | null => {
    const next = m.list[at] + step;
    return next < least || next > most ? null : { ...m, list: put(m.list, at, next) };
  },
  /** Ten of these become one of the next. */
  trade: (p: number) => (m: Made): Made | null => (p > 0 && m.list[p] >= 10 ? { ...m, list: put(put(m.list, p, m.list[p] - 10), p - 1, m.list[p - 1] + 1) } : null),
  /** One of these becomes ten of the next. */
  open: (p: number) => (m: Made): Made | null => (p < m.list.length / 2 - 1 && m.list[p] > 0 && m.list[p + 1] < 20 ? { ...m, list: put(put(m.list, p, m.list[p] - 1), p + 1, m.list[p + 1] + 10) } : null),
  take: (p: number) => (m: Made): Made | null => (m.list[p] > 0 ? { ...m, list: put(put(m.list, p, m.list[p] - 1), p + m.list.length / 2, m.list[p + m.list.length / 2] + 1) } : null),
  putBack: (p: number) => (m: Made): Made | null => (m.list[p + m.list.length / 2] > 0 ? { ...m, list: put(put(m.list, p, m.list[p] + 1), p + m.list.length / 2, m.list[p + m.list.length / 2] - 1) } : null),
  turnClock: (by: number) => (m: Made): Made => ({ ...m, list: [((m.list[0] + by - 60 + 1440) % 720) + 60] }),
  deal: (plate: number, things: number) => (m: Made): Made | null => (total(m.list) >= things ? null : { ...m, list: put(m.list, plate, m.list[plate] + 1) }),
  newGroup: (most: number) => (m: Made): Made | null => (m.list.length >= most || !m.list[m.list.length - 1] ? null : { ...m, list: [...m.list, 0] }),
  swap: (m: Made): Made => ({ ...m, list: [m.list[1], m.list[0]] }),
  paint: (at: number, colours: number) => (m: Made): Made => ({ ...m, list: put(m.list, at, (m.list[at] + 1) % (colours + 1)) }),
  dot: (i: number, fixed: number, most = 4) => (m: Made): Made | null =>
    m.list.includes(i) ? (m.list.indexOf(i) < fixed ? null : { ...m, list: m.list.slice(0, m.list.indexOf(i)) }) : m.list.length >= most ? null : { ...m, list: [...m.list, i] },
  /** A guess before the test, the answer after it. */
  side: (value: number) => (m: Made): Made => ({ ...m, list: put(m.list, m.list[1] ? 2 : 0, value) }),
  run: (m: Made): Made | null => (m.list[0] < 0 || m.list[1] ? null : { ...m, list: [m.list[0], 1, -1] }),
  /** One to every tray. */
  dealOut: (p: number, by: number) => (m: Made): Made | null => (m.list[p] >= by ? { ...m, list: put(put(m.list, p, m.list[p] - by), p + m.list.length / 2, m.list[p + m.list.length / 2] + 1) } : null),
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
    case "pick": return cut({ list: list.slice(0, -1) }, `pick-${list[last]}`);
    case "pay": return cut({ list: list.slice(0, -1) }, `money-${list[last]}`);
    case "blocks": {
      if (reply.goal === "trade") {
        const now = [...reply.start];
        let p = now.length - 1;
        for (let i = p; i > 0; i -= 1) while (now[i] >= 10) { now[i] -= 10; now[i - 1] += 1; p = i; }
        const before = [...list];
        before[p] += 10; before[p - 1] -= 1;
        return cut({ list: before }, `trade-${p}`);
      }
      if (reply.goal === "other") return cut({ list: startOf(reply).list }, `open-${reply.start.findIndex((v, i) => v > 0 || i === reply.start.length - 2)}`);
      const p = span(reply.start.length).reverse().find((at) => list[at] > 0)!;
      return reply.goal === "take" ? cut({}, `take-${p}`) : cut({ list: put(list, p, list[p] - 1) }, `add-${p}`);
    }
    case "route": return cut({ list: list.slice(0, -1) }, `node-${list[last]}`);
    case "pin": return cut({ list: [] }, `pin-${list[0]}`);
    case "parts": return cut({ list: put(list, last, -1) }, `part-${last}-${list[last]}`);
    case "reading": return reply.mode === "type"
      ? cut({ boxes: [boxes[0].slice(0, -1)] }, "entry")
      : cut({ list: list.slice(0, -1) }, `choice-${list[last]}`);
    case "trial": return cut({ list: [list[0], 1, -1] }, `side-${list[2]}`);
    case "plot": return cut({ list: put(list, last, -1) }, `spot-${last}-${list[last]}`);
    case "mark": return reply.want > reply.from ? cut({ list: [reply.want - reply.by] }, "on") : cut({ list: [reply.want + reply.by] }, "back");
    case "clock": { const by = reply.steps[reply.steps.length - 1]; return cut({ list: [((reply.want - by - 60 + 1440) % 720) + 60] }, `on-${by}`); }
    case "share": return cut({ list: put(list, last, reply.each - 1) }, `plate-${last}`);
    case "array": {
      if (reply.goal === "turn") return cut({ list: reply.begin }, "turn");
      return list[1] > 1 ? cut({ list: [list[0], list[1] - 1] }, "cols-more") : cut({ list: [list[0] - 1, list[1]] }, "rows-more");
    }
    case "chart": { const half = reply.half && list[last] % 1 > 0; return cut({ list: put(list, last, list[last] - (half ? 0.5 : 1)) }, `${half ? "half" : "more"}-${last}`); }
    case "cut": return cut({ list: list.slice(0, -1) }, `cut-${list[last]}`);
    case "paint": { const at = list.reduce((found, v, i) => (v ? i : found), 0); return cut({ list: put(list, at, list[at] - 1) }, `square-${at}`); }
    case "dots": return cut({ list: list.slice(0, -1) }, `dot-${list[last]}`);
    case "edges": return cut({ list: list.slice(0, -1) }, `edge-${list[last]}`);
    case "turn": return cut({ list: [3] }, "turn");
    case "pairs": return cut({ held: -1 }, `say-${after.held}`);
    default: return { before: startOf(reply), tap: "check", after };
  }
}

/* ---- the buttons for it */

/** How many digits go in a box before it starts again, and whether the next box comes by itself. */
export function roomIn(reply: Reply, at: number): [room: number, onward: boolean] {
  if (reply.type === "write" && reply.single) return [1, true];
  if (reply.type === "column") return cellsOf(reply)[at]?.top && reply.op === "−" ? [2, false] : [1, true];
  return [Math.max(4, ...(hasTotal(reply) || reply.type === "write" ? solutionOf(reply).boxes : []).map((b) => b.length)), false];
}

const keyFor = (digit: string) => `key-${toLatin(digit)}`;
/** The buttons that answer a question, in order. */
export function tapsFor(reply: Reply): string[] {
  const done = solutionOf(reply), start = startOf(reply), n = (count: number, name: string) => Array<string>(Math.max(0, count)).fill(name);
  let at = 0;
  const box = (i: number) => {
    const value = done.boxes[i], there = at === i, [room, onward] = roomIn(reply, i);
    if (!value) return [];
    at = onward && value.length >= room ? Math.min(i + 1, done.boxes.length - 1) : i;
    return [...(there ? [] : [`box-${i}`]), ...[...value].map(keyFor)];
  };
  const type = () => done.boxes.flatMap((_, i) => box(i));
  switch (reply.type) {
    case "write": return [...type(), ...(reply.verdict === undefined ? [] : [`say-${done.held}`])];
    case "column": return type();
    case "guess": return ["guess-0", ...type()];
    case "tiles": return done.list.map((i) => `tile-${i}`);
    case "pick": return done.list.map((i) => `pick-${i}`);
    case "choose": return [`choice-${reply.right}`];
    case "order": return done.list.map((i) => `card-${i}`);
    case "sort": return done.list.flatMap((bin, i) => [`card-${i}`, `bin-${bin}`]);
    case "pay": return (done.found?.[0] ?? done.list).map((v) => `money-${v}`);
    case "hop": return [...n(done.list[0], "hop"), ...type()];
    case "route": return done.list.map((v) => `node-${v}`);
    case "pin": return [`pin-${reply.right}`];
    case "parts": return done.list.map((v, i) => `part-${i}-${v}`);
    case "reading": return reply.mode === "type" ? ["entry"] : done.list.map((i) => `choice-${i}`);
    case "trial": return ["side-0", "run", `side-${reply.want}`];
    case "plot": return done.list.map((v, i) => `spot-${i}-${v}`);
    case "mark": { const from = start.list[0] ?? reply.from, steps = (done.list[0] - from) / reply.by, tens = reply.look === "seats" ? Math.floor(steps / 10) : 0; return [...n(tens, "row-on"), ...n(steps - tens * 10, "on")]; }
    case "clock": { let left = (done.list[0] - start.list[0] + 720) % 720; return [...reply.steps].sort((a, b) => b - a).flatMap((by) => { const k = Math.floor(left / by); left -= k * by; return n(k, `on-${by}`); }); }
    case "share": return [...done.list.flatMap((v, i) => [...(!reply.plates && i ? ["new-group"] : []), ...n(v, `plate-${i}`)]), ...type()];
    case "array": return reply.goal === "turn" ? ["turn", ...type()] : [0, 1].flatMap((i) => { const d = done.list[i] - start.list[i]; return n(Math.abs(d), `${i ? "cols" : "rows"}-${d > 0 ? "more" : "less"}`); }).concat(type());
    case "chart": return done.list.flatMap((v, i) => [...n(Math.floor(v), `more-${i}`), ...n(v % 1 ? 1 : 0, `half-${i}`)]);
    case "deal": return [...dealt(reply).taps, ...type()];
    case "cut": return [...start.list.filter((v) => !done.list.includes(v)), ...done.list.filter((v) => !start.list.includes(v))].map((v) => `cut-${v}`);
    case "paint": return done.list.flatMap((v, i) => n(v, `square-${i}`));
    case "dots": return done.list.filter((d) => !reply.begin.includes(d)).map((d) => `dot-${d}`);
    case "edges": return done.list.map((i) => `edge-${i}`);
    case "turn": return n((4 - start.list[0]) % 4, "turn");
    case "pairs": return [...n(done.list[0], "pair"), `say-${done.held}`];
    case "frames": return [...n(done.list[0], "one-more"), ...type()];
    case "fill": return [...n(done.list[0], "pour"), ...type()];
    case "blocks": {
      const places = span(reply.start.length), ones = places.length - 1;
      if (reply.goal === "build") return places.flatMap((p) => n(done.list[p], `add-${p}-more`));
      if (reply.goal === "other") return [exampleOf(reply).tap];
      const now = [...reply.start], taps: string[] = [];
      if (reply.goal === "trade") { for (let p = ones; p > 0; p -= 1) while (now[p] >= 10) { now[p] -= 10; now[p - 1] += 1; taps.push(`trade-${p}`); } return [...taps, ...type()]; }
      const take = reply.take!, open = (p: number) => { if (now[p] < 1) open(p - 1); now[p] -= 1; now[p + 1] += 10; taps.push(`open-${p}`); };
      for (let p = ones; p >= 0; p -= 1) { if (now[p] < take[p]) open(p - 1); now[p] -= take[p]; taps.push(...n(take[p], `take-${p}`)); }
      return [...taps, ...type()];
    }
  }
}

/** "Let's do it together": the first part of the work, with enough left that the answer is the child's. */
export function walkOf(reply: Reply): string[] {
  const taps = tapsFor(reply), isKey = (tap: string) => tap.startsWith("key-") || tap.startsWith("box-");
  switch (reply.type) {
    case "hop": case "frames": case "fill": case "share": case "deal": return taps.filter((tap) => !isKey(tap));
    case "order": case "plot": return taps.slice(0, -2);
    // Half of the way; the rest is for the child to find.
    case "route": return taps.slice(0, Math.floor(taps.length / 2));
    // The test again; what it shows is for the child to say.
    case "reading": return ["reread", "strategy"];
    case "trial": return taps.slice(0, -1);
    // The long hand nearly there; the last little steps are the child's.
    case "clock": return taps.filter((tap) => tap === `on-${Math.max(...reply.steps)}`).slice(0, reply.steps.length > 1 ? undefined : -1);
    case "write": {
      // The first line, unless it holds the answer.
      const first = reply.lines[0].split("□").length - 1, answer = reply.want[reply.want.length - 1];
      if (reply.lines.length < 2 || !first || reply.single || reply.want.slice(0, first).includes(answer)) return [];
      const next = taps.indexOf(`box-${first}`);
      return next < 0 ? [] : taps.slice(0, next);
    }
    case "pay": return taps.slice(0, -1);
    case "blocks": {
      const work = taps.filter((tap) => !isKey(tap));
      // With a number to write after it, all the block work can be shared. Without one, the last column is the child's.
      return work.length < taps.length ? work : work.filter((tap) => tap !== work[work.length - 1]);
    }
    case "column": {
      // Up to the first trade, and the digit that goes with it.
      const cells = cellsOf(reply), trade = cells.findIndex((c) => c.top && c.want), stop = trade < 0 ? 0 : reply.op !== "−" ? trade : cells.findIndex((c, i) => i > trade && !c.top);
      const left = cells.slice(stop + 1).filter((c) => !c.top).length;
      if (!left) return [];
      let count = 0;
      for (let i = 0, at = 0; i <= stop; i += 1) { const { want } = cells[i], [room, onward] = roomIn(reply, i); if (!want) continue; count += (at === i ? 0 : 1) + want.length; at = onward && want.length >= room ? i + 1 : i; }
      return taps.slice(0, count);
    }
    default: return [];
  }
}
