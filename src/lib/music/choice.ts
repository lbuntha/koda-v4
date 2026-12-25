import { useSyncExternalStore } from "react";
import { SyncEngine } from "../sync/engine";
import { nudgeKey, storageKeyFor } from "../sync/kinds";

/** One child's own music switch and loudness (0–1), the same on every device they use. A parent's "off" is above it. */
export interface MusicChoice {
  on: boolean;
  volume: number;
}
export const MUSIC_DEFAULT: MusicChoice = { on: true, volume: 0.5 };

const keyFor = (learner: string) => storageKeyFor("learningMusic", learner)!;

export function parseMusicChoice(raw: string | null): MusicChoice {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<MusicChoice> | null;
    const volume = saved?.volume;
    return { on: saved?.on !== false, volume: typeof volume === "number" && volume >= 0 && volume <= 1 ? volume : MUSIC_DEFAULT.volume };
  } catch {
    return { ...MUSIC_DEFAULT };
  }
}

export function musicChoiceText(learner: string): string | null {
  try {
    return localStorage.getItem(keyFor(learner));
  } catch {
    return null;
  }
}

export function saveMusicChoice(learner: string, change: Partial<MusicChoice>): void {
  const key = keyFor(learner);
  const body: MusicChoice = { ...parseMusicChoice(musicChoiceText(learner)), ...change };
  try {
    localStorage.setItem(key, JSON.stringify(body));
    nudgeKey(key);
  } catch {
    /* Storage full or off: still sent, so their other devices get it. */
  }
  SyncEngine.recordDoc("learningMusic", learner, { ...body }, { learnerId: learner });
}

const subscribe = (changed: () => void) => {
  window.addEventListener("storage", changed);
  return () => window.removeEventListener("storage", changed);
};
/** The stored text of any per-child choice, followed as it changes. */
export const useStoredText = (read: () => string | null): string | null => useSyncExternalStore(subscribe, read, () => null);
