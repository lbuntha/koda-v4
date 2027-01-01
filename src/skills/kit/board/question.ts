import type { RoundQuestion } from "..";
import { nextId, type Mixer } from "../early";
import type { Paint, Parts, Token } from "../early/drawn/shapes";
import type { MapLabel, MapName, Spot } from "./maps";
import type { Plan, Trip } from "./maps/streets";

/*
 * What every question on the work board is made of, in any grade: a line, a picture above, and
 * a way to answer. A lesson is a maker that returns one of these; nothing here is drawn.
 */

/** A sentence from the skill's own locales, by its key. */
export interface Line { key: string; vars?: Record<string, string | number> }
/** How many of each block, the biggest kind first: hundreds, tens and ones, or thousands as well. */
export type Places = number[];
export type PolyName = "triangle" | "right-triangle" | "square" | "rectangle" | "trapezoid" | "lean" | "kite" | "pentagon" | "hexagon" | "house";
export type Point = [x: number, y: number];
/** How a chart shows its counts. */
export type Look = "pictures" | "tally" | "bars";
/** A thing with a number or a word under it. */
export interface Card { name?: string; label?: string; line?: Line }

/** One box of a report: as it stands, looked up, or a picture. */
export type Cell = string | Line | { pic: string };
/** One side of an experiment. */
export type Scene =
  | { is: "roll"; ground: "smooth" | "mat" | "grass" | "sand"; blue?: boolean }
  /** Pushes from the left and from the right. */
  | { is: "push"; left: number; right: number }
  | { is: "lift"; name: string }
  /** The two ends that face each other. */
  | { is: "poles"; left: "N" | "S"; right: "N" | "S" }
  | { is: "clips"; gap: number; sheet?: boolean }
  | { is: "glass"; grain: "salt" | "sugar" | "sand" | "pebbles"; melts: boolean }
  | { is: "dish"; wide?: boolean; lid?: boolean; sky?: "sun" | "shade" }
  /** How far along to the wall the ball is, from 0 to 1. */
  | { is: "shadow"; at: number }
  | { is: "string"; long?: boolean; loose?: boolean; thick?: boolean }
  | { is: "signal"; by: "light" | "bell" }
  | { is: "noise"; cover: number }
  | { is: "pond"; from: number; state: "well" | "bare" | "dry" | "dirty" | "fished" }
  /** From one maker to the next, and how many of each there are; `off` have stopped. */
  | { is: "supply"; steps: { name: string; have: number; off?: number }[] }
  | { is: "slope"; steep?: boolean; heavy?: boolean; cover?: string; soil?: boolean }
  /** 0 is no wall. */
  | { is: "wall"; high: number }
  | { is: "bridge"; folded?: boolean; layers?: number; near?: boolean; blue?: boolean };

