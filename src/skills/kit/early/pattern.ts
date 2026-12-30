/**
 * A pattern is a beat ("AB", "AAB") played on a few things: any skill, any grade.
 *
 * The things are names of 3D pictures. A skill brings its own words, its own questions and, if it
 * likes, its own things; `PatternRow` draws what comes out.
 */

/** A place in the row: a picture's name, or `null` for the one to find. */
export type PatternPlace = string | null;

/** Three things that differ in both shape and colour, so a child never tells them apart by one alone. */
export const PATTERN_SETS: readonly (readonly [string, string, string])[] = [
  ["apple", "egg", "leaf"], ["frog", "pig", "penguin"], ["cube-red", "sphere-blue", "cone-green"],
  ["fish", "shell", "octopus"], ["car", "tree-big", "star"], ["cube-purple", "sphere-orange", "cone-blue"],
  ["cake", "orange", "leaf"], ["heart", "star", "frog"], ["cube-green", "sphere-purple", "cylinder-red"],
];

/** Beats by how hard they are to hear: easy, then longer. */
export const BEATS = [["AB"], ["AAB", "ABB"], ["ABC", "AABB"]] as const;

/** The beat as things: "AAB" on apple and egg is apple, apple, egg. */
export const playBeat = (beat: string, things: readonly string[]): string[] => [...beat].map((letter) => things["ABC".indexOf(letter)]);

/** The same row with a place, or a few together, left open. */
export const openAt = (row: readonly string[], at: number, count = 1): PatternPlace[] => row.map((name, i) => (i >= at && i < at + count ? null : name));
