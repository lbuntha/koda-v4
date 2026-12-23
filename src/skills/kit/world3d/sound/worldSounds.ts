/**
 * The sounds things in a 3D world make, as data (SC13-08a). All are made on the
 * device: no files, so they work offline. To change a sound, change its row; to
 * add one, add a row. Each has two styles, A and B, the ones on the owner's
 * listening board. Every sound is short: none plays on and on.
 */

/** One note. */
export interface Note {
  hz: number;
  /** Seconds after the sound starts, and how long it lasts. */
  at: number;
  seconds: number;
  gain: number;
  /** Slides to this pitch by its end. */
  to?: number;
  wave?: "sine" | "triangle";
}

/** A breath of noise through a low-pass filter that moves from `hz` to `to`: a door, an engine. */
export interface Hiss {
  hz: number;
  at: number;
  seconds: number;
  gain: number;
  to: number;
}

export interface Recipe {
  notes: readonly Note[];
  hiss?: readonly Hiss[];
}

export type SoundStyle = "A" | "B";
export const SOUND_STYLES: readonly SoundStyle[] = ["A", "B"];

export type WorldSound = Record<SoundStyle, Recipe>;

const soft = (hz: number, at: number, seconds: number, gain: number, to?: number): Note => ({ hz, at, seconds, gain, to });
const warm = (hz: number, at: number, seconds: number, gain: number, to?: number): Note => ({ hz, at, seconds, gain, to, wave: "triangle" });
const hiss = (hz: number, at: number, seconds: number, gain: number, to: number): Hiss => ({ hz, at, seconds, gain, to });
const TICKS = [0, 0.45, 0.9, 1.35];

export const WORLD_SOUNDS = {
  /** Something will grow tonight: a sparkle. */
  tonight: {
    A: { notes: [soft(1568, 0, 0.5, 0.07), soft(2093, 0.09, 0.5, 0.06), soft(2637, 0.18, 0.7, 0.05)] },
    B: { notes: [soft(1319, 0, 0.8, 0.08), soft(1976, 0.16, 0.9, 0.06)] },
  },
  /** Something grew in the night: a rising chime. */
  morning: {
    A: { notes: [soft(523, 0, 0.7, 0.12), soft(659, 0.13, 0.7, 0.12), soft(784, 0.26, 0.7, 0.12), soft(1047, 0.39, 0.9, 0.12), soft(1319, 0.54, 1.2, 0.08)] },
    B: { notes: [warm(392, 0, 0.45, 0.15), warm(523, 0.18, 0.45, 0.15), warm(659, 0.36, 0.45, 0.15), warm(784, 0.54, 1, 0.15)] },
  },
  /** A thirsty plant perks up. */
  perk: {
    A: { notes: [soft(520, 0, 0.12, 0.12, 980), soft(620, 0.16, 0.12, 0.12, 1180), soft(740, 0.32, 0.16, 0.12, 1480), soft(1568, 0.5, 0.6, 0.06)] },
    B: { notes: [soft(440, 0, 0.4, 0.12, 880), soft(1047, 0.34, 0.5, 0.1), soft(1319, 0.46, 0.7, 0.08)] },
  },
  /** A visitor is here: a short welcome. */
  visitor: {
    A: { notes: [warm(659, 0, 0.3, 0.11), warm(784, 0.14, 0.3, 0.11), warm(880, 0.28, 0.3, 0.11), warm(784, 0.44, 0.3, 0.11), warm(1047, 0.6, 0.9, 0.12)] },
    B: { notes: [soft(784, 0, 0.7, 0.13), soft(988, 0.24, 0.7, 0.12), soft(1175, 0.48, 1, 0.1)] },
  },
  /** Four ticks of a crossing's walk light. Play it again while the light stays on. */
  crossing: {
    A: { notes: TICKS.map((at) => warm(1250, at, 0.05, 0.12, 900)) },
    B: { notes: TICKS.flatMap((at) => [soft(880, at, 0.09, 0.09), soft(1175, at + 0.1, 0.09, 0.08)]) },
  },
  /** The bus is at its stop. */
  bell: {
    A: { notes: [soft(1397, 0, 0.8, 0.12), soft(2794, 0, 0.4, 0.03), soft(1397, 0.28, 1, 0.12), soft(2794, 0.28, 0.4, 0.03)] },
    B: { notes: [soft(988, 0, 0.6, 0.13), soft(784, 0.3, 1, 0.13)] },
  },
  /** A bus pulling along, for a moment of a ride. */
  ride: {
    A: { notes: [warm(165, 0, 2.2, 0.06, 185), warm(247, 0, 2.2, 0.025, 277)], hiss: [hiss(320, 0, 2.2, 0.07, 420)] },
    B: { notes: [soft(196, 0, 2.2, 0.05, 262)], hiss: [hiss(500, 0, 2.2, 0.05, 760)] },
  },
  /** A door opens. */
  door: {
    A: { notes: [soft(660, 0.02, 0.1, 0.08, 880), warm(196, 0.3, 0.12, 0.14, 150)], hiss: [hiss(900, 0, 0.22, 0.05, 1700), hiss(600, 0.3, 0.08, 0.12, 300)] },
    B: { notes: [soft(1175, 0, 0.5, 0.09), soft(1568, 0.1, 0.7, 0.07)], hiss: [hiss(1400, 0, 0.3, 0.04, 2400)] },
  },
  /** A door swings back and the latch clicks. */
  doorClose: {
    A: { notes: [warm(180, 0.12, 0.16, 0.13, 105)], hiss: [hiss(680, 0, 0.17, 0.05, 380), hiss(1500, 0.12, 0.07, 0.12, 550)] },
    B: { notes: [soft(880, 0, 0.16, 0.07, 660), warm(260, 0.14, 0.18, 0.1, 170)], hiss: [hiss(1050, 0.14, 0.07, 0.08, 400)] },
  },
} as const satisfies Record<string, WorldSound>;

export type WorldSoundId = keyof typeof WORLD_SOUNDS;
export const WORLD_SOUND_IDS = Object.keys(WORLD_SOUNDS) as WorldSoundId[];

/** How long a recipe lasts (seconds). */
export const lengthOf = ({ notes, hiss: noise = [] }: Recipe): number =>
  Math.max(...[...notes, ...noise].map((part) => part.at + part.seconds));
