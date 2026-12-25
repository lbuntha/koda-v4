/**
 * The calm sounds, as data. All are made on the device (no files, so they work
 * offline and cost no download). To change a sound, change its row; to add one,
 * add a row: the player, the picker and the saved choice all read this table.
 */

/** A soft wash of filtered noise: rain, a river, wind. */
export interface Wash {
  filter: "lowpass" | "highpass" | "bandpass";
  /** Filter frequency (Hz), and how far it slowly drifts either way. */
  hz: number;
  drift?: number;
  gain: number;
}

/** Short calls now and then: birds, crickets. */
export interface Calls {
  everyMs: number;
  /** How many chirps in one call, from–to. */
  count: readonly [number, number];
  gapMs: number;
  /** The first chirp's note is picked from here; each next one is `climb` higher. */
  hz: readonly [number, number];
  climb?: number;
  /** Each chirp slides to this many times its note. */
  slide: number;
  seconds: number;
  gain: number;
}

/** A slow repeating tune: one note a step (0 = a rest), a low note every fourth step. */
export interface Tune {
  stepMs: number;
  wave: "sine" | "triangle";
  notes: readonly number[];
  low: readonly number[];
  seconds: number;
  gain: number;
  /** A very soft drum under it. */
  beat?: boolean;
}

export type CalmGroup = "focus" | "relax" | "nature";

export interface CalmSound {
  group: CalmGroup | "shop";
  /** Evens the sounds out, so changing sound never surprises. */
  level: number;
  washes?: readonly Wash[];
  calls?: Calls;
  tune?: Tune;
}

export const CALM_SOUNDS = {
  deep: {
    group: "focus", level: 1,
    washes: [{ filter: "lowpass", hz: 240, drift: 60, gain: 0.35 }],
    tune: { stepMs: 4000, wave: "sine", notes: [294, 0, 330, 0], low: [110, 110, 98, 98], seconds: 7, gain: 0.035 },
  },
  beat: {
    group: "focus", level: 1.7,
    tune: { stepMs: 430, wave: "triangle", notes: [330, 0, 392, 0, 440, 0, 392, 0], low: [131, 131, 110, 110, 147, 147, 98, 98], seconds: 0.9, gain: 0.05, beat: true },
  },
  steps: {
    group: "focus", level: 1.6,
    tune: { stepMs: 560, wave: "sine", notes: [392, 523, 587, 523], low: [131, 165], seconds: 1.1, gain: 0.07 },
  },
  hush: { group: "focus", level: 0.38, washes: [{ filter: "lowpass", hz: 380, gain: 1.1 }] },
  piano: {
    group: "relax", level: 1.5,
    tune: { stepMs: 1100, wave: "triangle", notes: [262, 523, 330, 494, 392, 392, 494, 330], low: [131, 110, 175, 196], seconds: 2.6, gain: 0.1 },
  },
  bells: {
    group: "relax", level: 1.8,
    tune: { stepMs: 1500, wave: "sine", notes: [784, 0, 1047, 880, 0, 659, 784, 0], low: [196, 165], seconds: 4, gain: 0.07 },
  },
  lullaby: {
    group: "relax", level: 1.5,
    tune: { stepMs: 760, wave: "sine", notes: [392, 392, 466, 0, 392, 392, 466, 0, 392, 466, 622, 587, 523, 523, 466, 0], low: [156, 117, 156, 175], seconds: 1.6, gain: 0.11 },
  },
  dream: {
    group: "relax", level: 0.75,
    tune: { stepMs: 3600, wave: "sine", notes: [330, 392, 440, 392], low: [110, 131, 98, 123], seconds: 7, gain: 0.075 },
  },
  rain: { group: "nature", level: 0.5, washes: [{ filter: "highpass", hz: 420, gain: 0.5 }] },
  river: {
    group: "nature", level: 0.5,
    washes: [{ filter: "bandpass", hz: 520, drift: 190, gain: 0.75 }, { filter: "bandpass", hz: 1500, drift: 500, gain: 0.35 }],
  },
  birds: {
    group: "nature", level: 1.8,
    washes: [{ filter: "lowpass", hz: 700, drift: 150, gain: 0.12 }],
    calls: { everyMs: 1900, count: [2, 5], gapMs: 190, hz: [1900, 2800], climb: 0.04, slide: 1.25, seconds: 0.13, gain: 0.05 },
  },
  night: {
    group: "nature", level: 1.7,
    washes: [{ filter: "lowpass", hz: 420, drift: 90, gain: 0.16 }],
    calls: { everyMs: 1500, count: [5, 5], gapMs: 75, hz: [3300, 3300], slide: 1.06, seconds: 0.05, gain: 0.022 },
  },
} as const satisfies Record<string, CalmSound>;

/**
 * Light music for the 3D shop. A place's own music, not a calm sound: it is not
 * offered in the Reading Room and never saved as a child's calm choice.
 */
export const SHOP_TUNES = {
  stroll: {
    group: "shop", level: 1.5,
    tune: { stepMs: 300, wave: "triangle", notes: [523, 0, 659, 587, 523, 0, 440, 0, 494, 0, 587, 523, 494, 0, 392, 0, 440, 0, 523, 494, 440, 0, 349, 0, 392, 440, 494, 0, 523, 0, 0, 0], low: [131, 131, 98, 98, 110, 110, 98, 131], seconds: 0.55, gain: 0.05, beat: true },
  },
  sunny: {
    group: "shop", level: 1.5,
    tune: { stepMs: 230, wave: "triangle", notes: [392, 494, 587, 0, 494, 587, 784, 0, 659, 0, 587, 494, 440, 0, 0, 0, 392, 494, 587, 0, 659, 587, 494, 0, 440, 494, 440, 392, 392, 0, 0, 0], low: [98, 98, 131, 147, 98, 131, 147, 98], seconds: 0.4, gain: 0.05, beat: true },
  },
  jazz: {
    group: "shop", level: 1.5,
    tune: { stepMs: 360, wave: "sine", notes: [587, 0, 523, 440, 0, 349, 392, 0, 494, 0, 440, 349, 0, 294, 330, 0, 392, 494, 0, 587, 659, 0, 587, 0, 523, 0, 0, 440, 392, 0, 0, 0], low: [147, 147, 98, 98, 131, 131, 110, 110], seconds: 0.8, gain: 0.07, beat: true },
  },
} as const satisfies Record<string, CalmSound>;
export type ShopTuneId = keyof typeof SHOP_TUNES;

export type CalmSoundId = keyof typeof CALM_SOUNDS;
/** What a child can choose: a sound, the owner's songs (`lib/music` plays those), or quiet. */
export type CalmPick = CalmSoundId | "music" | "off";

export const CALM_GROUPS: readonly CalmGroup[] = ["focus", "relax", "nature"];

export const isCalmPick = (value: unknown): value is CalmPick =>
  value === "off" || value === "music" || (typeof value === "string" && Object.hasOwn(CALM_SOUNDS, value));

export const soundsIn = (group: CalmGroup): CalmSoundId[] =>
  (Object.keys(CALM_SOUNDS) as CalmSoundId[]).filter((id) => CALM_SOUNDS[id].group === group);
