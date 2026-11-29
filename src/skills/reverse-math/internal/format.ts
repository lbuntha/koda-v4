import type { Step } from "./chain";
import { OP_SYMBOL } from "./chain";
import { tx } from "./i18n";

/**
 * How a chain's whole units look on screen.
 *
 * - `number`: value × unit (unit 0.1 gives one decimal place)
 * - `money`: the learner's currency — riel in Cambodia, $ or £ elsewhere.
 *   Riel has no cents, so a decimal money lesson is in dollars everywhere.
 * - `time`: a clock time; one unit is five minutes.
 */
export interface DisplaySpec {
  kind?: "number" | "money" | "time";
  /** Display value per chain unit. Default 1. */
  unit?: number;
  /** Riel per chain unit, for a whole-number money lesson in Cambodia. */
  rielUnit?: number;
}

export type Region = "US" | "GB" | "KH" | "INTL";
export type Currency = "riel" | "dollar" | "pound";

export interface Display {
  kind: "number" | "money" | "time";
  unit: number;
  currency: Currency;
  /** What the pad types: whole numbers, one decimal place, or a clock time. */
  entry: "whole" | "decimal" | "time";
}

export const TIME_UNIT = 5;

export function resolveDisplay(spec: DisplaySpec | undefined, region: Region): Display {
  const kind = spec?.kind ?? "number";
  if (kind === "time") return { kind, unit: TIME_UNIT, currency: "dollar", entry: "time" };
  const unit = spec?.unit ?? 1;
  const decimal = unit < 1;
  if (kind === "money") {
    const currency: Currency = region === "GB" ? "pound" : region === "KH" && !decimal ? "riel" : "dollar";
    const scaled = currency === "riel" ? (spec?.rielUnit ?? 100) : unit;
    return { kind, unit: scaled, currency, entry: decimal ? "decimal" : "whole" };
  }
  return { kind, unit, currency: "dollar", entry: decimal ? "decimal" : "whole" };
}

/** 12,500 — grouping only from five digits, so 1000 reads as a child writes it. */
const grouped = (n: number): string =>
  Math.abs(n) >= 10000 ? n.toLocaleString("en-US") : String(n);

/** The display number for `value` units, without a currency or unit. */
export function plain(value: number, d: Display): string {
  if (d.kind === "time") return clock(value);
  const shown = Math.round(value * d.unit * 100) / 100;
  if (d.kind === "money" && d.entry === "decimal") return shown.toFixed(2);
  if (d.entry === "decimal") return shown.toFixed(1);
  if (d.kind === "money" && shown >= 1000) return shown.toLocaleString("en-US");
  return grouped(shown);
}

/** A value as a sentence says it: "$4.50", "1,500 riel", "9:05". */
export function full(value: number, d: Display): string {
  if (d.kind !== "money") return plain(value, d);
  return tx(`money.${d.currency}`, { n: plain(value, d) });
}

/** A value inside a small box: the currency kept short. */
export function compact(value: number, d: Display): string {
  if (d.kind !== "money") return plain(value, d);
  return tx(`moneyShort.${d.currency}`, { n: plain(value, d) });
}

/** 9:05 on a 12-hour clock. `units` are five-minute steps since midnight. */
export function clock(units: number): string {
  const minutes = units * TIME_UNIT;
  const h = Math.floor(minutes / 60) % 12 || 12;
  const m = minutes % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

/** "25 minutes", "1 hour 20 minutes". */
export function duration(units: number, short = false): string {
  const minutes = units * TIME_UNIT;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const k = short ? "durShort" : "dur";
  if (h === 0) return tx(`${k}.min`, { m });
  if (m === 0) return tx(`${k}.hour`, { h, count: h });
  return tx(`${k}.both`, { h, m });
}

/** A step's operand as the child reads it: "5", "$2.50", "25 min". */
export function operand(step: Step, d: Display): string {
  if (d.kind === "time" && (step.op === "+" || step.op === "-")) return duration(step.n, true);
  if (step.op === "*" || step.op === "/" || step.op === "keep") return String(step.n);
  return compact(step.n, d);
}

/** "+ 5", "× 3", "spend ⅓". */
export function stepLabel(step: Step, d: Display): string {
  if (step.op === "keep") return tx("keep.box", { part: fractionWord(step.n, true) });
  return `${OP_SYMBOL[step.op]} ${operand(step, d)}`;
}

/** The step that undoes `step`, written: "− 5", "÷ 3", "÷ 2 × 3". */
export function undoLabel(step: Step, d: Display): string {
  if (step.op === "keep") return `÷ ${step.n - 1} × ${step.n}`;
  const flip = { "+": "-", "-": "+", "*": "/", "/": "*" } as const;
  return stepLabel({ op: flip[step.op], n: step.n }, d);
}

const FRACTION_GLYPH: Record<number, string> = { 2: "½", 3: "⅓", 4: "¼", 5: "⅕" };

/** "half", "a third"… or the glyph for a box. */
export function fractionWord(d: number, glyph = false): string {
  if (glyph) return FRACTION_GLYPH[d] ?? `1/${d}`;
  return tx(`fraction.${d}`);
}

/* ---------- typing ---------- */

/** Whether one more key keeps the entry well formed. */
export function acceptKey(text: string, key: string, d: Display): string | null {
  if (key === ".") {
    if (d.entry !== "decimal" || text.includes(".") || text === "") return null;
    return text + ".";
  }
  const digits = text.replace(/\D/g, "");
  if (d.entry === "time") {
    if (digits.length >= 4) return null;
    return formatTimeDigits(digits + key);
  }
  if (text === "0") return null; // no leading zeros
  if (text.includes(".") && text.split(".")[1].length >= (d.kind === "money" ? 2 : 1)) return null;
  if (digits.length >= 7) return null;
  return text + key;
}

export function deleteKey(text: string, d: Display): string {
  if (d.entry === "time") return formatTimeDigits(text.replace(/\D/g, "").slice(0, -1));
  return text.slice(0, -1);
}

/** "910" → "9:10", "1205" → "12:05". The colon arrives with the third digit. */
export function formatTimeDigits(digits: string): string {
  if (digits.length < 3) return digits;
  return `${digits.slice(0, -2)}:${digits.slice(-2)}`;
}

/**
 * The chain value a typed entry means, or null if it is not a whole number of
 * units yet ("9:1", "2.", an amount of riel off the unit).
 */
export function parseEntry(text: string, d: Display): number | null {
  if (text === "" || text.endsWith(".")) return null;
  if (d.entry === "time") {
    const m = /^(\d{1,2}):(\d{2})$/.exec(text);
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 1 || h > 12 || min > 59 || min % TIME_UNIT !== 0) return null;
    return ((h % 12) * 60 + min) / TIME_UNIT;
  }
  const n = Number(text);
  if (!Number.isFinite(n)) return null;
  const units = n / d.unit;
  const rounded = Math.round(units);
  return Math.abs(units - rounded) < 1e-9 ? rounded : null;
}

/** Equal as the child means it. A clock does not say morning or afternoon. */
export const sameValue = (a: number, b: number, d: Display): boolean =>
  d.kind === "time" ? ((a - b) % 144 + 144) % 144 === 0 : a === b;
