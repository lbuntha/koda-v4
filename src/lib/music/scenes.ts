/**
 * SC14 · Which mood of music each place has, as data. A place names a mood,
 * never a song, so the owner adds songs without a new app version. The owner's
 * choices (Music Studio) are the `music.scenes` system setting; a place they
 * did not set keeps the default here. `server/app/models/music.py` holds the same lists.
 */

export const MOODS = ["calm", "focus", "happy", "adventure"] as const;
export type Mood = (typeof MOODS)[number];
export type SceneMood = Mood | "off";

export const SCENES_SETTING = "music.scenes";

export const SCENE_DEFAULTS = {
  city: "happy",
  home: "calm",
  library: "calm",
  /* The Shop has its own tunes (Admin → Store); a mood here plays songs instead. */
  shop: "off",
  reading: "calm",
  lesson: "focus",
  /* Heard only where a parent allows music in practice. */
  practice: "focus",
  games: "adventure",
  drawing: "calm",
} as const satisfies Record<string, SceneMood>;

export type MusicScene = keyof typeof SCENE_DEFAULTS;
export type SceneMoods = Record<MusicScene, SceneMood>;
export const SCENES = Object.keys(SCENE_DEFAULTS) as MusicScene[];

const isSceneMood = (v: unknown): v is SceneMood => v === "off" || MOODS.includes(v as Mood);

/** The owner's choices over the defaults; anything odd keeps its default. */
export function parseScenes(raw: unknown): SceneMoods {
  const moods: SceneMoods = { ...SCENE_DEFAULTS };
  try {
    const saved: unknown = typeof raw === "string" && raw ? JSON.parse(raw) : null;
    if (saved && typeof saved === "object") {
      for (const scene of SCENES) {
        const mood = (saved as Record<string, unknown>)[scene];
        if (isSceneMood(mood)) moods[scene] = mood;
      }
    }
  } catch {
    /* a broken setting plays the defaults */
  }
  return moods;
}

/** What the app knows about where the child is. */
export interface WhereNow {
  tab: string;
  closed: boolean;
  /** Home shown as the 3D room or house. */
  room: boolean;
  inRound: boolean;
  game: boolean;
  course: boolean;
  book: boolean;
  drawing: boolean;
}

/** The place, for its music; null: no music (menus, account pages, Koda closed for the day). */
export function sceneOf(now: WhereNow): MusicScene | null {
  if (now.closed) return null;
  if (now.tab === "koda-city") return "city";
  if (now.tab === "reading-room") return "library";
  if (now.tab === "shop-room") return "shop";
  if (now.tab === "koda-home" || (now.tab === "home" && now.room)) return "home";
  if (now.tab !== "game") return null;
  if (now.game) return "games";
  if (now.inRound || now.course) return "lesson";
  if (now.book) return "reading";
  return now.drawing ? "drawing" : null;
}
