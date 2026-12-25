#!/usr/bin/env node
/**
 * Plays the songs in `songs.mjs` into WAV files, with no library and no samples.
 *
 *   node scripts/music/compose.mjs <folder for the WAVs> [only this song's id]
 *
 * `scripts/music/README.md` says how they become the app's sample songs.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SONGS } from "./songs.mjs";

const RATE = 44100;
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "F#4" → Hz. */
export function hz(name) {
  const [, letter, sharp, octave] = name.match(/^([A-G])(#?)(\d)$/);
  return 440 * 2 ** ((STEPS[letter] + (sharp ? 1 : 0) + (Number(octave) + 1) * 12 - 69) / 12);
}

/** The same "random" every time, so a song made twice is the same file. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** Overtones [times the note, how loud, how many seconds it rings] of each instrument, and how it starts and ends. */
const VOICES = {
  piano: { tones: [[1, 1, 2.6], [2.001, 0.42, 1.5], [3.004, 0.18, 0.9], [4.01, 0.09, 0.5], [5.02, 0.04, 0.3]], attack: 0.006, release: 0.5 },
  keys: { tones: [[1, 1, 1.9], [1.003, 0.6, 1.9], [2, 0.16, 0.9], [4, 0.07, 0.25]], attack: 0.012, release: 0.25 },
  wood: { tones: [[1, 1, 0.55], [3.93, 0.3, 0.12], [9.2, 0.07, 0.04]], attack: 0.003, release: 0.4 },
  string: { tones: [[1, 1, 0.8], [2, 0.55, 0.5], [3, 0.32, 0.32], [4, 0.16, 0.2], [5, 0.1, 0.14]], attack: 0.003, release: 0.12 },
  bass: { tones: [[1, 1, 1.6], [2, 0.3, 0.7], [3, 0.08, 0.3]], attack: 0.012, release: 0.12 },
  pad: { tones: [[1, 1, 99], [1.004, 0.8, 99], [0.996, 0.8, 99], [2, 0.22, 99], [3, 0.07, 99]], attack: 1.1, release: 1.4 },
  flute: { tones: [[1, 1, 99], [2, 0.2, 99], [3, 0.06, 99]], attack: 0.07, release: 0.14, wobble: 0.004 },
};

function track(seconds) {
  const n = Math.ceil(seconds * RATE);
  return { left: new Float32Array(n), right: new Float32Array(n) };
}

function put(mix, i, value, pan) {
  mix.left[i] += value * Math.cos(((pan + 1) * Math.PI) / 4);
  mix.right[i] += value * Math.sin(((pan + 1) * Math.PI) / 4);
}

function note(mix, voice, freq, at, seconds, gain, pan = 0) {
  const { tones, attack, release, wobble = 0 } = VOICES[voice];
  const start = Math.round(at * RATE);
  const end = Math.min(mix.left.length, start + Math.round((seconds + release) * RATE));
  /* High notes ring shorter and softer, as on a real instrument. */
  const high = Math.min(1, (330 / freq) ** 0.35);
  for (const [times, loud, ring] of tones) {
    if (freq * times > 9000) continue;
    let phase = 0;
    for (let i = Math.max(0, start); i < end; i++) {
      const s = (i - start) / RATE;
      phase += (2 * Math.PI * freq * times * (1 + wobble * Math.min(1, s * 2) * Math.sin(2 * Math.PI * 5.2 * s))) / RATE;
      const rise = Math.min(1, s / attack);
      const fall = s > seconds ? Math.max(0, 1 - (s - seconds) / release) ** 2 : 1;
      put(mix, i, Math.sin(phase) * loud * gain * high * rise * fall * Math.exp(-s / (ring * high)), pan);
    }
  }
}

/** A soft low drum (`thump`) or a little shaken sand (`shake`). */
function hit(mix, kind, at, gain, random) {
  const start = Math.round(at * RATE);
  const length = Math.round((kind === "thump" ? 0.28 : 0.07) * RATE);
  let phase = 0, last = 0;
  for (let i = 0; i < length && start + i < mix.left.length; i++) {
    const s = i / RATE;
    if (kind === "thump") {
      phase += (2 * Math.PI * (52 + 55 * Math.exp(-s * 28))) / RATE;
      put(mix, start + i, Math.sin(phase) * Math.exp(-s * 13) * Math.min(1, s / 0.004) * gain * 0.4, 0);
    } else {
      const white = random() * 2 - 1;
      put(mix, start + i, (white - last) * Math.exp(-s * 60) * Math.min(1, s / 0.006) * gain * 0.045, 0.25);
      last = white;
    }
  }
}

/** How each way of playing spreads a chord over its beats: [string of the chord, at beat, for beats, how loud]. */
const PLAYING = {
  held: (notes, beats) => notes.map((_, i) => [i, 0, beats, 1]),
  ripple: () => [0, 1, 2, 3, 2, 1, 2, 3].map((s, i) => [s, i / 2, 1.6, i ? 0.75 : 1]),
  pulse: () => [0, 1.5, 2.5].flatMap((at, k) => [1, 2, 3].map((s) => [s, at, 1.1, k ? 0.7 : 1])),
  root: () => [[0, 0, 2.6, 1], [0, 3, 0.8, 0.55]],
  walk: () => [[0, 0, 0.9, 1], [1, 2, 0.9, 0.7]],
  strum: () => [0, 1, 1.5, 2.5, 3].flatMap((at, k) => [1, 2, 3].map((s, i) => [s, at + i * 0.03, 0.5, k ? 0.7 : 1])),
  pattern: () => [1, 3, 2, 3, 1, 3, 2, 3].map((s, i) => [s, i / 2, 0.45, i % 4 ? 0.7 : 1]),
};
const BEATS = {
  soft: { thump: [0, 2.5], shake: [1, 3] },
  skip: { thump: [0, 2], shake: [0.5, 1, 1.5, 2.5, 3, 3.5] },
  march: { thump: [0, 1.5, 2], shake: [1, 3, 3.5] },
};

/** A small bright room, left and right a little different. */
function room(mix, amount) {
  const side = (input, spread) => {
    const out = new Float32Array(input.length);
    for (const size of [1557, 1617, 1491, 1422, 1277, 1356]) {
      const line = new Float32Array(size + spread);
      let soft = 0;
      for (let i = 0; i < input.length; i++) {
        const k = i % line.length;
        const heard = line[k];
        soft = heard * 0.65 + soft * 0.35;
        line[k] = input[i] * 0.16 + soft * 0.84;
        out[i] += heard;
      }
    }
    for (const size of [556, 341]) {
      const line = new Float32Array(size + spread);
      for (let i = 0; i < out.length; i++) {
        const k = i % line.length;
        const heard = line[k];
        line[k] = out[i] + heard * 0.5;
        out[i] = heard - out[i] * 0.5;
      }
    }
    return out;
  };
  const wet = [side(mix.left, 0), side(mix.right, 23)];
  for (let i = 0; i < mix.left.length; i++) {
    mix.left[i] += wet[0][i] * amount;
    mix.right[i] += wet[1][i] * amount;
  }
}

export function perform(song) {
  const beat = 60 / song.bpm;
  const beats = song.chords.reduce((sum, c) => sum + c.beats, 0);
  /* The last chord rings out, then a breath before the next song. */
  const mix = track(beats * beat + 5);
  const random = seeded(song.id.length * 7919 + song.bpm);
  const human = () => (random() - 0.5) * 0.012;
  for (const part of song.parts) {
    if (part.tune) {
      let at = 0;
      for (const token of part.tune.join(" ").split(/\s+/)) {
        const [name, length] = token.split(":");
        const long = Number(length);
        if (name !== "-") note(mix, part.voice, hz(name), 0.05 + at * beat + human(), long * beat * 0.94, part.gain * (0.85 + random() * 0.15), part.pan);
        at += long;
      }
      if (Math.abs(at - beats) > 1e-6) throw new Error(`${song.id}: the ${part.voice} tune has ${at} beats, the chords ${beats}`);
      continue;
    }
    let at = 0;
    for (const chord of song.chords) {
      if (part.voice === "beat") {
        /* The first round of chords is played without the drum: the song walks in. */
        if (at >= 16) for (const [kind, when] of Object.entries(BEATS[part.play])) for (const b of when) hit(mix, kind, 0.05 + (at + b) * beat + human() / 2, part.gain, random);
      } else {
        for (const [s, when, long, loud] of PLAYING[part.play](chord.notes, chord.beats)) {
          note(mix, part.voice, hz(chord.notes[s]), 0.05 + (at + when) * beat + human() / 2, long * beat, part.gain * loud, part.pan);
        }
      }
      at += chord.beats;
    }
  }
  /* The end: the first chord once more, let ring. */
  for (const [i, name] of song.chords[0].notes.entries()) note(mix, song.parts[0].voice === "string" ? "string" : "piano", hz(name), 0.05 + beats * beat + i * 0.05, 2.4, 0.09);
  room(mix, song.room);
  return mix;
}

export function wav({ left, right }) {
  let top = 0;
  for (let i = 0; i < left.length; i++) top = Math.max(top, Math.abs(left[i]), Math.abs(right[i]));
  const out = Buffer.alloc(44 + left.length * 4);
  out.write("RIFF", 0); out.writeUInt32LE(36 + left.length * 4, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(RATE, 24); out.writeUInt32LE(RATE * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34);
  out.write("data", 36); out.writeUInt32LE(left.length * 4, 40);
  const fade = RATE * 1.5;
  for (let i = 0; i < left.length; i++) {
    const k = (Math.min(1, (left.length - i) / fade) * 0.8 * 32767) / top;
    out.writeInt16LE(Math.round(left[i] * k), 44 + i * 4);
    out.writeInt16LE(Math.round(right[i] * k), 46 + i * 4);
  }
  return out;
}

const folder = process.argv[2];
if (folder) {
  mkdirSync(folder, { recursive: true });
  const only = process.argv[3];
  for (const song of SONGS.filter((x) => !only || x.id === only)) writeFileSync(join(folder, `${song.id}.wav`), wav(perform(song)));
  writeFileSync(join(folder, "songs.json"), JSON.stringify(SONGS.map(({ id, name, mood }) => ({ id, name, mood }))));
}
