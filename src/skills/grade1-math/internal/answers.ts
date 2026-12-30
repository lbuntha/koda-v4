import type { Question, Reply } from "./question";

/*
 * How each way of answering works, with nothing drawn: where it starts, when it is right, and
 * what Koda's own example does. `Made` is what the child has done so far.
 */
export interface Made {
  /** `type`: the digits. */
  text: string;
  /** `build`: how many. `clock`: the minutes. */
  count: number;
  /** `order`: the cards placed, in turn. `all`: the ones chosen. `pay`: the notes put down. `graph`: the height of each row. `pattern`: the pictures put in, in turn. `fix`: the whole row. `sort`: the box of each card, or -1. */
  list: number[];
  /** `sort`: the card picked up. `fix`: the place picked out, or -1. */
  held: number;
  /** `pay`: the first way, once it is found. */
  first?: number[];
}
const nothing: Made = { text: "", count: 0, list: [], held: 0 };

export function startOf(reply: Reply): Made {
  switch (reply.type) {
    case "build": return { ...nothing, count: reply.begin };
    case "clock": return { ...nothing, count: reply.begin };
    case "graph": return { ...nothing, list: reply.begin };
    case "fix": return { ...nothing, list: reply.row.map((name) => reply.from.indexOf(name)), held: -1 };
    case "sort": return { ...nothing, list: reply.cards.map(() => -1) };
    default: return nothing;
  }
}

const total = (list: number[]) => list.reduce((a, b) => a + b, 0);
const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const sorted = (list: number[]) => [...list].sort((a, b) => a - b);
/** The same amount of money or the same two numbers, however they lie. */
export const sameWay = (a: number[], b: number[]) => same(sorted(a), sorted(b));

export type Verdict = "right" | "wrong" | "half" | "same";
export function judge(reply: Reply, made: Made): Verdict {
  const ok = (yes: boolean): Verdict => (yes ? "right" : "wrong");
  switch (reply.type) {
    case "choose": return "wrong";
    case "type": return ok(made.text !== "" && Number(made.text) === reply.want);
    case "build": case "clock": return ok(made.count === reply.want);
    case "order": return ok(same(made.list, reply.cards.map((_, i) => i)));
    case "sort": return ok(made.list.every((bin, i) => bin === reply.cards[i].bin));
    case "all": return ok(same(sorted(made.list), sorted(reply.right)));
    case "graph": case "pattern": case "fix": return ok(same(made.list, reply.want));
    case "pay": {
      if (total(made.list) !== reply.want || (reply.count && made.list.length !== reply.count)) return "wrong";
      if (reply.ways === 1) return "right";
      if (!made.first) return "half";
      return sameWay(made.first, made.list) ? "same" : "right";
    }
  }
}

/** Is there anything to check yet? */
export function ready(reply: Reply, made: Made): boolean {
  switch (reply.type) {
    case "type": return made.text !== "";
    case "order": return made.list.length === reply.cards.length;
    case "pattern": return made.list.length === reply.want.length;
    // Something has been changed, and nothing is still picked out.
    case "fix": return made.held < 0 && !same(made.list, startOf(reply).list);
    case "sort": return made.list.every((bin) => bin >= 0);
    case "all": case "pay": return made.list.length > 0;
    default: return true;
  }
}

/** What the learning log keeps. */
export function givenAs(reply: Reply, made: Made): string {
  switch (reply.type) {
    case "type": return made.text;
    case "build": case "clock": return String(made.count);
    default: return made.list.join(", ");
  }
}

/** Every way to make an amount from the notes or cards, the fewest first. */
export function waysToPay({ want, from, count }: Extract<Reply, { type: "pay" }>): number[][] {
  const found: number[][] = [];
  const add = (left: number, at: number, used: number[]) => {
    if (left === 0) { if (!count || used.length === count) found.push(used); return; }
    if (at < 0 || used.length >= (count ?? 10)) return;
    for (let i = at; i >= 0; i -= 1) if (from[i] <= left) add(left - from[i], i, [...used, from[i]]);
  };
  add(want, from.length - 1, []);
  return found.sort((a, b) => a.length - b.length);
}

