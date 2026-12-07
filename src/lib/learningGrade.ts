import { useCallback, useSyncExternalStore } from "react";
import { isLearningGrade, type LearningGrade } from "../curriculum";
import { SyncEngine } from "./sync/engine";
import { nudgeKey, storageKeyFor } from "./sync/kinds";

export function readLearningGrade(learnerId: string | null | undefined): LearningGrade | null {
  if (!learnerId) return null;
  try {
    const key = storageKeyFor("learningGrade", learnerId)!;
    const grade: unknown = JSON.parse(localStorage.getItem(key) ?? "{}")?.grade;
    return isLearningGrade(grade) ? grade : null;
  } catch {
    return null;
  }
}

export function saveLearningGrade(learnerId: string, grade: LearningGrade | null): void {
  const key = storageKeyFor("learningGrade", learnerId)!;
  const body = { grade };
  try {
    localStorage.setItem(key, JSON.stringify(body));
  } catch {
    // An unavailable local store should not interrupt the learner.
    return;
  }
  SyncEngine.recordDoc("learningGrade", learnerId, body, { learnerId });
  nudgeKey(key);
}

export function useLearningGrade(learnerId: string | null | undefined): LearningGrade | null {
  const subscribe = useCallback((notify: () => void) => {
    if (!learnerId) return () => {};
    const key = storageKeyFor("learningGrade", learnerId)!;
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) notify();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [learnerId]);
  const snapshot = useCallback(() => readLearningGrade(learnerId), [learnerId]);
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
