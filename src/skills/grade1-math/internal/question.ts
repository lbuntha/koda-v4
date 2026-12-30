import type { RoundQuestion } from "../../kit";
import { nextId, type Mixer, type PatternPlace } from "../../kit/early";

/*
 * What every Grade 1 question outside Tens and Ones is made of: a line, a picture above, and a
 * way to answer. A lesson is a maker that returns one of these; nothing here is drawn.
 */

/** A sentence from `../locales`, by its key. */
export interface Line { key: string; vars?: Record<string, string | number> }

export type Paint = "red" | "blue" | "green" | "purple";
export type ShapeName = "triangle" | "square" | "rectangle" | "circle" | "pentagon" | "hexagon" | "half" | "slope" | "house" | "cone";
export interface Token { shape: ShapeName; paint: Paint; turn?: number }
/** How a shape is cut. The `bad` ones have unequal parts. */
export type Cut = "none" | "half-v" | "half-h" | "half-d" | "bad-half" | "thirds" | "cross" | "strips" | "x" | "bad-strips" | "bad-cross";
export interface Row { name: string; count: number }

export type Art =
  /** Big maths writing: a number, an equation or a time. `off` is crossed out. */
  | { is: "text"; text: string; off?: boolean }
  /** Words from the catalog. */
  | { is: "words"; line: Line }
  | { is: "picture"; name: string }
  /** Groups of things, each in its own box; `out` of the last are crossed out. */
  | { is: "groups"; groups: Row[]; out?: number }
  | { is: "scatter"; things: string[]; seed: number }
  /** Two rows, matched one to one. */
  | { is: "rows"; rows: [Row, Row] }
  | { is: "cover"; name: string; shown: number; all: number }
  /** One or more numbers in trays of ten and loose ones. */
  | { is: "model"; numbers: number[]; named?: boolean }
  /** Ten frames: `first` of one colour, then `then` of another. */
  | { is: "frames"; first: number; then: number }
  | { is: "line"; from: number; to: number; marks: number[]; by?: number; hops?: number }
  | { is: "chart"; hide: number }
  | { is: "bars"; bars: { length: number; paint: Paint; from?: number }[] }
  /** A pencil measured with blocks. */
  | { is: "units"; length: number; fault?: "gap" | "overlap" }
  | { is: "ruler"; length: number }
  /** Two ribbons beside the same string. */
  | { is: "string"; string: number; ribbons: [number, number] }
  | { is: "letter"; at: 0 | 1 }
  | { is: "balance"; left: string; right: string; down: "left" | "right" }
  | { is: "jars"; cups: [number, number] }
  | { is: "clock"; minutes: number }
  | { is: "moment"; name: string; line: Line }
  | { is: "calendar"; first: number; mark: number }
  | { is: "notes"; notes: number[] }
  /** A purse, and things with their prices. */
  | { is: "shop"; have?: number; items: { name: string; price: number }[] }
  | { is: "shapes"; shapes: Token[] }
  | { is: "tower"; solids: string[] }
  | { is: "parts"; shape: "circle" | "square" | "rectangle"; cut: Cut; paint: Paint; shaded?: number }
  | { is: "pattern"; places: PatternPlace[]; beat?: number }
  | { is: "venn"; paint: Paint; shape: ShapeName }
  | { is: "tally"; count: number }
  | { is: "graph"; rows: Row[] }
  | { is: "change"; from: string; to: string };

export type Reply =
  /** Tap one. The first option is right; `keep` leaves them in this order when the place matters. */
  | { type: "choose"; options: Art[]; right: number; keep?: boolean; wide?: boolean }
  /** Type a number into the box in `sum`, written □. */
  | { type: "type"; want: number; sum: string }
  /** Put things in, or take them out, until it is right. `beside` is the row to match. */
  | { type: "build"; name: string; begin: number; want: number; take?: boolean; beside?: Row[]; sum: string }
  /** Tap the cards into order. `cards` are in the right order; `shown` is how they lie. */
  | { type: "order"; cards: Art[]; shown: number[] }
  | { type: "sort"; bins: { line: Line; picture?: string }[]; cards: { art: Art; bin: number }[] }
  /** Find every one that fits. */
  | { type: "all"; cards: Art[]; right: number[] }
  /** Make an amount from notes or number cards; `ways` two asks for a second one. */
  | { type: "pay"; want: number; from: number[]; ways: 1 | 2; count?: number; look: "notes" | "cards" }
  | { type: "clock"; begin: number; want: number }
  | { type: "graph"; names: string[]; begin: number[]; want: number[] }
  /** Keep a pattern going: `want` says which of `from` goes in each empty place. */
  | { type: "pattern"; row: string[]; beat: number; from: string[]; want: number[] }
  /** Koda's own work with one mistake in it: find it and put it right. */
  | { type: "fix"; row: string[]; beat: number; from: string[]; want: number[] };

export interface Draft {
  /** When it is not the lesson's own `ask`. */
  ask?: Line;
  /** What Koda says, when that is not what is written: a number to hear. */
  spoken?: Line;
  art?: Art;
  reply: Reply;
}

