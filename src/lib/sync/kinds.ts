/**
 * Which local store owns each kind of synced document.
 *
 * One table, deliberately. Without it, "apply a pulled document" becomes a
 * switch statement that every new setting has to remember to update — the same
 * reason the skill registry exists. Adding a synced setting is one row here.
 *
 * Every entry maps a `kind` to the `localStorage` key the store already reads
 * and the notify it already calls, so applying a change from another device
 * updates the UI by the path the app uses anyway.
 */

import { mergeGrowth } from "../cityGrowth";
import { mergeTodayPlans } from "../todayPlanMerge";
import { mergePlayTime } from "../playTimeMerge";
import { mergeCoinCounters } from "../coinCounter";

export type DocKind =
  | "skill"
  | "lessonContent"
  | "progress"
  | "levels"
  | "goals"
  | "interests"
  | "companion"
  | "learningGrade"
  | "placement"
  | "preferences"
  | "nav"
  | "art"
  | "childSettings"
  | "conceptBaseline"
  | "traceProgress"
  | "khmerPath"
  | "rebusPlay"
  | "reviewProgress"
  | "cityGrowth"
  | "todayPlan"
  | "playTime"
  | "xpDevice"
  | "xpBaseline"
  | "coinDevice"
  | "roomLayout"
  | "calmSound"
  | "citySounds"
  | "learningMusic";

export interface KindSpec {
  /**
   * The key the owning store reads.
   *
   * `null` for a kind whose store is not `localStorage` — art lives in
   * IndexedDB, because SVG markup would exhaust the quota everything else
   * shares. `apply.ts` routes those by kind instead.
   */
  storageKey: string | null;
  /**
   * Whose document this is.
   *
   * `family` settings are shared by everyone — skill toggles, lesson wording,
   * scoring. `learner` documents belong to one child, and are keyed by their id.
   */
  scope: "family" | "learner";
  /**
   * How the owning store holds the body.
   *
   * This used to be a list inside `apply.ts`, which quietly made this table a
   * half-truth: adding a setting was one row *here* and one entry *there*, and
   * forgetting the second wrote a document into the wrong shape rather than
   * failing. Naming it here is what makes the sentence above true.
   *
   * `whole` — the body *is* the stored value: one document, one key.
   * `map`   — merged into a nested map the store keeps, keyed by the doc key.
   * `list`  — an array of entries carrying their own `id`.
   */
  shape: "whole" | "map" | "list";
  /**
   * How a pulled `whole` body joins what this device already holds, for a
   * record that only ever grows. Without one, the pulled body replaces the
   * local value — right for a setting, where the newest choice wins, and wrong
   * for earned work, where an older server copy would erase what this device
   * has not uploaded yet.
   */
  merge?: (local: Record<string, unknown>, pulled: Record<string, unknown>) => Record<string, unknown>;
  /** Nudges the store to re-read after a pulled change lands. */
  notify: () => void;
}

/**
 * Stars per level, best of both copies.
 *
 * Stars are only ever earned — `App` already keeps the best ever when a level
 * is replayed — so a level either side has seen keeps its higher count. This is
 * what stops a sync conflict, or a pull that crosses an upload, from wiping
 * lessons a child has finished. (Deleting the whole document, as a reset does,
 * still clears it: that path never reaches here.)
 */
export const bestStars = (
  local: Record<string, unknown>,
  pulled: Record<string, unknown>,
): Record<string, unknown> => {
  const merged: Record<string, unknown> = { ...pulled };
  for (const [level, stars] of Object.entries(local)) {
    const mine = Number(stars);
    if (!Number.isFinite(mine)) continue;
    const theirs = Number(merged[level]);
    if (!Number.isFinite(theirs) || mine > theirs) merged[level] = mine;
  }
  return merged;
};

/**
 * One device's XP counter, two copies of it: each figure only ever grows.
 *
 * Only the device in the key writes it, so the larger number is always the
 * newer one — an older copy pulled back from the server can never take XP off.
 */
export const biggerCounter = (
  local: Record<string, unknown>,
  pulled: Record<string, unknown>,
): Record<string, unknown> => {
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
  const days: Record<string, number> = {};
  for (const source of [pulled.days, local.days]) {
    if (!source || typeof source !== "object") continue;
    for (const [day, xp] of Object.entries(source as Record<string, unknown>)) days[day] = Math.max(days[day] ?? 0, num(xp));
  }
  const merged: Record<string, unknown> = { ...pulled, ...local, total: Math.max(num(local.total), num(pulled.total)), days };
  if ("legacyXp" in local || "legacyXp" in pulled) merged.legacyXp = Math.max(num(local.legacyXp), num(pulled.legacyXp));
  return merged;
};

