import { learnerId as deviceId, localDayOf } from "./learning/learningLog";
import { XpLedger } from "./xpLedger";

/**
 * XP earned today, per learner — for the Today card.
 *
 * Once a per-device tally kept beside the running total; now a view of the XP
 * ledger (`xpLedger.ts`), so the day's XP includes what the same child earned on
 * their other devices, and agrees with the profile and the weekly board.
 */
export const XpToday = {
  /** XP this learner earned on `day` (today by default). */
  get(learnerId: string, day: string = localDayOf(new Date())): number {
    return XpLedger.today(learnerId || deviceId, day);
  },

  /** Award XP. The app awards through `XpLedger.add`; kept for callers that count a cheer. */
  add(learnerId: string, xp: number, day: string = localDayOf(new Date())): void {
    XpLedger.add(learnerId || deviceId, xp, day);
  },

  subscribe(fn: () => void): () => void {
    return XpLedger.subscribe(fn);
  },
};
