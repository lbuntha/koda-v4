import type { Mixer } from "../../kit/early";
import type { TapMode } from "./modes";

export interface SceneArt { kind: "scene"; mode: TapMode; n: number; m: number; items: string[] }
export type Art =
  | { kind: "label"; value: string }
  | { kind: "picture"; name: string; turn?: number }
  | { kind: "pieces"; of: Whole }
  | { kind: "cut"; shape: CutShape; at: number }
  | { kind: "group"; count: number; name: string; capacity: 10 | 20 }
  | SceneArt;

/** Shapes made of two pieces. */
export type Whole = "square" | "rectangle" | "circle" | "house";
export type CutShape = "square" | "rectangle" | "circle";

export const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
export const label = (value: string): Art => ({ kind: "label", value });
export const pictureOf = (name: string): Art => ({ kind: "picture", name });
export const groupOf = (name: string, capacity: 10 | 20) => (value: string): Art => ({ kind: "group", name, capacity, count: Number(value) });

/** What one kind of question is made of. The first option is the right one. */
export interface Draft {
  options: string[];
  /** Said by a screen reader for the picture above; it must not give the answer. */
  about: string;
  n?: number;
  m?: number;
  items?: string[];
  line?: string;
  draw?(value: string): Art;
  /** The question is only heard: nothing is drawn above the choices. */
  bare?: boolean;
  /** One plain picture above the choices, in place of a scene. */
  model?: Art;
  /** How many of the options are right, from the first. One unless said. */
  rights?: number;
  /** The place is the question: the options stay in this order. */
  inOrder?: string[];
}
/** `step` is 1 to 3: how hard this question should be. */
export interface Tools { mode: TapMode; step: number; mix: Mixer; pick(lo: number, hi: number): number }

export type Drafts = Partial<Record<TapMode, (tools: Tools) => Draft>>;

/**
 * The right number and two near it. The right one is as often the smallest or
 * the largest as the middle, so "take the middle one" never works.
 */
export function near(value: number, { mix, mode }: Pick<Tools, "mix" | "mode">, min = 0, max = 100, stride = 1): string[] {
  const sets = [[-2, -1], [-1, 1], [1, 2]]
    .map((set) => set.map((d) => value + d * stride))
    .filter((set) => set.every((v) => v >= min && v <= max));
  return [value, ...mix.pick(`near-${mode}`, sets, 1)].map(String);
}

export const count = (n: number, about: string, tools: Tools, min: number, max: number): Draft => ({ n, about, options: near(n, tools, min, max) });
