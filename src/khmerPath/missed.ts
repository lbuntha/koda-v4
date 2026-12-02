/**
 * Letters a learner tapped wrong first, per course, so a later check brings
 * them back (short, spaced review). Kept on this device only: it is a nudge,
 * and a new tablet starting without it loses nothing a child earned.
 */

import { activeLearnerId } from "../lib/learning";

const PREFIX = "koda_path_missed_v1";
type Store = Record<string, Record<string, number>>;

const keyFor = (learner: string) => `${PREFIX}:${learner}`;

function read(learner: string): Store {
  try {
    const parsed = JSON.parse(localStorage.getItem(keyFor(learner)) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Store) : {};
  } catch {
    return {};
  }
}

function write(learner: string, store: Store) {
  try {
    localStorage.setItem(keyFor(learner), JSON.stringify(store));
  } catch {
    /* storage full: review is a nudge, nothing breaks */
  }
}

export const Missed = {
  /** The learner tapped something else first when this letter was asked. */
  mark(course: string, letterId: string, at = Date.now(), learner = activeLearnerId()) {
    const store = read(learner);
    write(learner, { ...store, [course]: { ...store[course], [letterId]: at } });
  },
  /** Found first time on review: no longer brought back. */
  clear(course: string, letterId: string, learner = activeLearnerId()) {
    const store = read(learner);
    if (!store[course]?.[letterId]) return;
    const rest = { ...store[course] };
    delete rest[letterId];
    write(learner, { ...store, [course]: rest });
  },
  /** Up to `n` missed letters, newest first. */
  recent(course: string, n: number, learner = activeLearnerId()): string[] {
    return Object.entries(read(learner)[course] ?? {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([id]) => id);
  },
};
