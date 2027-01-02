import { ALL_KINDS, type AnyKind } from "../../kit/world3d/hunt";
import { currentLearnerId } from "../../../lib/learnerProgress";

/** What this learner has found in the big places, kept on the device like a personal best. */
const keyOf = (learner: string) => `koda.hide-and-seek.found.v1.${learner}`;

export function readFinds(learner = currentLearnerId()): ReadonlySet<AnyKind> {
  try {
    const list: unknown = JSON.parse(window.localStorage.getItem(keyOf(String(learner))) ?? "[]");
    return new Set(Array.isArray(list) ? ALL_KINDS.filter((kind) => list.includes(kind)) : []);
  } catch {
    return new Set();
  }
}

/** Keeps one more. Says whether it is new. */
export function addFind(kind: AnyKind, learner = currentLearnerId()): boolean {
  const finds = readFinds(learner);
  if (finds.has(kind)) return false;
  try {
    window.localStorage.setItem(keyOf(String(learner)), JSON.stringify([...finds, kind]));
  } catch {
    /* Storage is blocked: it still counts for this game. */
  }
  return true;
}