export type Art =
  /** One or two street plans, side by side, each with a way drawn on it. */
  | { is: "streets"; maps: { title?: Line; plan: Plan; path?: number[] }[] }
  /** A real map with names, and a journey. */
  | { is: "atlas"; map: MapName; labels?: MapLabel[]; path?: Spot[]; halves?: boolean }
  /** A table in plain words. */
  | { is: "report"; title?: Line; head?: Cell[]; rows: Cell[][] }
  /** Carts on one ruler, and where each began. */
  | { is: "race"; rows: { from: number; to: number }[]; max: number }
  | { is: "columns"; counts: number[]; max: number; by: number; unit: Line; foot?: Line }
  | { is: "ranges"; rows: { label: Line; from: number; to: number }[]; max: number; by: number; unit: Line }
  | { is: "heights"; counts: number[]; max: number; by: number }
  /** Arrows from one to the next; one without a name is a ?. */
  | { is: "chains"; title?: Line; rows: { name?: string; line?: Line }[][] }
  /** Layers of rock, the top one first. */
  | { is: "beds"; letters: string[] }
  | { is: "thermometer"; at: number; max: number }
  /** Big maths writing. `off` is crossed out. */
  | { is: "text"; text: string; off?: boolean }
  | { is: "words"; line: Line }
  /** A number in words, or in Khmer digits. */
  | { is: "numeral"; n: number; as: "words" | "khmer"; riel?: boolean }
  | { is: "picture"; name: string }
  /** Things in a row with their numbers, and a sign between each two. */
  | { is: "cards"; cards: Card[]; signs?: string[] }
  | { is: "blocks"; sets: Places[] }
  /** Ten frames: `first` of one colour, then `then` of another. */
  | { is: "frames"; first: number; then: number }
  /** A number line. Only the numbers in `named` are written; `ask` is where the ? goes. */
  | { is: "line"; from: number; to: number; by: number; named: number[]; marks?: number[]; ask?: number[]; /** One whole is this many steps: the names are fractions. */ whole?: number; /** Write 1990, not 1,990. */ years?: boolean }
  | { is: "groups"; name: string; counts: number[] }
  | { is: "array"; name: string; rows: number; cols: number; split?: number }
  /** A whole over its parts; the one without a number is a ?. */
  | { is: "whole"; whole: number; part: number }
  /** Two bars from the same edge: which has more, and by how much. */
  | { is: "gap"; rows: [Card & { n: number }, Card & { n: number }] }
  | { is: "notes"; notes: number[] }
  /** What is in the purse, and what is bought. */
  | { is: "bill"; have?: number; /** It was handed over: the child is the seller. */ paid?: boolean; items: { name: string; price: number }[] }
  | { is: "sum"; a: number; b: number; op: "+" | "−" | "×"; shift?: number }
  | { is: "dial"; kg: number; max: number }
  /** Water in a jug, in half litres. */
  | { is: "jug"; halves: number; max: number }
  | { is: "both"; kg: number; halves: number }
  | { is: "clock"; minutes: number; hourAt?: number }
  | { is: "clocks"; from: number; to: number }
  | { is: "calendar"; first: number; days: number; mark?: number; tail?: boolean }
  /** Ribbons lying on a ruler. */
  | { is: "tape"; ribbons: { from: number; length: number; paint: Paint }[]; ruler: boolean }
  | { is: "poly"; name: PolyName; paint: Paint; turn?: number }
  | ({ is: "parts" } & Parts)
  /** Squares side by side; `edge` draws the outside line. */
  | { is: "grids"; sizes: [cols: number, rows: number][]; bite?: number; edge?: boolean }
  /** Tiles laid on a sheet, right or with a fault. */
  | { is: "tiles"; cols: number; rows: number; fault?: "gap" | "overlap" }
  | { is: "chart"; names: string[]; counts: number[]; each: number; look: Look }
  /** Two columns: a picture and its number. */
  | { is: "table"; names: string[]; counts: number[] }
  /** A shop's bill: what was bought, what it came to, and the change. */
  | { is: "receipt"; items: { name: string; price: number }[]; total: number; paid?: number; change?: number }
  /** Sentences to put together. */
  | { is: "clues"; lines: Line[] }
  /** Bars of the same length, one under another, cut into equal parts; some of them coloured. */
  | { is: "strips"; rows: { parts: number; shaded: number; label?: string }[] }
  /** One bar in parts, for a story. `total` goes over the whole of it. */
  | { is: "model"; parts: { size: number; label: string }[]; total?: string }
  /** A shape by its corners. `labels` are the sides' lengths, in turn; `line` is one line to look at; `right` marks a square corner. */
  | { is: "figure"; points: Point[]; labels?: string[]; line?: [Point, Point]; right?: number; open?: boolean; paint?: Paint }
  /** Flat shapes that may fold into a solid. */
  | { is: "net"; of: "cylinder" | "cone" | "pyramid" | "box" }
  | { is: "net"; cells: Point[] }
  /** Shapes in a row, with a ? where one is missing; or loose in a bag. */
  | { is: "shapes"; tokens: (Token | "?")[]; bag?: boolean }
  /** Buses down the side, places along the top, minutes after midnight in the boxes. */
  | { is: "timetable"; stops: Line[]; times: number[][]; find?: Line }
  /** A scale or a jug with small units. Only the numbers in `named` are written. */
  | { is: "gauge"; look: "scale" | "jug" | "rain"; at: number; max: number; by: number; named: number[] }
  /** The votes of two or three classes, one under another. */
  | { is: "tallies"; names: string[]; sets: number[][] }
  | { is: "scatter"; things: string[]; seed: number }
  /** "Mangoes have more votes than eggs", with pictures for the names. */
  | { is: "claim"; chart: Extract<Art, { is: "chart" }>; a: string; b: string; line: Line };

