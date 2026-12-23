import { useMemo, useSyncExternalStore } from "react";
import { LOUDNESS, SOUND_DEFAULT, type Loudness, type SoundChoice } from "../skills/kit/world3d/sound/objectSounds";
import type { SoundStyle, WorldSoundId } from "../skills/kit/world3d/sound/worldSounds";
import { SyncEngine } from "./sync/engine";
import { nudgeKey, storageKeyFor } from "./sync/kinds";
import { System } from "./sync/system";

/**
 * SC13-08c · Who chose what for the City's sounds. Admin sets the start for
 * everyone; each user's own choice wins, and follows them to their other
 * devices. A sound Admin turned off is off, and hidden, for everybody. The main
 * sound switch in Settings still silences everything (the player checks it).
 */

/** The sounds the City really plays today: only these are offered. Add a street sound here when the street plays it (SC8-05). */
export const CITY_SOUNDS = ["morning", "tonight", "perk", "visitor"] as const satisfies readonly WorldSoundId[];
export type CitySoundId = (typeof CITY_SOUNDS)[number];

export const CITY_SOUNDS_SETTING = "world.city.sounds";
export const LOUDNESSES = Object.keys(LOUDNESS) as Loudness[];

/** One user's choice. What they never touched (null, or no style) follows Admin. */
export interface MyCitySounds {
  on: boolean;
  loudness: Loudness | null;
  styles: Partial<Record<string, SoundStyle>>;
}
export const MINE_DEFAULT: MyCitySounds = { on: true, loudness: null, styles: {} };

const isStyle = (v: unknown): v is SoundStyle => v === "A" || v === "B";
const isLoudness = (v: unknown): v is Loudness => typeof v === "string" && Object.hasOwn(LOUDNESS, v);
const record = (raw: unknown): Record<string, unknown> => {
  try {
    const value: unknown = typeof raw === "string" && raw ? JSON.parse(raw) : null;
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

/** Admin's setting: `{"bell": "B medium", "door": "A soft off"}`. Anything missing or odd is the default. */
export function parseAdminSounds(raw: unknown): Record<string, SoundChoice> {
  const choices: Record<string, SoundChoice> = {};
  for (const [id, text] of Object.entries(record(raw))) {
    const [style, loudness, off] = String(text).split(" ");
    choices[id] = {
      on: off !== "off",
      style: isStyle(style) ? style : SOUND_DEFAULT.style,
      loudness: isLoudness(loudness) ? loudness : SOUND_DEFAULT.loudness,
    };
  }
  return choices;
}

export const adminSoundsText = (choices: Record<string, SoundChoice>): string =>
  JSON.stringify(Object.fromEntries(Object.entries(choices).map(([id, c]) => [id, `${c.style} ${c.loudness}${c.on ? "" : " off"}`])));

export function parseMyCitySounds(raw: string | null): MyCitySounds {
  const { on, loudness, styles } = record(raw);
  const known = styles && typeof styles === "object" ? Object.entries(styles).filter(([, style]) => isStyle(style)) : [];
  return { on: on !== false, loudness: isLoudness(loudness) ? loudness : null, styles: Object.fromEntries(known) };
}

export function citySoundChoice(id: string, admin: Record<string, SoundChoice>, mine: MyCitySounds): SoundChoice {
  const start = admin[id] ?? SOUND_DEFAULT;
  return { on: start.on && mine.on, style: mine.styles[id] ?? start.style, loudness: mine.loudness ?? start.loudness };
}

const keyFor = (learner: string) => storageKeyFor("citySounds", learner)!;
const myText = (learner: string): string | null => {
  try {
    return localStorage.getItem(keyFor(learner));
  } catch {
    return null;
  }
};

/** The choice right now, for the player. */
export const citySoundNow = (learner: string, id: string): SoundChoice =>
  citySoundChoice(id, parseAdminSounds(System.snapshot()[CITY_SOUNDS_SETTING]), parseMyCitySounds(myText(learner)));

export function saveMyCitySounds(learner: string, mine: MyCitySounds): void {
  const key = keyFor(learner);
  try {
    localStorage.setItem(key, JSON.stringify(mine));
    nudgeKey(key);
  } catch {
    /* Storage full or off: still sent, so their other devices get it. */
  }
  SyncEngine.recordDoc("citySounds", learner, { ...mine }, { learnerId: learner });
}

function subscribe(changed: () => void): () => void {
  window.addEventListener("storage", changed);
  return () => window.removeEventListener("storage", changed);
}

export function useCitySounds(learner: string) {
  const text = useSyncExternalStore(subscribe, () => myText(learner), () => null);
  const system = useSyncExternalStore(System.subscribe, System.snapshot, System.snapshot);
  return useMemo(() => {
    const mine = parseMyCitySounds(text);
    const admin = parseAdminSounds(system[CITY_SOUNDS_SETTING]);
    return {
      mine,
      /** Sounds Admin left on, each with the choice this user hears. */
      sounds: CITY_SOUNDS.filter((id) => (admin[id] ?? SOUND_DEFAULT).on).map((id) => ({ id, choice: citySoundChoice(id, admin, mine) })),
      save: (change: Partial<MyCitySounds>) => saveMyCitySounds(learner, { ...mine, ...change }),
    };
  }, [learner, text, system]);
}
