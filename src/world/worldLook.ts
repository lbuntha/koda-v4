import type { SkyLook } from "../skills/kit/world3d/time/skyLight";
import type { DayPhase } from "../skills/kit/world3d/time/clock";

/**
 * One look for everywhere outdoors: the street of My house and Koda City are the
 * same place, so they take their grass, paths, trees, buildings and sky from
 * here. Change a colour here and it changes in both.
 */
export const OUTDOORS = {
  grass: "#8fd08a",
  road: "#8790a6",
  line: "#ffffff",
  pavement: "#e7e3ee",
  leaf: "#4faa63",
  leafLight: "#5bb56c",
  blossom: "#f5b5d3",
  trunk: "#9a6a45",
  post: "#4b5472",
  flowers: ["#fb7185", "#ffffff", "#c084fc"],
  /** Buildings nobody goes into: soft walls, so the places a child can enter stand out. */
  walls: ["#dbe6f7", "#f3dfe8", "#e6e0f6", "#ddf0ea"],
  roofs: ["#8b83c9", "#6f9fc4", "#7fb3a2"],
  band: "#ffffff",
  glass: "#a5cfea",
  /** The city far off. */
  far: ["#b4cbe8", "#c3d3ee", "#cfc8ec"],
  farGlass: "#e6eefb",
} as const;

export const OUTDOOR_SKY: Record<DayPhase, string> = { morning: "#d5e9fb", day: "#bfe3f7", evening: "#f7c5d8", night: "#171d4a" };

/** The same bright, soft light as in front of the house. */
export const OUTDOOR_LIGHT: Record<DayPhase, SkyLook> = {
  morning: { sky: OUTDOOR_SKY.morning, fog: "#e4f0fc", hemiSky: "#ffffff", hemiGround: "#d8d2ee", hemi: 1.9, sunColor: "#fff1f0", sun: 1.8, glow: 0, stars: 0 },
  day: { sky: OUTDOOR_SKY.day, fog: "#d6ecfb", hemiSky: "#ffffff", hemiGround: "#d8d2ee", hemi: 1.95, sunColor: "#fff6ee", sun: 2, glow: 0, stars: 0 },
  evening: { sky: OUTDOOR_SKY.evening, fog: "#f9d9e5", hemiSky: "#fff0f5", hemiGround: "#cfc6e8", hemi: 1.85, sunColor: "#ffdfe8", sun: 1.3, glow: 0.8, stars: 0.1 },
  night: { sky: OUTDOOR_SKY.night, fog: "#232a63", hemiSky: "#b9c4ff", hemiGround: "#3b4270", hemi: 1, sunColor: "#c7d2fe", sun: 0.45, glow: 1, stars: 1 },
};
