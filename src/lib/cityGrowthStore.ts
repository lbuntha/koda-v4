import { earnedDays, mergeGrowth, type GrowthDays } from "./cityGrowth";
import { LearningLog } from "./learning/learningLog";
import { SessionAPI, SyncEngine } from "./sync";
import { nudgeKey, storageKeyFor } from "./sync/kinds";

export function readGrowth(learner: string): GrowthDays {
  try {
    return mergeGrowth({}, JSON.parse(localStorage.getItem(storageKeyFor("cityGrowth", learner)!) ?? "{}"));
  } catch { return {}; }
}

export function installCityGrowth() {
  return LearningLog.onRecord(event => {
    const earned = earnedDays(event);
    if (!Object.keys(earned).length) return;
    const learnerId = event.learnerId;
    const before = readGrowth(learnerId);
    const next = mergeGrowth(before, earned);
    if (JSON.stringify(next) === JSON.stringify(before)) return;
    const key = storageKeyFor("cityGrowth", learnerId)!;
    localStorage.setItem(key, JSON.stringify(next));
    nudgeKey(key);
    if (SessionAPI.current()?.learnerId === learnerId) {
      SyncEngine.recordDoc("cityGrowth", learnerId, next, { learnerId });
    }
  });
}
