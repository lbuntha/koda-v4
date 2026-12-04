/**
 * A language path on this device: the course's units, and the published
 * content of the units a child has reached (docs/LANGUAGE_PATH_PLAN.md).
 *
 * Built for scale and for a connection that drops:
 *  - the course index (units, their stops, no content) is small and comes first;
 *  - a unit's content is downloaded when the child gets near it (their unit and
 *    the next), and the units behind them now and then, never the whole course;
 *  - everything is kept in storage and used at once; a refresh runs in the
 *    background with a deadline, and a failed one changes nothing.
 *
 * Content, not progress: the same for every child on the device, kept once.
 */

import { useEffect, useSyncExternalStore } from "react";
import { accessToken, request } from "../lib/sync";
import type { StopContent } from "./content";
import { normalizeContent } from "./items";
import { isPhoto, photoUrl } from "../library/photos";
import { prefetchClips } from "../library/clips";
import { courseFallback, type CourseInfo, type CourseView } from "./course";

export type PublishedStop = StopContent & { id: string; rev: number; steps?: string[] };

export interface UnitTag {
  framework: string;
  stage: string;
  code: string;
  label: string;
}

/** A unit of a course, as the index lists it: which stops, in which order. */
export interface PathUnit {
  id: string;
  order: number;
  title: Record<string, string>;
  stops: string[];
  tags: UnitTag[];
  /** Who the unit is for, [from, to] years old; none: every age. */
  ages?: [number, number] | null;
  /** The symbol of each published stop that is not a built-in letter (a vowel's ា), so the path can draw it before the unit downloads. */
  symbols?: Record<string, string>;
}

interface Stored {
  /** Units by course, in order. */
  index: Record<string, PathUnit[]>;
  /** Published stops by unit (`unitKey`), which course they are in (Khmer when unsaid), and when they were fetched. */
  units: Record<string, { stops: PublishedStop[]; at: number; course?: string }>;
  /** Every live course's settings, as the index last listed them. */
  courses?: CourseInfo[];
}

/** Where a unit's content is kept: Khmer's by its own id (as phones already keep it), another course's under the course. */
const unitKey = (course: string, unit: string) => (course === "km" ? unit : `${course}/${unit}`);

const KEY = "koda_path_content_v1";
/** What the first Khmer Path kept (every published stop at once), read once so an offline phone keeps it. */
const OLD_KEY = "koda_khmer_path_read_v1";
const EARLIER = "_earlier";
const DEADLINE_MS = 8_000;
/** Units the child has already passed are fetched again at most this often. */
const STALE_MS = 6 * 60 * 60 * 1000;

const listeners = new Set<() => void>();
let version = 0;
const refreshing = new Map<string, Promise<void>>();

function load(): Stored {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (parsed && typeof parsed === "object" && parsed.index && parsed.units) return parsed as Stored;
    const old = JSON.parse(localStorage.getItem(OLD_KEY) ?? "null");
    if (old && typeof old === "object" && !Array.isArray(old)) return { index: {}, units: { [EARLIER]: { stops: Object.values(old) as PublishedStop[], at: 0 } } };
  } catch {
    /* a broken copy is as good as none */
  }
  return { index: {}, units: {} };
}

/** Stops by course, then by id: two courses may both have a `check-1`. */
function merge(s: Stored): Record<string, Record<string, PublishedStop>> {
  const out: Record<string, Record<string, PublishedStop>> = {};
  // The earlier copy first, so a unit fetched since wins.
  const ids = Object.keys(s.units).sort((a, b) => Number(b === EARLIER) - Number(a === EARLIER));
  // Content saved on this phone may be in the first Khmer Path's shape (km, en): read it in the shared one.
  for (const id of ids) {
    const course = (out[s.units[id].course ?? "km"] ??= {});
    for (const stop of s.units[id].stops) course[stop.id] = { ...stop, ...normalizeContent(stop) } as PublishedStop;
  }
  return out;
}

const NONE: Readonly<Record<string, PublishedStop>> = Object.freeze({});

let state = load();
let byStop = merge(state);

function set(next: Stored) {
  state = next;
  byStop = merge(next);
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
  const words = stops.flatMap((s) => [...s.words, ...s.build, ...(s.meet?.word ? [s.meet.word] : []), ...(s.meet?.more ?? [])]);
  const pictures = [...words.map((w) => w.picture), ...stops.flatMap((s) => s.sentences.flatMap((x) => x.pictures ?? []))];
  // The help meanings' voices too, so a learner hears them offline.
  const helpClips = [...words, ...stops.flatMap((s) => s.sentences)].flatMap((x) => Object.values(x.help ?? {}).map((h) => h?.audio));
  const clips = [...words.map((w) => w.audio), ...stops.flatMap((s) => s.sentences.map((x) => x.audio)), ...stops.flatMap((s) => Object.values(s.soundAudio ?? {})), ...helpClips];
  return {
    photos: [...new Set(pictures.filter((p): p is string => isPhoto(p)))],
    clips: [...new Set(clips.filter((c): c is string => Boolean(c)))],
  };
}

export async function cacheStopMedia(stops: readonly PublishedStop[], letterClips: readonly string[] = []): Promise<void> {
  const media = mediaOf(stops);
  const clips = [...new Set([...media.clips, ...letterClips])];
  await Promise.allSettled([
    ...media.photos.map((picture) => photoUrl(picture)),
    ...(clips.length ? [prefetchClips(clips)] : []),
  ]);
}

/** True when a stop has something to read. */
export const hasRead = (stop: PublishedStop | undefined): stop is PublishedStop =>
  Boolean(stop && (stop.sounds.length || stop.words.length || stop.sentences.length || stop.build.length));