export interface Question extends RoundQuestion, Draft {
  mode: string;
  ask: Line;
}

/** `step` is 1 to 3: how hard this question should be. */
export interface Tools {
  step: 1 | 2 | 3;
  /** A whole number between the two. */
  pick(lo: number, hi: number): number;
  one<T>(items: readonly T[]): T;
  /** Some of them, in a random order. */
  some<T>(items: readonly T[], count: number): T[];
  /** The list for this step. */
  by<T>(...steps: [T, T, T]): T;
}
export type Maker = (tools: Tools) => Draft;
export type Unit = Record<string, Maker>;

/* ---- the few shapes most drafts take */

export const text = (value: string | number, off?: boolean): Art => ({ is: "text", text: String(value), ...(off ? { off } : {}) });
export const words = (key: string, vars?: Line["vars"]): Art => ({ is: "words", line: { key, ...(vars ? { vars } : {}) } });
export const picture = (name: string): Art => ({ is: "picture", name });
export const type = (want: number, sum = "□"): Reply => ({ type: "type", want, sum });
/** The right one first, then the others. */
export const choose = (right: Art, ...others: Art[]): Reply => ({ type: "choose", options: [right, ...others], right: 0 });
/** One above another, for pictures or sentences that need the width. */
export const wide = (reply: Reply): Reply => ({ ...reply, wide: true }) as Reply;
/** One of a row whose order means something. */
export const inPlace = (options: Art[], right: number): Reply => ({ type: "choose", options, right, keep: true });
export const order = (cards: Art[]): Reply => ({ type: "order", cards, shown: [] });

export const FOODS = ["apple", "mango", "banana", "orange", "egg", "cake", "fish", "bread"] as const;
export const ANIMALS = ["duck", "frog", "bird", "cat", "dog", "rabbit", "chick", "pig", "hen"] as const;

export function toolsFor(step: 1 | 2 | 3, mix: Mixer): Tools {
  const pick = (lo: number, hi: number) => lo + Math.floor(mix.random() * (hi - lo + 1));
  return {
    step,
    pick,
    one: (items) => items[pick(0, items.length - 1)],
    some: (items, count) => mix.shuffle(items).slice(0, count),
    by: (...steps) => steps[step - 1],
  };
}

export function expectedOf(reply: Reply): string {
  switch (reply.type) {
    case "choose": return nameOf(reply.options[reply.right]);
    case "type": case "build": return String(reply.want);
    case "order": return reply.cards.map(nameOf).join(", ");
    case "sort": return reply.cards.map((c) => `${nameOf(c.art)}:${c.bin}`).join(", ");
    case "all": return reply.right.join(", ");
    case "pay": return `${reply.want}${reply.ways === 2 ? ", two ways" : ""}`;
    case "clock": return timeText(reply.want);
    case "graph": return reply.want.join(", ");
    case "pattern": case "fix": return reply.want.map((i) => reply.from[i]).join(", ");
  }
}

/** A short stable name for the learning log. */
export function nameOf(art: Art): string {
  if (art.is === "text") return art.text;
  if (art.is === "words") return [art.line.key, ...Object.values(art.line.vars ?? {})].join(" ");
  if (art.is === "picture") return art.name;
  if (art.is === "clock") return timeText(art.minutes);
  const { is, ...rest } = art;
  return `${is} ${JSON.stringify(rest).replace(/["{}[\]]/g, "")}`;
}

/** 3:30 for 210 minutes, on a twelve-hour clock. */
export const timeText = (minutes: number): string => `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, "0")}`;

/** What is on the board, whatever is said about it and whatever order the cards lie in. */
export const boardOf = ({ art, reply }: Draft): string => JSON.stringify([art, expectedOf(reply), "sum" in reply && reply.sum, "row" in reply && reply.row]);
/** What makes two questions the same one to a child. */
export const signature = (d: Draft): string => JSON.stringify([d.ask, d.spoken, boardOf(d)]);

/** A draft made ready: mixed up, named and numbered. */
export function finish(mode: string, draft: Draft, mix: Mixer): Question {
  let { reply } = draft;
  if (reply.type === "choose" && !reply.keep) {
    const right = reply.options[reply.right];
    const options = mix.shuffle(reply.options);
    reply = { ...reply, options, right: options.indexOf(right) };
  }
  if (reply.type === "order") {
    const places = reply.cards.map((_, i) => i);
    let shown = mix.shuffle(places);
    // Never lying in the right order already.
    if (shown.every((v, i) => v === i)) shown = [...shown.slice(1), shown[0]];
    reply = { ...reply, shown };
  }
  if (reply.type === "sort") reply = { ...reply, cards: mix.shuffle(reply.cards) };
  return { id: nextId(mode), taskKind: `g1_${mode}`, expected: expectedOf(reply), ...draft, ask: draft.ask ?? { key: `ask.${mode}` }, mode, reply };
}

export interface Setup { mode?: string; modes?: string[]; practice?: boolean; questionsPerRound?: number }
/** A lesson's settings: authored under `question`, or flat from the activity's defaults. */
export interface Params extends Setup { question?: Setup }
export const setupOf = (params: Params): Setup => ({ ...params, ...params.question });
