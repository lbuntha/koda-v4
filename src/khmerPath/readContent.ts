/**
 * The Khmer Path's published reading content, on this device.
 *
 * Offline first: what was last downloaded is kept in storage and used at once;
 * a refresh runs in the background (with a deadline) when the path opens, and
 * a failed one changes nothing. Content, not progress: the same for every
 * child on the device, so it is kept once, not per learner.
 */

import { useEffect, useSyncExternalStore } from "react";
import { accessToken, request } from "../lib/sync";
import type { StopContent } from "./content";
import { isPhoto, photoUrl } from "../library/photos";
import { prefetchClips } from "../library/clips";

export type PublishedStop = StopContent & { id: string; rev: number };

const KEY = "koda_khmer_path_read_v1";
const DEADLINE_MS = 8_000;
const listeners = new Set<() => void>();
let version = 0;
let refreshing: Promise<void> | null = null;

function load(): Record<string, PublishedStop> {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, PublishedStop>;
  } catch {
    /* a broken copy is as good as none */
  }
  return {};
}

let current = load();

function set(next: Record<string, PublishedStop>) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or off: the content still works this session */
  }
  version++;
  listeners.forEach((l) => l());
}

/** Every photo and recording the published stops use. */
export function mediaOf(stops: readonly PublishedStop[]): { photos: string[]; clips: string[] } {
  const words = stops.flatMap((s) => [...s.words, ...s.build, ...(s.meet?.word ? [s.meet.word] : [])]);
  const pictures = [...words.map((w) => w.picture), ...stops.flatMap((s) => s.sentences.flatMap((x) => x.pictures ?? []))];
  const clips = [...words.map((w) => w.audio), ...stops.flatMap((s) => s.sentences.map((x) => x.audio)), ...stops.flatMap((s) => Object.values(s.soundAudio ?? {}))];
  return {
    photos: [...new Set(pictures.filter((p): p is string => isPhoto(p)))],
    clips: [...new Set(clips.filter((c): c is string => Boolean(c)))],
  };
}

/** True when a stop has something to read. */
export const hasRead = (stop: PublishedStop | undefined): stop is PublishedStop =>
  Boolean(stop && (stop.sounds.length || stop.words.length || stop.sentences.length || stop.build.length));

export const ReadContent = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  version: () => version,
  all: (): Readonly<Record<string, PublishedStop>> => current,
  get: (stopId: string): PublishedStop | undefined => current[stopId],

  /** Download what is published now. Quiet on failure: the stored copy stays. */
  refresh(): Promise<void> {
    refreshing ??= (async () => {
      try {
        const token = await accessToken();
        if (!token) return;
        const { stops } = await request<{ stops: PublishedStop[] }>("/khmer-path/stops", { token, timeoutMs: DEADLINE_MS });
        set(Object.fromEntries(stops.map((s) => [s.id, s])));
        // Kept on the device now, while there is a connection, so the path works offline later.
        const media = mediaOf(stops);
        for (const p of media.photos) void photoUrl(p);
        if (media.clips.length) void prefetchClips(media.clips);
      } catch {
        /* offline or the server is away: keep what we have */
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  },

  /** For tests. */
  replace(stops: PublishedStop[]) {
    set(Object.fromEntries(stops.map((s) => [s.id, s])));
  },
};

/** The published content, refreshed once when a screen using it opens. */
export function useReadContent(): Readonly<Record<string, PublishedStop>> {
  useSyncExternalStore(ReadContent.subscribe, ReadContent.version);
  useEffect(() => {
    void ReadContent.refresh();
  }, []);
  return ReadContent.all();
}
