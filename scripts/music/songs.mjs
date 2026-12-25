/**
 * Koda's own sample songs, as data. Notes are `name:beats` ("-" is a rest);
 * a chord is a name and its notes, held for `beats`. Change a row, run
 * `compose.mjs`, and the song is made again. Nothing here is copied from
 * anywhere: the tunes are Koda's.
 */

const again = (part, times) => Array(times).fill(part).flat();

/* Lotus Pond: slow piano over a warm held chord. */
const pondA = "F#5:2 E5:1 D5:1 A4:3 -:1 B4:1 D5:1 E5:2 D5:3 -:1";
const pondB = "A5:2 F#5:1 E5:1 B5:3 -:1 A5:1 F#5:1 E5:1 D5:1 E5:3 -:1";
const pondChords = [["D3", "A3", "D4", "F#4"], ["B2", "F#3", "B3", "D4"], ["G2", "D3", "B3", "D4"], ["A2", "E3", "A3", "C#4"]];

/* Little Steps: a steady soft beat with few notes, so it never asks for attention. */
const stepsA = "-:1 A4:1 C5:1.5 E5:0.5 D5:2 -:2 -:1 G4:1 B4:1.5 D5:0.5 C5:2 -:2";
const stepsB = "-:1 E5:1 D5:1 C5:1 A4:3 -:1 -:1 D5:1 C5:1 A4:1 G4:3 -:1";
const stepsChords = [["F2", "C3", "A3", "E4"], ["E2", "B2", "G3", "D4"], ["D2", "A2", "F3", "C4"], ["C2", "G2", "E3", "B3"]];

/* Sunny Street: a skipping tune on wooden bars over plucked strings. */
const sunA = "G5:0.5 E5:0.5 C5:1 D5:0.5 E5:0.5 G5:1 A5:0.5 G5:0.5 E5:1 D5:2 G5:0.5 E5:0.5 C5:1 D5:0.5 E5:0.5 D5:1 C5:0.5 A4:0.5 G4:1 C5:2";
const sunB = "A5:1 C6:0.5 A5:0.5 G5:1 E5:1 F5:0.5 E5:0.5 D5:1 G5:2 A5:1 C6:0.5 A5:0.5 G5:1 E5:1 D5:0.5 E5:0.5 D5:1 C5:2";
const sunChords = [["C3", "G3", "C4", "E4"], ["G2", "G3", "B3", "D4"], ["F2", "F3", "A3", "C4"], ["C3", "G3", "C4", "E4"]];
const sunChordsB = [["F2", "F3", "A3", "C4"], ["C3", "G3", "C4", "E4"], ["F2", "F3", "A3", "C4"], ["C3", "G3", "C4", "E4"]];

/* Forest Path: a flute walking over a pattern on wooden bars and a far drum. */
const pathA = "A4:1.5 C5:0.5 E5:2 D5:1 C5:1 D5:1 G4:1 A4:1.5 C5:0.5 F5:2 E5:1 D5:1 E5:2";
const pathB = "E5:1.5 G5:0.5 A5:2 G5:1 E5:1 D5:1 C5:1 F5:1.5 E5:0.5 D5:1 C5:1 D5:1 B4:1 A4:2";
const pathChords = [["A2", "E3", "A3", "C4"], ["G2", "D3", "G3", "B3"], ["F2", "C3", "F3", "A3"], ["A2", "E3", "A3", "C4"]];
const pathChordsB = [["A2", "E3", "A3", "C4"], ["C3", "G3", "C4", "E4"], ["F2", "C3", "F3", "A3"], ["A2", "E3", "A3", "C4"]];

export const SONGS = [
  {
    id: "sample-lotus-pond", name: { en: "Lotus Pond", km: "ស្រះឈូក" }, mood: "calm", bpm: 66, room: 0.42,
    chords: again(pondChords, 5).map((notes) => ({ notes, beats: 4 })),
    parts: [
      { voice: "pad", play: "held", gain: 0.05 },
      { voice: "piano", play: "ripple", gain: 0.07, pan: -0.2 },
      { voice: "piano", tune: [pondA, pondA, pondB, pondB, pondA], gain: 0.16, pan: 0.12 },
    ],
  },
  {
    id: "sample-little-steps", name: { en: "Little Steps", km: "ជំហានតូចៗ" }, mood: "focus", bpm: 74, room: 0.25,
    chords: again(stepsChords, 5).map((notes) => ({ notes, beats: 4 })),
    parts: [
      { voice: "keys", play: "pulse", gain: 0.055, pan: -0.1 },
      { voice: "bass", play: "root", gain: 0.13 },
      { voice: "keys", tune: ["-:16", stepsA, stepsB, stepsA, stepsB], gain: 0.09, pan: 0.2 },
      { voice: "beat", play: "soft", gain: 0.5 },
    ],
  },
  {
    id: "sample-sunny-street", name: { en: "Sunny Street", km: "ផ្លូវថ្ងៃភ្លឺ" }, mood: "happy", bpm: 104, room: 0.18,
    chords: [...again(sunChords, 3), ...again(sunChordsB, 2), ...again(sunChords, 2)].map((notes) => ({ notes, beats: 4 })),
    parts: [
      { voice: "string", play: "strum", gain: 0.1, pan: -0.25 },
      { voice: "bass", play: "walk", gain: 0.13 },
      { voice: "wood", tune: ["-:16", sunA, sunA, sunB, sunB, sunA, sunA], gain: 0.17, pan: 0.15 },
      { voice: "beat", play: "skip", gain: 0.42 },
    ],
  },
  {
    id: "sample-forest-path", name: { en: "Forest Path", km: "ផ្លូវក្នុងព្រៃ" }, mood: "adventure", bpm: 96, room: 0.35,
    chords: [...again(pathChords, 3), ...again(pathChordsB, 2), ...again(pathChords, 1)].map((notes) => ({ notes, beats: 4 })),
    parts: [
      { voice: "wood", play: "pattern", gain: 0.075, pan: -0.3 },
      { voice: "pad", play: "held", gain: 0.035 },
      { voice: "bass", play: "root", gain: 0.12 },
      { voice: "flute", tune: ["-:16", pathA, pathA, pathB, pathB, pathA], gain: 0.13, pan: 0.15 },
      { voice: "beat", play: "march", gain: 0.6 },
    ],
  },
];
