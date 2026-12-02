/**
 * Where each child is on the Khmer Path — on the device first, synced as that
 * child's `khmerPath` document so another tablet and the parent see the same.
 *
 * One stamp per step per letter (a check stop has only `find`), and stamps only ever stay: the server merges
 * two devices' copies field by field (the earlier stamp wins, so "met on Monday"
 * is never moved to Tuesday by a second tablet). Whether a child *can write* a
 * letter is not kept here — that is the trace ladder's (`TraceProgress`).
 */

import { activeLearnerId } from "../lib/learning";
import { SyncEngine, storageKeyFor } from "../lib/sync";

export type PathStep = "meet" | "find" | "trace" | "read";

/** When each step of one letter was first done (ms). */
export type LetterRecord = Partial<Record<PathStep, number>>;
export type PathRecord = Record<string, LetterRecord>;

/** Every step a record can hold (merged field by field). `read` is only asked where a stop has reading published. */
export const PATH_STEPS: readonly PathStep[] = ["meet", "find", "trace", "read"];

const PREFIX = "koda_khmer_path_v1";
const listeners = new Set<() => void>();
let version = 0;

const keyFor = (learner: string) => storageKeyFor("khmerPath", learner)!;

function read(learner: string): PathRecord {
  try {
    const parsed = JSON.parse(localStorage.getItem(keyFor(learner)) ?? "{}");
    if (parsed && typeof parsed === "object") return parsed as PathRecord;
  } catch {
    /* a broken copy starts fresh rather than breaking the page */
  }
  return {};
}

function bump() {
  version++;
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  // Another tab, or a pull from another device, changed it.
  window.addEventListener("storage", (e) => {
    if (e.key === null || e.key.startsWith(PREFIX)) bump();
  });
}

/** Both copies, each stamp kept at its earliest. The same rule as the server's. */
export function mergePath(a: PathRecord, b: PathRecord): PathRecord {
  const out: PathRecord = { ...a };
  for (const [id, rec] of Object.entries(b)) {
    const have = out[id] ?? {};
    const merged: LetterRecord = { ...have };
    for (const step of PATH_STEPS) {
      const x = have[step];
      const y = rec?.[step];
      if (typeof y === "number" && (typeof x !== "number" || y < x)) merged[step] = y;
    }
    out[id] = merged;
  }
  return out;
}

/** A stop's key in the learner's record: Khmer's by its bare id (as children's records already hold it), another course's under the course. */
export const progressId = (course: string, stopId: string): string => (course === "km" ? stopId : `${course}:${stopId}`);

/** One course's view of a record: its stops, by their own ids. */
function courseRecord(record: PathRecord, course: string): PathRecord {
  if (course === "km") return Object.fromEntries(Object.entries(record).filter(([id]) => !id.includes(":")));
  const prefix = `${course}:`;
  return Object.fromEntries(Object.entries(record).filter(([id]) => id.startsWith(prefix)).map(([id, r]) => [id.slice(prefix.length), r]));
}

/** Where a path keeps progress: a course's stops in the learner's record, or (a preview) memory only. */
export interface PathProgressStore {
  all(): PathRecord;
  mark(stopId: string, step: PathStep, at?: number): void;
}

export const KhmerPathProgress = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  version: () => version,

  all(learner = activeLearnerId()): PathRecord {
    return read(learner);
  },

  /** One course's progress for the active learner, keyed by the course's own stop ids. */
  forCourse(course: string): PathProgressStore {
    return {
      all: () => courseRecord(read(activeLearnerId()), course),
      mark: (stopId, step, at = Date.now()) => KhmerPathProgress.mark(progressId(course, stopId), step, at),
    };
  },

  /** Mark one step of one letter done. Doing it again changes nothing. */
  mark(letterId: string, step: PathStep, at = Date.now(), learner = activeLearnerId()) {
    const record = read(learner);
    if (record[letterId]?.[step]) return;
    const next = { ...record, [letterId]: { ...record[letterId], [step]: at } };
    try {
      localStorage.setItem(keyFor(learner), JSON.stringify(next));
    } catch {
      /* storage full: the step still counts on screen until reload */
    }
    SyncEngine.recordDoc("khmerPath", learner, next as unknown as Record<string, unknown>, { learnerId: learner });
    bump();
  },
};