/** Tells the XP ledger that a counter or baseline landed from another device. */
const xpChanged = () => window.dispatchEvent(new Event("koda-xp-ledger"));

/** The `storage` event only fires in *other* tabs, so this one is nudged by hand. */
export const nudgeKey = (key: string): void => {
  window.dispatchEvent(new StorageEvent("storage", { key, newValue: localStorage.getItem(key) }));
};

const nudge = (key: string) => () => nudgeKey(key);

/**
 * The key a document actually lands under on this device.
 *
 * Family documents are one per family, so the kind's key is the whole answer.
 * A learner's is not: one tablet is used by every child in the household in
 * turn, and while their records shared `koda_learner_progress_v1` the second
 * child to sign in inherited the first one's XP, stars and streak — and then
 * synced them back up under their own name. The learner id is part of the key
 * for the same reason it is part of the document.
 */
export const storageKeyFor = (kind: DocKind, docKey: string): string | null => {
  const spec = SYNC_KINDS[kind];
  if (!spec.storageKey) return null;
  return spec.scope === "learner" ? `${spec.storageKey}__${docKey}` : spec.storageKey;
};

export const SYNC_KINDS: Record<DocKind, KindSpec> = {
  skill: {
    storageKey: "koda_learning_skills_v2",
    scope: "family",
    shape: "list",
    notify: nudge("koda_learning_skills_v2"),
  },
  lessonContent: {
    storageKey: "koda_lesson_content_v1",
    scope: "family",
    shape: "map",
    notify: nudge("koda_lesson_content_v1"),
  },
  progress: {
    storageKey: "koda_learner_progress_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_learner_progress_v1"),
  },
  levels: {
    storageKey: "koda_completed_levels_v1",
    scope: "learner",
    shape: "whole",
    merge: bestStars,
    notify: nudge("koda_completed_levels_v1"),
  },
  // How many rounds a day this learner is aiming for. A learner document a
  // *parent* writes, which is exactly why it is not a field in `progress`:
  // their device has no truthful progress record for the child to send.
  goals: {
    storageKey: "koda_daily_goal_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_daily_goal_v1"),
  },
  // Sound, voice and theme. Family-scoped on purpose: a parent setting these
  // once should hold on the tablet the child actually uses.
  preferences: {
    storageKey: "koda_preferences_v1",
    scope: "family",
    shape: "whole",
    notify: nudge("koda_preferences_v1"),
  },
  // The sidebar, when a family has customised it. The bundled JSON is still
  // what a fresh install draws, so a first run needs no server.
  nav: {
    storageKey: "koda_sidebar_nav_v1",
    scope: "family",
    shape: "whole",
    notify: nudge("koda_sidebar_nav_v1"),
  },
  // The exception the table exists to absorb: same sync machinery, different
  // store. Nothing else in the app has to know.
  art: {
    storageKey: null,
    scope: "family",
    // Routed by kind before shape is consulted — IndexedDB, not localStorage.
    shape: "whole",
    notify: () => undefined,
  },

  /*
   * What a parent decides for one child: a time cap, whether Koda's help is
   * offered, how the goal is counted, where they start.
   *
   * Learner-scoped, so it lands under that child's key and reaches the tablet
   * they actually use — which is where every one of those rules is enforced,
   * with or without a connection. The server holds the matching half: writing
   * it needs `learner:update`, which a parent has over any of their children,
   * a student has over only themselves, and a child does not have at all.
   *
   * Deliberately one document rather than a kind per control. Everything a
   * parent may set for a child is a *field* in this body, so the next one costs
   * nothing here.
   */
  childSettings: {
    storageKey: "koda_child_settings_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_child_settings_v1"),
  },
  /* Where one child's furniture stands, per room (`{rooms: {home: {slot: piece}}}`): the newest arrangement wins. */
  roomLayout: {
    storageKey: "koda_room_layout_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_room_layout_v1"),
  },
  /* One child's calm sound and loudness (`lib/calmSounds`): the newest choice wins. */
  calmSound: {
    storageKey: "koda_calm_sound_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_calm_sound_v1"),
  },
  /* One user's Koda City sounds (`lib/citySounds`): the newest choice wins. */
  citySounds: {
    storageKey: "koda_city_sounds_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_city_sounds_v1"),
  },
  /* One child's learning music, on or off and how loud (`lib/music`): the newest choice wins. */
  learningMusic: {
    storageKey: "koda_learning_music_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_learning_music_v1"),
  },
  interests: {
    storageKey: "koda_interests_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_interests_v1"),
  },
  companion: {
    storageKey: "koda_companion_v1",
    scope: "learner",
    shape: "whole",
    notify: () => undefined,
  },
  placement: {
    storageKey: "koda_placement_v1",
    scope: "learner",
    shape: "whole",
    notify: () => undefined,
  },
  learningGrade: {
    storageKey: "koda_learning_grade_v1",
    scope: "learner",
    shape: "whole",
    notify: () => undefined,
  },
  /*
   * What this device learned but could not send, as running totals.
   *
   * The one write-only kind. Every other document here describes something a
   * person set and every device should agree about; this one describes what one
   * device's queue had to drop, so another device's copy is none of its
   * business — `apply.ts` takes the revision and writes nothing. Keyed per
   * learner *per device* for the same reason, and owned by `unsentTotals.ts`
   * rather than a settings store, which is why there is no key to nudge.
   */
  conceptBaseline: {
    storageKey: null,
    scope: "learner",
    shape: "whole",
    notify: () => undefined,
  },
  /*
   * Koda Trace: where this child is on each trace item's writing steps — can
   * write, check-ups due, their usual mistakes. One document per child, the
   * items its keys; the server merges two devices item by item (newer wins).
   */
  traceProgress: {
    storageKey: "koda_trace_progress_v2",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_trace_progress_v2"),
  },
  /*
   * Khmer Path: when each child first did each step of each letter. Stamps are
   * only kept, never moved, so the server merges two devices' copies.
   */
  khmerPath: {
    storageKey: "koda_khmer_path_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_khmer_path_v1"),
  },
  /*
   * Rebus Rush: the puzzles this child has met (oldest first) and how each one
   * went. One document per child; the server joins two devices' copies.
   */
  rebusPlay: {
    storageKey: "koda_rebus_play_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_rebus_play_v1"),
  },
  /*
   * Review: one child's mistakes still to fix, when each topic is due again,
   * and what was fixed (`learning/review.ts`). The server joins two devices'
   * copies entry by entry, newer wins, and a fixed mistake stays fixed.
   */
  reviewProgress: {
    storageKey: "koda_review_v1",
    scope: "learner",
    shape: "whole",
    notify: nudge("koda_review_v1"),
  },
  cityGrowth: {
    storageKey: "koda_city_growth_v1",
    scope: "learner",
    shape: "whole",
    merge: mergeGrowth,
    notify: nudge("koda_city_growth_v1"),
  },
  /*
   * Today's plan for one child (`lib/todayPlan.ts`), so the phone and the
   * tablet show the same steps and tick what either finished. Same day: the
   * plan made first wins and `done` is joined (`todayPlanMerge.ts`).
   */
  todayPlan: {
    storageKey: "koda_today_plan_v1",
    scope: "learner",
    shape: "whole",
    merge: mergeTodayPlans,
    notify: nudge("koda_today_plan_v1"),
  },
  /*
   * Study time today, one entry per device (`lib/sessionTime.ts`), so the daily
   * cap counts the phone and the tablet together. Same day: each device's
   * larger reading; a later day replaces it (`playTimeMerge.ts`).
   */
  playTime: {
    storageKey: "koda_play_time_v1",
    scope: "learner",
    shape: "whole",
    merge: mergePlayTime,
    notify: nudge("koda_play_time_v1"),
  },
  /*
   * XP, as one grow-only counter per learner per device (key
   * `<learner>:<device>`): `{ total, days: { YYYY-MM-DD: xp } }`. A learner's XP
   * is the sum of every device's counter plus `xpBaseline` — so two devices
   * playing offline add up instead of cancelling (`lib/xpLedger.ts`).
   */
  xpDevice: {
    storageKey: "koda_xp_device_v1",
    scope: "learner",
    shape: "whole",
    merge: biggerCounter,
    notify: xpChanged,
  },
  /* What the learner had before counters began. Written by the server only. */
  xpBaseline: {
    storageKey: "koda_xp_baseline_v1",
    scope: "learner",
    shape: "whole",
    notify: xpChanged,
  },
  /*
   * Coins, as one grow-only record per learner per device (key
   * `<learner>:<device>`): `{ earned, spent, days, paid, history }`. A child's
   * balance is Σ earned − Σ spent over every device (`lib/coinLedger.ts`).
   */
  coinDevice: {
    storageKey: "koda_coin_device_v1",
    scope: "learner",
    shape: "whole",
    merge: (local, pulled) => mergeCoinCounters(local, pulled) as unknown as Record<string, unknown>,
    notify: () => window.dispatchEvent(new Event("koda-coin-ledger")),
  },
};

export const isDocKind = (value: string): value is DocKind => value in SYNC_KINDS;
