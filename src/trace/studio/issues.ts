/**
 * How many checks each item still fails, for lists of hundreds.
 *
 * A picture's check looks at about a million cells, so checking every picture
 * before drawing a list froze the Studio for many seconds. Here a slow item is
 * checked in turn while the page stays usable, and its answer is kept on the
 * device until the item is changed.
 */

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { testFault } from "./autoTest";
import { runChecks, slowToCheck, type CheckId } from "./checks";
import type { TraceDraft } from "./drafts";

export interface Issues {
  count: number;
  /** All that is left is Koda's own writing test and someone's look: nothing is wrong with it. */
  onlyLook: boolean;
}

const KEY = "koda_trace_studio_checks_v1";
type Saved = Record<string, [updatedAt: number, count: number]>;

const known = new WeakMap<TraceDraft, Issues>();
const listeners = new Set<() => void>();
let version = 0;
let queue: TraceDraft[] = [];
let running = false;
let saved: Saved | null = null;
let keeping: ReturnType<typeof setTimeout> | undefined;

function kept(): Saved {
  if (saved) return saved;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Saved;
  } catch {
    saved = {};
  }
  return saved;
}

function keep(d: TraceDraft, count: number) {
  kept()[d.item.id] = [d.updatedAt, count];
  clearTimeout(keeping);
  keeping = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      /* worked out again next time */
    }
  }, 1000);
}

function check(d: TraceDraft): Issues {
  const failed: CheckId[] = runChecks(d).filter((c) => !c.ok).map((c) => c.id);
  const out = { count: failed.length, onlyLook: failed.length > 0 && failed.every((id) => id === "looked" || id === "tested") && testFault(d) === null };
  known.set(d, out);
  return out;
}

/** The answer if it is known or quick to work out; null while a picture waits its turn. */
export function issuesOf(d: TraceDraft): Issues | null {
  const have = known.get(d);
  if (have) return have;
  if (!slowToCheck(d.item)) return check(d);
  const before = kept()[d.item.id];
  if (!before || before[0] !== d.updatedAt) return null;
  const out = { count: before[1], onlyLook: false };
  known.set(d, out);
  return out;
}

function work() {
  const d = queue.shift();
  if (!d || listeners.size === 0) {
    running = false;
    return;
  }
  if (!issuesOf(d)) {
    keep(d, check(d).count);
    version++;
    listeners.forEach((l) => l());
  }
  setTimeout(work, 0);
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** Checks for the items a list shows: `wanted` are worked out in order, the ones on screen first. */
export function useIssues(wanted: readonly TraceDraft[]): (d: TraceDraft) => Issues | null {
  const at = useSyncExternalStore(subscribe, () => version);
  useEffect(() => {
    queue = wanted.filter((d) => !issuesOf(d));
    if (running || queue.length === 0) return;
    running = true;
    setTimeout(work, 0);
  }, [wanted]);
  return useCallback((d: TraceDraft) => issuesOf(d), [at]); // eslint-disable-line react-hooks/exhaustive-deps -- a new answer is a new function, so lists built from it are rebuilt
}
