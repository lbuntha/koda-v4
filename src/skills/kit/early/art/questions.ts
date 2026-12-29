import type { RoundQuestion } from "../../round/useSkillRound";
import type { Line } from "../questions";
import type { Paint, Part, Point } from "./shapes";

/* What each art board is asked. A skill makes these; the boards only play them. */

export interface TraceQuestion extends RoundQuestion {
  line: Line;
  /** What kind of line, for the learning log. */
  name: string;
  points: Point[];
  /** Where the child starts: later than 0 when Koda began the line. */
  start: number;
  /** Pictures: who goes, and where to. */
  trip: readonly [string, string];
}

export interface BuildQuestion extends RoundQuestion {
  line: Line;
  /** Its name in the skill's `things`. */
  drawing: string;
  parts: readonly Part[];
  /** Ids still to place, in the order they are asked for. */
  missing: string[];
  tray: string[];
}
/** Two pieces a child cannot tell apart: either one is right. */
export const sameShape = (a: Part, b: Part) => a.shape === b.shape && a.w === b.w && a.h === b.h && a.paint === b.paint;

export interface PaintQuestion extends RoundQuestion {
  line: Line;
  parts: readonly Part[];
  /** Ink → the paint it should get. */
  todo: Record<string, Paint>;
  pots: Paint[];
  /** Any colour is right, and the child says when it is done. */
  free?: boolean;
  /** Draw the fold down the middle. */
  fold?: boolean;
  /** Show the finished picture above. */
  model?: boolean;
  /** Height of the page. */
  tall: number;
}

export interface Spot { x: number; y: number; size: number }
export interface Step { id: string; at: readonly Spot[]; options: readonly string[] }
/** Choose something for each step; it lands on the `base` picture. */
export interface MakeQuestion extends RoundQuestion { line: Line; base: string; steps: Step[] }
/** Stickers on a background of two colours. */
export interface SceneQuestion extends RoundQuestion { line: Line; sky: string; ground: string; things: string[] }
export interface DrawQuestion extends RoundQuestion { line: Line }