/** Reading and writing share a closed companion question. Prose never enters the scorer. */
export interface ReadingCard {
  mode: "pick" | "pin" | "order" | "many" | "type";
  page: string;
  lead?: string;
  answer: string[];
  options: string[];
  alternatives?: string[];
  image?: string;
  diagram?: string[];
  write?: string;
  checks?: string[];
  plan?: string[];
  joinParts?: boolean;
  anchor?: boolean;
}
export type Reply =
  /** Draw a way along the streets. */
  | ({ type: "route" } & Trip)
  /** Tap one of the places on a real map. */
  | { type: "pin"; map: MapName; pins: Spot[]; right: number; find: Line; halves?: boolean; labels?: MapLabel[] }
  | ({ type: "reading"; ref: string; exactCase?: boolean } & ReadingCard)
  /** Guess, test three times, then say what it shows: one side, the other, or 2 for neither. A result in words is a key. */
  | { type: "trial"; sides: { label: Line; scene: Scene; results: (number | string)[] }[]; unit?: Line; same: Line; want: 0 | 1 | 2 }
  /** A point for each time, on a grid. `rows` is how many steps of `by` there are. */
  | { type: "plot"; want: number[]; by: number; rows: number; up: Line; along: Line }
  /** Type into the boxes, written □. `verdict` asks as well whether Koda is right. */
  | { type: "write"; lines: string[]; want: string[]; slip?: string[]; khmer?: boolean; verdict?: boolean; unit?: string;
      /** One digit to a box. */ single?: boolean;
      /** What each line is about. */ labels?: Line[];
      /** Write 3000 as 3,000. */ comma?: boolean }
  /** Look at it, guess, and only then read it. */
  | { type: "guess"; options: number[]; kg: number; max: number }
  /** A sum in columns, with a little box over each column that changes. */
  | { type: "column"; a: number; b: number; op: "+" | "−" | "×" }
  /** Put word tiles in a row; some are not needed. */
  | { type: "tiles"; n: number; tiles: string[]; want: string[] }
  /** Tap one. The first option is right; `keep` leaves them in this order when the place matters. */
  | { type: "choose"; options: Art[]; right: number; keep?: boolean; wide?: boolean }
  /** Tap the cards into order. `cards` are in the right order; `shown` is how they lie. */
  | { type: "order"; cards: Art[]; shown: number[] }
  | { type: "sort"; bins: Line[]; cards: { art: Art; bin: number }[] }
  | { type: "pay"; want: number; from: number[]; ways: number }
  /** Pick `count` things: together exactly `exact`, or no more than `most`. */
  | { type: "pick"; items: { name?: string; label: string; value: number }[]; count: number; exact?: number; most?: number }
  /** Blocks on a mat. `goal` is where they should end up. */
  | { type: "blocks"; goal: "build" | "trade" | "other" | "take"; start: Places; n: number; take?: Places; total?: number }
  /** Put the flag on a tick, or draw to it. */
  | { type: "mark"; from: number; to: number; by: number; named: number[]; want: number; look: "line" | "ruler" | "seats" | "strip"; whole?: number; years?: boolean }
  /** Make something from parts: one choice in each row. A row without `right` is the child's own, and any choice will do. */
  | { type: "parts"; rows: { about?: Line; options: Line[]; right?: number }[]; /** The child's own writing: shown as one text, with these to check it by. */ checks?: Line[] }
  /** Jump along a line, then write a number. */
  | { type: "hop"; start: number; from: number; to: number; hop: number; hops: number; line: string; want: number }
  | { type: "clock"; begin: number; want: number; steps: number[] }
  /** Things to deal out: onto `plates` plates, or into as many groups of `each` as it takes. */
  | { type: "share"; name: string; things: number; each: number; plates?: number; total?: number }
  /** Rows and columns: make `rows` by `cols`, turn it, or make another with the same number of squares. */
  | { type: "array"; name?: string; goal: "make" | "turn" | "same"; begin: [number, number]; want: [number, number]; total?: number }
  | { type: "chart"; names: string[]; want: number[]; each: number; look: Look; /** Half a picture can be used. */ half?: boolean }
  /** Cut a strip so its parts are equal. */
  | { type: "cut"; width: number; parts: number; look: Paint; /** Cuts that are there already. */ begin?: number[] }
  /** Colour squares, the same number of each colour. */
  | { type: "paint"; cols: number; rows: number; colours: number; each: number }
  /** Join dots into a shape with four sides. `begin` is the first side, already drawn. */
  | { type: "dots"; begin: number[]; /** Dots along each side of the board. */ board?: number; /** A triangle with a square corner and these two sides. */ legs?: [number, number] }
  /** Deal blocks to `by` trays, opening what will not share, then write how many each, and what is left. */
  | { type: "deal"; start: Places; by: number; rest: boolean }
  /** Tap every edge you would walk round. */
  | { type: "edges"; cols: number; rows: number; bite: number }
  | { type: "turn"; puzzle: number; begin: number }
  /** Pair things up, then say odd or even. */
  | { type: "pairs"; name: string; n: number }
  /** Counters on two ten frames: move some over to fill the ten, or take some away. */
  | { type: "frames"; a: number; b: number; op: "+" | "−" }
  /** Pour cups into a bottle until it is full. */
  | { type: "fill"; cups: number; litres: number };

