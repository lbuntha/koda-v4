import { SyncEngine } from "../sync/engine";
import { nudgeKey, storageKeyFor } from "../sync/kinds";
import { isCalmPick, type CalmPick } from "./sounds";

/** One child's calm sound and loudness (0–1), the same on every phone they use. */
export interface CalmChoice {
  sound: CalmPick;
  volume: number;
}

export const CALM_DEFAULT: CalmChoice = { sound: "rain", volume: 0.6 };

const keyFor = (learner: string) => storageKeyFor("calmSound", learner)!;

/** A sound this build does not know (a newer phone chose it) falls back to the default one. */
export function parseCalmChoice(raw: string | null): CalmChoice {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<CalmChoice> | null;
    const volume = saved?.volume;
    return {
      sound: isCalmPick(saved?.sound) ? saved.sound : CALM_DEFAULT.sound,
      volume: typeof volume === "number" && volume >= 0 && volume <= 1 ? volume : CALM_DEFAULT.volume,
    };
  } catch {
    return { ...CALM_DEFAULT };
  }
}

export function calmChoiceText(learner: string): string | null {
  try {
    return localStorage.getItem(keyFor(learner));
  } catch {
    return null;
  }
}

export const loadCalmChoice = (learner: string): CalmChoice => parseCalmChoice(calmChoiceText(learner));

export function saveCalmChoice(learner: string, choice: CalmChoice): void {
  const key = keyFor(learner);
  const body = { sound: choice.sound, volume: choice.volume };
  try {
    localStorage.setItem(key, JSON.stringify(body));
    nudgeKey(key);
  } catch {
    /* Storage full or off: still sent, so other phones get it. */
  }
  SyncEngine.recordDoc("calmSound", learner, body, { learnerId: learner });
}

export function subscribeCalmChoice(changed: () => void): () => void {
  window.addEventListener("storage", changed);
  return () => window.removeEventListener("storage", changed);
}
