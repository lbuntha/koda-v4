import { currentLearnerId } from "../../lib/learnerProgress";

// A device-local record, scoped to the learner and skill that started the round.
export function personalBests(skill: string, owner = currentLearnerId()) {
  const key = (event: string) => "koda.best." + JSON.stringify([owner, skill, event]);
  function read(event: string) {
    try {
      const value = Number(localStorage.getItem(key(event)));
      return Number.isFinite(value) && value > 0 ? value : undefined;
    } catch { return undefined; }
  }
  return {
    read,
    record(event: string, ms: number) {
      if (!Number.isFinite(ms) || ms <= 0 || ms >= (read(event) ?? Infinity)) return false;
      try { localStorage.setItem(key(event), String(ms)); return true; }
      catch { return false; }
    },
  };
}