/**
 * Which units to fetch now: the child's unit and the next always; the ones
 * behind them when stale (or never fetched); one further on only if this phone
 * already has it (opened early) and it is stale.
 */
export function unitsToFetch(units: readonly PathUnit[], reached: number, fetchedAt: (id: string) => number | undefined, now = Date.now()): string[] {
  const here = Math.max(0, Math.min(reached, units.length - 1));
  const stale = (id: string, at = fetchedAt(id)) => now - (at ?? 0) > STALE_MS;
  return units
    .filter((u, i) => i === here || i === here + 1 || (i < here && stale(u.id)) || (i > here + 1 && fetchedAt(u.id) !== undefined && stale(u.id)))
    .map((u) => u.id);
}

async function fetchUnit(course: string, unit: string, token: string): Promise<PublishedStop[] | null> {
  try {
    const { stops } = await request<{ stops: PublishedStop[] }>(`/paths/${course}/units/${unit}`, { token, timeoutMs: DEADLINE_MS });
    return stops;
  } catch {
    return null;
  }
}

export const ReadContent = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  version: () => version,
  all: (course = "km"): Readonly<Record<string, PublishedStop>> => byStop[course] ?? NONE,
  get: (stopId: string, course = "km"): PublishedStop | undefined => byStop[course]?.[stopId],
  /** Every live course this device has heard of (none before the first download). */
  courses: (): readonly CourseInfo[] => state.courses ?? [],
  /** A course's units as last downloaded. Null before the first download. */
  units: (course: string): readonly PathUnit[] | null => state.index[course] ?? null,

  /**
   * Download the course index, then the units near `reached` (the index of
   * the unit the child is in). Quiet on failure: the stored copy stays.
   */
  refresh(course = "km", reached: (units: readonly PathUnit[]) => number = () => 0): Promise<void> {
    const running = refreshing.get(course);
    if (running) return running;
    const job = (async () => {
      try {
        const token = await accessToken();
        if (!token) return;
        const { courses } = await request<{ courses: (CourseInfo & { units: PathUnit[] })[] }>("/paths/courses", { token, timeoutMs: DEADLINE_MS });
        const units = courses.find((c) => c.id === course)?.units ?? [];
        const infos = courses.map(({ units: _units, ...c }) => ({ ...courseFallback(c.id), ...c }));
        set({ ...state, courses: infos, index: { ...state.index, [course]: units } });
        const wanted = unitsToFetch(units, reached(units), (id) => state.units[unitKey(course, id)]?.at);
        const got = await Promise.all(wanted.map(async (id) => [id, await fetchUnit(course, id, token)] as const));
        const fresh = got.filter((g): g is readonly [string, PublishedStop[]] => g[1] !== null);
        if (!fresh.length) return;
        // Units no longer in any course are dropped with their content, and the
        // first Khmer Path's copy once this course's units have come down.
        const live = new Set(Object.entries(state.index).flatMap(([c, us]) => us.map((u) => unitKey(c, u.id))));
        const kept = Object.entries(state.units).filter(([id]) => live.has(id));
        const at = Date.now();
        const fetched = fresh.map(([id, stops]) => [unitKey(course, id), { stops, at, ...(course === "km" ? {} : { course }) }] as const);
        set({ ...state, units: Object.fromEntries([...kept, ...fetched]) });
        // Kept on the device now, while there is a connection, so the path works offline later.
        void cacheStopMedia(fresh.flatMap(([, stops]) => stops));
      } catch {
        /* offline or the server is away: keep what we have */
      } finally {
        refreshing.delete(course);
      }
    })();
    refreshing.set(course, job);
    return job;
  },

  /** For tests: these stops as one course's content (other courses kept), and optionally its index and settings. */
  replace(stops: PublishedStop[], units?: PathUnit[], course = "km", info?: CourseInfo) {
    const others = Object.entries(state.units).filter(([, u]) => (u.course ?? "km") !== course);
    const index = { ...state.index };
    if (units) index[course] = units;
    else delete index[course];
    const courses = [...(state.courses ?? []).filter((c) => c.id !== course), ...(info ? [info] : [])];
    set({ index, courses, units: Object.fromEntries([...others, [unitKey(course, "_test"), { stops, at: Date.now(), ...(course === "km" ? {} : { course }) }]]) });
  },
};

/** The published content, refreshed when a screen using it opens, and again when the child reaches a new unit. */
export function useReadContent(course = "km", reached: (units: readonly PathUnit[]) => number = () => 0, reachedKey = ""): Readonly<Record<string, PublishedStop>> {
  useSyncExternalStore(ReadContent.subscribe, ReadContent.version);
  useEffect(() => {
    void ReadContent.refresh(course, reached);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on the course or a new unit, not on every render's function
  }, [course, reachedKey]);
  return ReadContent.all(course);
}

/** A live course as the path plays it: its settings (as last downloaded), units and content, refreshed as the child goes. */
export function useCourseView(course: string, reached: (units: readonly PathUnit[]) => number = () => 0, reachedKey = ""): CourseView {
  const content = useReadContent(course, reached, reachedKey);
  const units = ReadContent.units(course);
  const info = ReadContent.courses().find((c) => c.id === course) ?? courseFallback(course);
  return { ...info, units, content };
}

/** A course's units, as last downloaded (null before the first download). */
export function usePathUnits(course = "km"): readonly PathUnit[] | null {
  useSyncExternalStore(ReadContent.subscribe, ReadContent.version);
  return ReadContent.units(course);
}
