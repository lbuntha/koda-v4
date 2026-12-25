import { useSyncExternalStore } from "react";
import type { Texts } from "../contentLanguages";
import { request } from "../sync/api";
import { accessToken } from "../sync/session";
import { MOODS, type Mood } from "./scenes";

/** One published song. `file` is the hash of its bytes, so a file never changes. */
export interface Track {
  id: string;
  name: Texts;
  mood: Mood;
  file: string;
  seconds: number;
  bytes: number;
}

const KEY = "koda_music_tracks_v1";
/** Asked for again after this long, so a song the owner turned off goes quiet the same day. */
const FRESH_MS = 60 * 60 * 1000;

const isTrack = (v: unknown): v is Track => {
  const t = v as Partial<Track> | null;
  return typeof t?.id === "string" && MOODS.includes(t.mood as Mood) && /^[0-9a-f]{64}$/.test(t.file ?? "") && typeof t.bytes === "number";
};
export const parseTracks = (raw: unknown): Track[] => (Array.isArray(raw) ? raw.filter(isTrack) : []);

const load = (): Track[] => {
  try {
    return parseTracks(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
};

let tracks = load();
let askedAt = 0;
const listeners = new Set<() => void>();

export const currentTracks = (): readonly Track[] => tracks;
export const tracksOf = (mood: Mood): Track[] => tracks.filter((t) => t.mood === mood);

/** Ask for the list, at most once an hour. Quiet offline: the kept list stands. */
export async function refreshTracks(force = false): Promise<void> {
  if (!force && Date.now() - askedAt < FRESH_MS) return;
  askedAt = Date.now();
  try {
    const token = await accessToken();
    if (!token) throw new Error("signed out");
    const next = parseTracks((await request<{ tracks: unknown }>("/music", { token })).tracks);
    if (JSON.stringify(next) === JSON.stringify(tracks)) return;
    tracks = next;
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    askedAt = 0;
  }
  listeners.forEach((changed) => changed());
}

const subscribe = (changed: () => void) => {
  listeners.add(changed);
  return () => void listeners.delete(changed);
};
export const useTracks = (): readonly Track[] => useSyncExternalStore(subscribe, currentTracks, currentTracks);