const LAST = (list: number[]) => list[list.length - 1];
/** Koda's example: what is there one tap before the end, the tap, and what is there after it. */
export function exampleOf(q: Question): { before: Made; tap: string; after: Made } {
  const { reply } = q, start = startOf(reply);
  switch (reply.type) {
    case "choose": return { before: start, tap: `choice-${reply.right}`, after: start };
    case "type": { const text = String(reply.want); return { before: { ...start, text: text.slice(0, -1) }, tap: `key-${LAST([...text].map(Number))}`, after: { ...start, text } }; }
    case "build": return { before: { ...start, count: reply.want + (reply.take ? 1 : -1) }, tap: reply.take ? `thing-${reply.want}` : "add", after: { ...start, count: reply.want } };
    case "clock": return { before: { ...start, count: reply.want - 30 }, tap: "half", after: { ...start, count: reply.want } };
    case "order": { const list = reply.cards.map((_, i) => i); return { before: { ...start, list: list.slice(0, -1) }, tap: `card-${LAST(list)}`, after: { ...start, list } }; }
    case "sort": {
      const list = reply.cards.map((c) => c.bin), at = list.length - 1;
      return { before: { ...start, list: [...list.slice(0, at), -1], held: at }, tap: `bin-${list[at]}`, after: { ...start, list, held: -1 } };
    }
    case "pattern": return { before: { ...start, list: reply.want.slice(0, -1) }, tap: `put-${LAST(reply.want)}`, after: { ...start, list: reply.want } };
    case "fix": {
      const at = reply.want.findIndex((v, i) => reply.from[v] !== reply.row[i]);
      return { before: { ...start, held: at }, tap: `put-${reply.want[at]}`, after: { ...start, list: reply.want } };
    }
    case "all": return { before: { ...start, list: reply.right.slice(0, -1) }, tap: `card-${LAST(reply.right)}`, after: { ...start, list: reply.right } };
    case "graph": {
      const at = Math.max(0, reply.want.findIndex((n, i) => n > reply.begin[i]));
      return { before: { ...start, list: reply.want.map((n, i) => (i === at ? n - 1 : n)) }, tap: `more-${at}`, after: { ...start, list: reply.want } };
    }
    case "pay": {
      const ways = waysToPay(reply), way = LAST(ways.map((_, i) => i)) > 0 && reply.ways === 2 ? ways[1] : ways[0], first = reply.ways === 2 ? ways[0] : undefined;
      return { before: { ...start, list: way.slice(0, -1), first }, tap: `money-${LAST(way)}`, after: { ...start, list: way, first } };
    }
  }
}

/* Each move gives what is there now, or null when it cannot be done. */
export const MOVES = {
  digit: (d: string) => (m: Made): Made | null => (m.text.length >= 3 ? null : { ...m, text: m.text === "0" ? d : m.text + d }),
  rubOut: (m: Made): Made | null => (m.text ? { ...m, text: m.text.slice(0, -1) } : null),
  /** Up to 20, and never below none. */
  count: (by: number) => (m: Made): Made | null => (m.count + by < 0 || m.count + by > 20 ? null : { ...m, count: m.count + by }),
  minutes: (by: number) => (m: Made): Made => ({ ...m, count: ((m.count + by - 60 + 720) % 720) + 60 }),
  place: (card: number) => (m: Made): Made | null => (m.list.includes(card) ? null : { ...m, list: [...m.list, card] }),
  unplace: (card: number) => (m: Made): Made => ({ ...m, list: m.list.filter((c) => c !== card) }),
  toggle: (card: number) => (m: Made): Made => (m.list.includes(card) ? MOVES.unplace(card)(m) : { ...m, list: [...m.list, card] }),
  hold: (card: number) => (m: Made): Made => ({ ...m, held: card, list: m.list.map((b, i) => (i === card ? -1 : b)) }),
  drop: (bin: number) => (m: Made): Made | null => {
    if (m.held < 0) return null;
    const list = m.list.map((b, i) => (i === m.held ? bin : b));
    return { ...m, list, held: list.indexOf(-1) };
  },
  putDown: (value: number, most: number) => (m: Made): Made | null => (m.list.length >= most ? null : { ...m, list: [...m.list, value] }),
  pickUp: (at: number) => (m: Made): Made => ({ ...m, list: m.list.filter((_, i) => i !== at) }),
  /** Pick a place out, or let it go. `row` is the work as Koda left it: one mistake wants one change, so an earlier try is undone. */
  single: (at: number, row: number[]) => (m: Made): Made => ({ ...m, list: row, held: m.held === at ? -1 : at }),
  swap: (value: number) => (m: Made): Made | null => (m.held < 0 ? null : { ...m, list: m.list.map((v, i) => (i === m.held ? value : v)), held: -1 }),
  bar: (row: number, by: number) => (m: Made): Made | null => {
    const next = m.list[row] + by;
    return next < 0 || next > 7 ? null : { ...m, list: m.list.map((n, i) => (i === row ? next : n)) };
  },
};
