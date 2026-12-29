import type { RoundQuestion } from "../round/useSkillRound";
import type { Mixer } from "./mixer";

/*
 * What a question for little ones is made of, for any skill: `A` is a picture
 * the skill knows how to draw, `L` how one of its boxes looks.
 */

/** A sentence from the skill's `locales/`; `words` are keys too, so each language uses its own. */
export interface Line { key: string; words?: Record<string, string> }

/** One thing to tap, before it is known to be right or wrong. */
export interface Tapped<A> { label: Line; art: A }
export interface Choice<A> extends Tapped<A> { id: string; given: string; right: boolean }

export interface TapQuestion<A> extends RoundQuestion {
  line: Line;
  /** When what Koda says is not what is written: "Listen." with the sounds of a word. */
  spoken?: Line;
  /** The picture to match, above the choices. */
  model?: Tapped<A>;
  /** The place is the question: keep them in this order, on one line. */
  inOrder?: boolean;
  choices: Choice<A>[];
}

export type TapDraft<A> = Pick<TapQuestion<A>, "line" | "spoken" | "model"> & {
  right: Tapped<A>[];
  others: Tapped<A>[];
  /** The labels of the choices, left to right, when the place is the question. */
  inOrder?: readonly string[];
};

/** `landed`: how big it is once in its box, when that is not the usual small copy. */
export interface Piece<A> { art: A; label: Line; bin: string; size: number; landed?: number }
export interface Bin<L> { id: string; label: Line; look: L }
export interface SortQuestion<A, L> extends RoundQuestion { line: Line; bins: Bin<L>[]; pieces: Piece<A>[] }
/** `once`: exactly one piece for each box. */
export interface SortDraft<A, L> { line: Line; bins: Bin<L>[]; once?: boolean; piece(bin: string): Piece<A> }

/** What a choice is, for the learning log: the label and its words, so "big dog" is not "small dog". */
export const givenAs = (label: Line): string => [label.key, ...Object.values(label.words ?? {})].join(" ");

let made = 0;
export const nextId = (kind: string) => `${kind}-${(made += 1)}`;

/** The draft of a tap question, mixed up and ready to play. */
export function tapFrom<A>(mode: string, { inOrder, right, others, ...asked }: TapDraft<A>, mix: Mixer): TapQuestion<A> {
  const all = mix.shuffle([...right.map((c) => ({ ...c, right: true })), ...others.map((c) => ({ ...c, right: false }))]);
  const placed = inOrder ? all.sort((a, b) => inOrder.indexOf(a.label.key) - inOrder.indexOf(b.label.key)) : all;
  const choices = placed.map((c, i) => ({ ...c, given: givenAs(c.label), id: `choice-${i}` }));
  return { id: nextId(mode), taskKind: `tap_${mode}`, expected: right.map((c) => givenAs(c.label)).join(","), itemCount: choices.length, ...asked, inOrder: Boolean(inOrder), choices };
}

/** The draft of a sorting question, with `count` pieces in all. */
export function sortFrom<A, L>(mode: string, { line, bins, piece, once }: SortDraft<A, L>, count: number, mix: Mixer): SortQuestion<A, L> {
  const total = once ? bins.length : Math.max(bins.length, count);
  // One for each box first, so none stays empty; then mixed up.
  const order = mix.shuffle([...bins.map((b) => b.id), ...Array.from({ length: total - bins.length }, () => bins[Math.floor(mix.random() * bins.length)].id)]);
  return { id: nextId("sort"), taskKind: `sort_${mode}`, expected: order.join(","), itemCount: total, line, bins, pieces: order.map(piece) };
}
