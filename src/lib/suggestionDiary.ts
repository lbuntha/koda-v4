import type { SuggestMemory } from "../skills/kit/world3d/brain/suggest";

/** The diary outlives the tab: kept on the device, per child. */
export const diaryKey = (learner: string) => `koda.suggest.diary.${learner}`;

export function loadDiary(learner: string): SuggestMemory["diary"] {
  try {
    const raw = JSON.parse(localStorage.getItem(diaryKey(learner)) ?? "null");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
    const diary: NonNullable<SuggestMemory["diary"]> = {};
    for (const [idea, entry] of Object.entries(raw as Record<string, { yes?: unknown; no?: unknown }>)) {
      const days = (v: unknown) => (Array.isArray(v) ? v.filter((d): d is string => typeof d === "string") : []);
      diary[idea] = { yes: days(entry?.yes), no: days(entry?.no) };
    }
    return diary;
  } catch {
    return undefined;
  }
}
