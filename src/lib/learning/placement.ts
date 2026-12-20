import { useSyncExternalStore } from "react";
import { currentLearnerId } from "../learnerProgress";

/**
 * "Where do I start?" — a child's own starting lesson in one skill.
 *
 * Set by the placement check (a few quick questions, no help), per learner and
 * per skill, kept on this device. It only moves where Continue and Today's plan
 * begin, and opens the lessons before it: nothing is marked done, so the report
 * still says, truthfully, which lessons the child has played.
 */

const key = (learner: string) => `koda:placement:${learner}`;
const EVENT = "koda:placement";

type Store = Record<string, { level: number; at: number }>;

function read(learner = currentLearnerId()): Store {
  try {
    return JSON.parse(localStorage.getItem(key(learner)) ?? "{}") as Store;
  } catch {
    return {};
  }
}

/** The course level this child starts this skill at, or null when never placed. */
export function placementFor(skillId: string, learner?: string): number | null {
  return read(learner)[skillId]?.level ?? null;
}

export function savePlacement(skillId: string, level: number | null, learner = currentLearnerId()): void {
  const store = read(learner);
  if (level === null) delete store[skillId];
  else store[skillId] = { level, at: Date.now() };
  try {
    localStorage.setItem(key(learner), JSON.stringify(store));
  } catch {
    /* Private mode: the check still placed them for this visit. */
  }
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (notify: () => void) => {
  window.addEventListener(EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(EVENT, notify);
    window.removeEventListener("storage", notify);
  };
};

/** Re-render when a placement is saved (this tab or another). */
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
}

export const startPlacement = (count: number): PlacementState => ({ count, low: 0, high: count, probes: [] });

/** The lesson index to try now, or null when the check is over. */
export function nextProbe(state: PlacementState): number | null {
  if (state.probes.length >= MAX_PROBES || state.low >= state.high) return null;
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
