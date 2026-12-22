import { earnedDays, mergeGrowth, type GrowingPlace, type GrowthDays } from "./cityGrowth";
import { LearningLog } from "./learning/learningLog";
import { SessionAPI, SyncEngine } from "./sync";
import { nudgeKey, storageKeyFor } from "./sync/kinds";

export function readGrowth(learner: string): GrowthDays {
  try {
    return mergeGrowth({}, JSON.parse(localStorage.getItem(storageKeyFor("cityGrowth", learner)!) ?? "{}"));
  } catch { return {}; }
}

const lastKey = (learner: string) => "koda_city_last_v1__" + learner;

/** SC13-06: this device's last learning day per place. Display only, not synced. */
export function readLastDays(learner: string): Partial<Record<GrowingPlace, string>> {
  try {
    const raw = JSON.parse(localStorage.getItem(lastKey(learner)) ?? "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch { return {}; }
}

function noteLastDays(learner: string, earned: GrowthDays) {
  const last = readLastDays(learner);
  let changed = false;
  for (const [place, days] of Object.entries(earned) as [GrowingPlace, string[]][]) {
    const day = days[0];
    if (day && !(last[place] && last[place]! >= day)) { last[place] = day; changed = true; }
  }
  if (!changed) return;
  try {
    localStorage.setItem(lastKey(learner), JSON.stringify(last));
    nudgeKey(lastKey(learner));
  } catch { /* private browsing */ }
}

export function installCityGrowth() {
  return LearningLog.onRecord(event => {
    const earned = earnedDays(event);
    if (!Object.keys(earned).length) return;
    const learnerId = event.learnerId;
    noteLastDays(learnerId, earned);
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