export interface Draft {
  /** When it is not the lesson's own `ask`. */
  ask?: Line;
  art?: Art;
  reply: Reply;
}
export interface Question extends RoundQuestion, Draft {
  mode: string;
  ask: Line;
  /** Koda did it, with a mistake to put right. */
  slip?: boolean;
  /** Koda's own example. */
  demo?: boolean;
}

export interface Tools {
  /** 1 to 5: a first success, one small change, Koda's mistake, one more, and somewhere new. */
  step: number;
  /** How big the numbers are: 0 to 2. */
  size: 0 | 1 | 2;
  /** The last one: a new setting. */
  last: boolean;
  /** A whole number between the two. */
  pick(lo: number, hi: number): number;
  one<T>(items: readonly T[]): T;
  /** Some of them, in a random order. */
  some<T>(items: readonly T[], count: number): T[];
  /** The one for this size. */
  by<T>(...sizes: [T, T, T]): T;
}
export type Maker = (tools: Tools) => Draft;
export type Unit = Record<string, Maker>;

export function toolsFor(step: number, size: 0 | 1 | 2, mix: Pick<Mixer, "random" | "shuffle">): Tools {
  const pick = (lo: number, hi: number) => lo + Math.floor(mix.random() * (hi - lo + 1));
  return { step, size, last: step === 5, pick, one: (items) => items[pick(0, items.length - 1)], some: (items, count) => mix.shuffle(items).slice(0, count), by: (...sizes) => sizes[size] };
}

/* ---- the few shapes most drafts take */

export const text = (value: string | number, off?: boolean): Art => ({ is: "text", text: String(value), ...(off ? { off } : {}) });
export const words = (key: string, vars?: Line["vars"]): Art => ({ is: "words", line: { key, ...(vars ? { vars } : {}) } });
export const picture = (name: string): Art => ({ is: "picture", name });
/** One line with one or more boxes; the numbers that go in them, in turn. */
export const write = (line: string | string[], want: number | number[], more: Partial<Extract<Reply, { type: "write" }>> = {}): Reply => ({ type: "write", lines: [line].flat(), want: [want].flat().map(String), ...more });
/** The right one first, then the others. */
export const choose = (right: Art, ...others: Art[]): Reply => ({ type: "choose", options: [right, ...others], right: 0 });
/** One above another, for pictures or sentences that need the width. */
export const wide = (reply: Reply): Reply => ({ ...reply, wide: true }) as Reply;
/** One of a row whose order means something. */
export const inPlace = (options: Art[], right: number): Reply => ({ type: "choose", options, right, keep: true });
export const order = (cards: Art[]): Reply => ({ type: "order", cards, shown: [] });
/** A number as blocks. What is too big for the first column stays in it: 1,000 is ten hundreds. */
export const placesOf = (n: number, width = 3): Places => Array.from({ length: width }, (_, i) => { const count = Math.floor(n / 10 ** (width - 1 - i)); return i ? count % 10 : count; });
export const worth = (places: readonly number[]) => places.reduce((sum, count) => sum * 10 + count, 0);
/** 9:05 for 545 minutes, on a twelve-hour clock. */
export const timeText = (minutes: number): string => `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, "0")}`;
export const grouped = (n: number) => n.toLocaleString("en-US");

/** A short stable name for the learning log. */
export function nameOf(art: Art): string {
  if (art.is === "text") return art.text;
  if (art.is === "words") return [art.line.key, ...Object.values(art.line.vars ?? {})].join(" ");
  if (art.is === "picture" || art.is === "poly") return art.name;
  if (art.is === "numeral") return String(art.n);
  if (art.is === "clock") return timeText(art.minutes);
  const { is, ...rest } = art;
  return `${is} ${JSON.stringify(rest).replace(/["{}[\]]/g, "")}`;
}

