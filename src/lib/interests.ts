import { useSyncExternalStore } from "react";
import { SyncEngine } from "./sync/engine";
import { storageKeyFor, nudgeKey } from "./sync/kinds";
import type { Topic } from "./topics";

export const INTERESTS = [
  "animals",
  "nature",
  "food",
  "drawing",
  "shapes",
  "numbers",
  "family",
  "places",
] as const satisfies readonly Topic[];
export type Interest = (typeof INTERESTS)[number];
const keyFor = (learner: string) => storageKeyFor("interests", learner)!;

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
}

function storedInterests(learner: string): string | null {
  try {
    return localStorage.getItem(keyFor(learner));
  } catch {
    return null;
  }
}

export function readInterests(learner: string): Interest[] | null {
  return parseInterests(storedInterests(learner));
}

export function useInterests(learner: string): Interest[] | null {
  return parseInterests(useSyncExternalStore(subscribe, () => storedInterests(learner), () => null));
}

function parseInterests(raw: string | null): Interest[] | null {
  if (!raw) return null;
  try {
    const topics = JSON.parse(raw)?.topics;
    return Array.isArray(topics) ? INTERESTS.filter((id) => topics.includes(id)).slice(0, 5) : null;
  } catch {
    return null;
  }
}

export function saveInterests(learner: string, topics: Interest[]) {
  const key = keyFor(learner);
  const body = { topics };
  try {
    localStorage.setItem(key, JSON.stringify(body));
    nudgeKey(key);
  } catch {
    /* Still queue the selection for other devices. */
  }
  SyncEngine.recordDoc("interests", learner, body, { learnerId: learner });
}
