/**
 * Sound names: each course's pieces named aloud (Khmer's ក, ជើងម, ស្រៈអែ …;
 * another course's letters), recorded or made by AI in the Language Studio.
 * Children hear them while spelling a Library book and on the language path.
 *
 * Per course, the list (piece → clip id, and another course's spoken names) is
 * small and kept in localStorage; a refresh has a deadline and a failure keeps
 * what the device had, so it works on the bus. The clips themselves are cached
 * like a book's recordings (`library/clips.ts`).
 *
 * Without a recording, a Khmer piece's name goes to the device's Khmer voice,
 * if it has one; without either, nothing is said and the name is still on screen.
 */

import { useEffect, useSyncExternalStore } from "react";
import { request } from "../lib/sync";
import { accessToken } from "../lib/sync/session";
import { clipUrl } from "../library/clips";
import { unitName } from "../library/data/khmerCoach";
import { say } from "../library/voice";

export interface CourseSoundNames {
  /** Piece → clip id. */
  voices: Readonly<Record<string, string>>;
  /** Piece → what is said for it (courses other than Khmer; Khmer's names are in the app). */
  names: Readonly<Record<string, string>>;
}

const KEY = (course: string) => `koda_sound_names_v1:${course}`;
/** Where the Library kept Khmer's recordings before they moved here: read once, so an offline phone keeps them. */
const LIBRARY_KEY = "koda_library_unit_voices_v1";
const DEADLINE_MS = 4_000;
const EMPTY: CourseSoundNames = { voices: {}, names: {} };
const listeners = new Set<() => void>();
const stores = new Map<string, CourseSoundNames>();
const inflight = new Map<string, Promise<void>>();
let version = 0;

const isRecord = (v: unknown): v is Record<string, string> => !!v && typeof v === "object" && !Array.isArray(v);

function read(course: string): CourseSoundNames {
  try {
    const raw = localStorage.getItem(KEY(course));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CourseSoundNames>;
      return { voices: isRecord(parsed.voices) ? parsed.voices : {}, names: isRecord(parsed.names) ? parsed.names : {} };
    }
    if (course === "km") {
      const old = JSON.parse(localStorage.getItem(LIBRARY_KEY) ?? "{}");
      if (isRecord(old)) return { voices: old, names: {} };
    }
  } catch {
    /* a broken copy is no copy */
  }
  return EMPTY;
}

function get(course: string): CourseSoundNames {
  let s = stores.get(course);
  if (!s) {
    s = read(course);
    stores.set(course, s);
  }
  return s;
}

function set(course: string, next: CourseSoundNames) {
  stores.set(course, next);
  try {
    localStorage.setItem(KEY(course), JSON.stringify(next));
  } catch {
    /* a full disk keeps the list in memory */
  }
  version++;
  listeners.forEach((l) => l());
}

const fromServer = (body: Partial<CourseSoundNames> | null | undefined): CourseSoundNames => ({
  voices: isRecord(body?.voices) ? body.voices : {},
  names: isRecord(body?.names) ? body.names : {},
});

export const SoundNames = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  version: () => version,
  of: get,
  clipFor: (course: string, unit: string): string | undefined => get(course).voices[unit],
  /** What is said for a piece: Khmer's classroom name, another course's own name, else the piece itself. */
  spoken: (course: string, unit: string): string => (course === "km" ? unitName(unit) : get(course).names[unit] || unit),

  /** Ask the server. Resolves either way; a failure keeps the list as it was. */
  refresh(course: string): Promise<void> {
    let p = inflight.get(course);
    if (!p) {
      p = (async () => {
        const body = await request<CourseSoundNames>(`/sound-names/${encodeURIComponent(course)}`, { token: (await accessToken()) ?? null, timeoutMs: DEADLINE_MS });
        set(course, fromServer(body));
      })()
        .catch(() => {
          /* offline or signed out: the stored list stands */
        })
        .finally(() => inflight.delete(course));
      inflight.set(course, p);
    }
    return p;
  },

  /** Record (or, with null, forget) a piece's clip, and/or set its spoken name. Language Studio editors; the server checks. */
  async save(course: string, unit: string, changes: { clip?: string | null; name?: string | null }): Promise<void> {
    const body = await request<CourseSoundNames>(`/sound-names/${encodeURIComponent(course)}`, {
      method: "PUT",
      token: (await accessToken()) ?? null,
      body: { unit, ...changes },
    });
    set(course, fromServer(body));
  },

  /** For tests. */
  reset(course: string, next: Partial<CourseSoundNames> = {}) {
    set(course, fromServer(next));
  },
};

/** A course's sound names, kept fresh while a screen that uses them is open. */
export function useSoundNames(course: string): CourseSoundNames {
  useSyncExternalStore(SoundNames.subscribe, SoundNames.version, SoundNames.version);
  useEffect(() => {
    void SoundNames.refresh(course);
  }, [course]);
  return get(course);
}

/** Fetch the recordings for these pieces now, so they play offline later. */
export function prefetchUnits(units: readonly string[], course = "km"): void {
  for (const u of new Set(units)) {
    const clip = get(course).voices[u];
    if (clip) void clipUrl(clip);
  }
}

/** Say a Khmer piece's name: its recording, else the device's Khmer voice, else nothing. */
export const sayUnit = (unit: string): Promise<boolean> => say(unitName(unit), "km", get("km").voices[unit]);
