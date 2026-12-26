import { useSyncExternalStore } from "react";
import { currentLearnerId } from "../learnerProgress";
import { SyncEngine } from "../sync/engine";
import { nudgeKey, storageKeyFor } from "../sync/kinds";
import { SessionAPI } from "../sync/session";

/**
 * "Where do I start?" — a child's own starting lesson in one skill.
 *
 * Set by the placement check (a few quick questions, no help), per learner and
 * per skill. Kept on this device and synced, so the child's other devices begin
 * in the same place and a parent sees where that is. It only moves where
 * Continue and Today's plan begin, and opens the lessons before it: nothing is
 * marked done, so the report still says, truthfully, which lessons the child
 * has played.
 */

export interface Placement {
  skillId: string;
  /** The course level the child starts at. */
  level: number;
  /** When it was found, epoch ms. */
  at: number;
}

type Store = Record<string, { level: number; at: number }>;

const keyOf = (learner: string) => storageKeyFor("placement", learner)!;

/* Kept under another name before it synced: moved over once, as the app opens,
   because `read` runs for every lesson on a path and must stay one lookup. */
const OLD_KEY = "koda:placement:";
function moveOldPlacements(): void {
  try {
    for (const old of Object.keys(localStorage).filter((name) => name.startsWith(OLD_KEY))) {
      const key = keyOf(old.slice(OLD_KEY.length));
      if (localStorage.getItem(key) === null) localStorage.setItem(key, localStorage.getItem(old)!);
      localStorage.removeItem(old);
    }
  } catch {
    /* No storage, nothing to move. */
  }
}
moveOldPlacements();

function read(learner = currentLearnerId()): Store {
  try {
    return JSON.parse(localStorage.getItem(keyOf(learner)) ?? "{}") as Store;
  } catch {
    return {};
  }
}

/** The course level this child starts this skill at, or null when never placed. */
export function placementFor(skillId: string, learner?: string): number | null {
  return read(learner)[skillId]?.level ?? null;
}

/** The start found most recently for this learner, in any skill. */
export function latestPlacement(learner: string): Placement | null {
  const [found] = Object.entries(read(learner)).sort(([, a], [, b]) => b.at - a.at);
  return found ? { skillId: found[0], ...found[1] } : null;
}

export function savePlacement(skillId: string, level: number | null, learner = currentLearnerId()): void {
  const store = read(learner);
  if (level === null) delete store[skillId];
  else store[skillId] = { level, at: Date.now() };
  try {
    localStorage.setItem(keyOf(learner), JSON.stringify(store));
  } catch {
    /* Private mode: the check still placed them for this visit. */
  }
  /* Only the signed-in learner's own record: the server refuses any other. */
  if (SessionAPI.current()?.learnerId === learner) SyncEngine.recordDoc("placement", learner, store, { learnerId: learner });
  nudgeKey(keyOf(learner));
}

let version = 0;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key && !event.key.startsWith(keyOf(""))) return;
    version += 1;
    listeners.forEach((listener) => listener());
  });
}
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

/** Re-render when any placement is saved: here, in another tab, or on another device. */
export const usePlacements = (): number => useSyncExternalStore(subscribe, () => version, () => 0);

/** Re-render when this skill's placement changes. */
export function usePlacement(skillId: string): number | null {
  return useSyncExternalStore(subscribe, () => placementFor(skillId), () => null);
}

/* ------------------------------------------------------------- the check -- */

/**
 * Which lesson to try next, IXL-diagnostic style but small: a binary search
 * over the skill's teaching lessons, at most `MAX_PROBES` lessons of
 * `PROBE_QUESTIONS` questions each (six questions in all).
 *
 * A lesson is passed when every question in it is right first time with no
 * help; anything less and the child starts there or before. `low` is the first
 * lesson not yet known to be passed, `high` the first known to be failed.
 */
export const PROBE_QUESTIONS = 2;
export const MAX_PROBES = 3;

export interface PlacementState {
  count: number;
  low: number;
  high: number;
  probes: { index: number; passed: boolean }[];
  /** Where to ask first. Without one, the middle of the path. */
  first?: number;
}

export const startPlacement = (count: number, first?: number): PlacementState => ({ count, low: 0, high: count, probes: [], first });

/** The lesson index to try now, or null when the check is over. */
export function nextProbe(state: PlacementState): number | null {
  if (state.probes.length >= MAX_PROBES || state.low >= state.high) return null;
  if (!state.probes.length && state.first !== undefined) return Math.min(state.first, state.count - 1);
  return Math.floor((state.low + state.high) / 2);
}

export function recordProbe(state: PlacementState, index: number, passed: boolean): PlacementState {
  return {
    ...state,
    low: passed ? Math.max(state.low, index + 1) : state.low,
    high: passed ? state.high : Math.min(state.high, index),
    probes: [...state.probes, { index, passed }],
  };
}

/** Where the child starts: the first lesson not shown to be passed (capped to the last). */
export const placedAt = (state: PlacementState): number => Math.min(state.low, Math.max(0, state.count - 1));