export function expectedOf(reply: Reply): string {
  switch (reply.type) {
    case "write": return [...reply.want, ...(reply.verdict === undefined ? [] : [reply.verdict ? "right" : "not right"])].join(", ");
    case "guess": return String(reply.kg);
    case "reading": return [...reply.answer, ...(reply.alternatives ?? [])].join(reply.alternatives ? " / " : " → ");
    case "route": return `${reply.start} to ${reply.end}${reply.via === undefined ? "" : ` by ${reply.via}`}, ${reply.exact ?? reply.most ?? "any"}`;
    case "pin": return reply.pins[reply.right].join(" ");
    case "trial": return ["A", "B", "same"][reply.want];
    case "plot": return reply.want.join(", ");
    case "column": return String(reply.op === "×" ? reply.a * reply.b : reply.op === "+" ? reply.a + reply.b : reply.a - reply.b);
    case "deal": { const n = worth(reply.start), q = Math.floor(n / reply.by); return reply.rest ? `${q}, ${n % reply.by} left` : String(q); }
    case "tiles": return reply.want.join(" ");
    case "choose": return nameOf(reply.options[reply.right]);
    case "order": return reply.cards.map(nameOf).join(", ");
    case "sort": return reply.cards.map((c) => `${nameOf(c.art)}:${c.bin}`).join(", ");
    case "pay": return `${reply.want}${reply.ways > 1 ? `, ${reply.ways} ways` : ""}`;
    case "pick": return `${reply.count} that make ${reply.exact ?? `${reply.most} or less`}`;
    case "blocks": return String(reply.goal === "take" ? reply.n - worth(reply.take!) : reply.n);
    case "parts": return reply.rows.map((r) => (r.right === undefined ? "any" : r.options[r.right].key)).join(", ");
    case "mark": case "hop": return String(reply.want);
    case "clock": return timeText(reply.want);
    case "share": return `${reply.things / reply.each} groups of ${reply.each}`;
    case "array": return reply.goal === "same" ? `${reply.want[0] * reply.want[1]} squares` : reply.want.join(" by ");
    case "chart": return reply.want.join(", ");
    case "cut": return `${reply.parts} equal parts`;
    case "paint": return `${reply.each} of each`;
    case "dots": return reply.legs ? `right triangle ${reply.legs.join(" by ")}` : "four sides";
    case "edges": return "all round";
    case "turn": return "it fits";
    case "pairs": return reply.n % 2 ? "odd" : "even";
    case "frames": return String(reply.op === "+" ? reply.a + reply.b : reply.a - reply.b);
    case "fill": return String(reply.cups);
  }
}

/** What makes two questions the same one to a child, whatever order the cards lie in. */
export const signature = ({ ask, art, reply }: Draft): string => {
  const { shown: _, comma: ____, slip: __, tiles: ___, options, cards, ...rest } = reply as Record<string, unknown>;
  const list = (options ?? cards) as unknown[] | undefined;
  return JSON.stringify([ask, art, rest.right === undefined ? rest : { ...rest, right: 0 }, reply.type === "sort" ? 0 : expectedOf(reply), list && list.map((o) => JSON.stringify(o)).sort()]);
};

/** A draft made ready: mixed up, named and numbered. */
export function finish(mode: string, draft: Draft, mix: Pick<Mixer, "random" | "shuffle">, tag: string, more: Partial<Question> = {}): Question {
  let { reply } = draft;
  if (reply.type === "choose" && !reply.keep) {
    const right = reply.options[reply.right], options = mix.shuffle(reply.options);
    reply = { ...reply, options, right: options.indexOf(right) };
  }
  if (reply.type === "order") {
    let shown = mix.shuffle(reply.cards.map((_, i) => i));
    // Never lying in the right order already.
    if (shown.every((v, i) => v === i)) shown = [...shown.slice(1), shown[0]];
    reply = { ...reply, shown };
  }
  if (reply.type === "reading" && reply.mode !== "pin") {
    const options = mix.shuffle(reply.options);
    if (reply.mode === "order" && reply.answer.every((word, i) => word === options[i])) options.push(options.shift()!);
    reply = { ...reply, options };
  }
  if (reply.type === "sort") reply = { ...reply, cards: mix.shuffle(reply.cards) };
  if (reply.type === "tiles") reply = { ...reply, tiles: mix.shuffle(reply.tiles) };
  return { id: nextId(mode), taskKind: `${tag}_${mode}`, expected: expectedOf(reply), ...draft, ask: draft.ask ?? { key: `ask.${mode}` }, mode, reply, ...more };
}

export interface Setup {
  mode?: string; modes?: string[]; practice?: boolean; questionsPerRound?: number;
  /** The unit's challenge, asked last in practice. */
  challenge?: string;
  /** The fourth question repeats what the first three have shown, so a clean start may leave it out. */
  repeats?: boolean;
  /** A group race: everybody gets the same questions. */
  seed?: string;
  path?: "core" | "extra";
}
/** A lesson's settings: authored under `question`, or flat from the activity's defaults. */
export interface Params extends Setup { question?: Setup }
export const setupOf = (params: Params): Setup => ({ ...params, ...params.question });
