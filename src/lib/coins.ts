/**
 * The coin rule: what learning pays in coins, and what a streak freeze costs.
 *
 * Coins are the one thing a child spends (docs/superpowers/specs/
 * 2026-12-07-gamification-design.md). They are earned from stars: a round pays
 * `perRound × star share`, with the star shares owned by `scoring.ts`, so one
 * Admin page tunes both.
 *
 * Same shape as `streak.ts` and `scoring.ts`: kept on this device under its own
 * key, saved for the whole deployment through `saveDeploymentRule("coins")`, and
 * sanitised on every read so a hand-edited store cannot produce a rule that pays
 * a negative amount or a cap below one round.
 *
 * This is the rule only. `coinLedger.ts` keeps each child's coins and
 * `coinEarner.ts` pays them, reading `CoinsAPI.current()` each time.
 */

import { useSyncExternalStore } from "react";
import { saveDeploymentRule } from "./deploymentRules";

export interface CoinsConfig {
  /** Whether coins are counted and shown at all. */
  enabled: boolean;
  /** Coins a finished round pays at three stars; fewer stars pay their share. */
  perRound: number;
  /** Share paid for a round below the child's learning grade, or one already mastered. */
  belowGradeShare: number;
  /** Share paid for a round above the child's learning grade (a stretch). */
  aboveGradeShare: number;
  /** A book pays one coin per this many pages … */
  pagesPerCoin: number;
  /** … never less than this … */
  bookMin: number;
  /** … and never more than this. */
  bookMax: number;
  /** Coins a day's rounds and books can pay. Bonuses and prizes sit outside it. */
  dailyCap: number;
  /** Bonus when every step of Today's plan is done. */
  planDone: number;
  /** Bonus for the first finished round of the day. */
  firstRound: number;
  /** Group play: each correct answer. */
  groupCorrect: number;
  /** Group play: everyone who finishes the room. */
  groupFinish: number;
  /** Streak prizes, paid once per run. */
  streak3: number;
  streak7: number;
  streak30: number;
  /** Coins every child's wallet starts with, paid once with their first earning. */
  welcomeGift: number;
  /** Price of one streak freeze. */
  freezePrice: number;
  /** Freezes a child may hold at once (0 turns freezes off). */
  freezeHold: number;
}

export const COINS_DEFAULTS: CoinsConfig = {
  enabled: true,
  perRound: 10,
  belowGradeShare: 0.5,
  aboveGradeShare: 1.5,
  pagesPerCoin: 2,
  bookMin: 5,
  bookMax: 20,
  dailyCap: 120,
  planDone: 20,
  firstRound: 5,
  groupCorrect: 1,
  groupFinish: 5,
  streak3: 15,
  streak7: 40,
  streak30: 150,
  welcomeGift: 50,
  freezePrice: 50,
  freezeHold: 2,
};

const STORAGE_KEY = "koda_coins_v1";

const listeners = new Set<() => void>();
let version = 0;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const whole = (v: unknown, fallback: number, min: number, max: number) => {
  const n = Number(v);
  return clamp(Math.round(Number.isFinite(n) ? n : fallback), min, max);
};
const share = (v: unknown, fallback: number, min: number, max: number) => {
  const n = Number(v);
  return clamp(Number.isFinite(n) ? n : fallback, min, max);
};

/** Keeps a hand-edited or half-pulled document from producing an impossible rule. */
export const sanitiseCoins = (raw: Partial<CoinsConfig>): CoinsConfig => {
  const d = COINS_DEFAULTS;
  const perRound = whole(raw.perRound, d.perRound, 0, 100);
  const bookMin = whole(raw.bookMin, d.bookMin, 0, 100);
  return {
    enabled: raw.enabled !== false,
    perRound,
    // A stretch never pays less than a round at grade, and an easy round never more.
    belowGradeShare: share(raw.belowGradeShare, d.belowGradeShare, 0, 1),
    aboveGradeShare: share(raw.aboveGradeShare, d.aboveGradeShare, 1, 3),
    pagesPerCoin: whole(raw.pagesPerCoin, d.pagesPerCoin, 1, 20),
    bookMin,
    bookMax: whole(raw.bookMax, d.bookMax, bookMin, 200),
    // A cap below one full round would make the first round of the day pay short.
    dailyCap: whole(raw.dailyCap, d.dailyCap, perRound, 2000),
    planDone: whole(raw.planDone, d.planDone, 0, 500),
    firstRound: whole(raw.firstRound, d.firstRound, 0, 100),
    groupCorrect: whole(raw.groupCorrect, d.groupCorrect, 0, 20),
    groupFinish: whole(raw.groupFinish, d.groupFinish, 0, 100),
    streak3: whole(raw.streak3, d.streak3, 0, 1000),
    streak7: whole(raw.streak7, d.streak7, 0, 2000),
    streak30: whole(raw.streak30, d.streak30, 0, 5000),
    welcomeGift: whole(raw.welcomeGift, d.welcomeGift, 0, 1000),
    freezePrice: whole(raw.freezePrice, d.freezePrice, 1, 1000),
    freezeHold: whole(raw.freezeHold, d.freezeHold, 0, 5),
  };
};

const load = (): CoinsConfig => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitiseCoins(JSON.parse(raw) as Partial<CoinsConfig>) : { ...COINS_DEFAULTS };
  } catch {
    return { ...COINS_DEFAULTS };
  }
};

let config: CoinsConfig = load();

const persist = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    // One answer for the deployment, like the star rule beside it.
    void saveDeploymentRule("coins", config);
  } catch {
    // A blocked store costs this device the saved rule; the values still apply.
  }
  version += 1;
  for (const cb of listeners) cb();
};

export const CoinsAPI = {
  /** Change signal for `useSyncExternalStore`. */
  version: () => version,

  subscribe(cb: () => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },

  /** The rule in force. Read fresh — never cache these. */
  current(): CoinsConfig {
    return config;
  },

  update(patch: Partial<CoinsConfig>): void {
    config = sanitiseCoins({ ...config, ...patch });
    persist();
  },

  isEdited(): boolean {
    return (Object.keys(COINS_DEFAULTS) as (keyof CoinsConfig)[]).some(
      (k) => config[k] !== COINS_DEFAULTS[k],
    );
  },

  reset(): void {
    config = { ...COINS_DEFAULTS };
    persist();
  },
};

/** The coin rule, live. */
export function useCoins(): CoinsConfig {
  useSyncExternalStore(CoinsAPI.subscribe, CoinsAPI.version);
  return CoinsAPI.current();
}

/** The rule as another device (or the deployment pull) saved it. */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    config = load();
    version += 1;
    for (const cb of listeners) cb();
  });
}

/* ------------------------------------------------------------------ *
 * What learning pays. Pure: same rules in, same coins out — used by the
 * Admin simulator now and by the coin ledger when earning lands.
 * ------------------------------------------------------------------ */

/** Where a lesson sits against the child's learning grade. */
export type GradeFit = "below" | "at" | "above";

/** What fewer stars pay, as a share of a three-star round. */
export interface StarShares {
  twoStarShare: number;
  oneStarShare: number;
}

export const starShare = (stars: 1 | 2 | 3, s: StarShares): number =>
  stars === 3 ? 1 : stars === 2 ? s.twoStarShare : s.oneStarShare;

const fitShare = (fit: GradeFit, c: CoinsConfig): number =>
  fit === "below" ? c.belowGradeShare : fit === "above" ? c.aboveGradeShare : 1;

/**
 * Quick rounds pay this share of a lesson: a
 * colour-only picture (Drawing), a letter again in another style, and one Word Guess word each take seconds where
 * a lesson takes minutes. Colouring a traced picture is that picture's last
 * step instead, and pays as one.
 */
export const QUICK_ROUND_SHARE = 0.5;

/** Pictures pay by how much there is to draw or colour: up to 4 parts, 5 or 6, 7 and more. */
const sizeShare = (parts: number | undefined): number => (parts === undefined ? 1 : parts <= 4 ? 0.8 : parts <= 6 ? 1 : 1.3);

/** The share of a lesson a finished round is worth: a quick round or a whole one, a small picture or a big one. */
export const roundShare = (skillId: string | undefined, activityId: string | undefined, parts?: number): number =>
  ((skillId === "koda-trace" && (activityId === "color" || activityId === "style")) || skillId === "koda-word-guess" ? QUICK_ROUND_SHARE : 1) * sizeShare(parts);

/** Coins one finished round pays, before the daily cap. "Mastered" counts as below. */
export const roundCoins = (stars: 1 | 2 | 3, fit: GradeFit, c: CoinsConfig, s: StarShares): number =>
  c.enabled ? Math.round(c.perRound * starShare(stars, s) * fitShare(fit, c)) : 0;

/** Coins a finished book pays, before the daily cap. */
export const bookCoins = (pages: number, c: CoinsConfig): number =>
  c.enabled ? clamp(Math.round(Math.max(0, pages) / c.pagesPerCoin), c.bookMin, c.bookMax) : 0;

export type DayActivity =
  | { kind: "round"; stars: 1 | 2 | 3; fit: GradeFit }
  | { kind: "book"; pages: number }
  | { kind: "group"; correct: number; finished: boolean };

export interface DayExtras {
  planDone: boolean;
  /** The streak's length after today, to pay a 3/7/30-day prize. */
  streakDays: number;
}

export interface DayLine {
  /** Coins this activity would pay alone. */
  coins: number;
  /** Coins it actually paid once the daily cap was applied. */
  paid: number;
}

export interface DayResult {
  lines: DayLine[];
  /** Rounds, books and group answers, after the cap. */
  capped: number;
  /** True when the cap cut something. */
  hitCap: boolean;
  bonuses: { firstRound: number; planDone: number; streak: number; groupFinish: number };
  total: number;
}

/**
 * One child's day, in order. Rounds, books and group answers fill the daily
 * cap; the first-round gift, plan bonus, streak prize, badge prizes and the
 * group finishing bonus come on top.
 */
export function simulateDay(activities: DayActivity[], extras: DayExtras, c: CoinsConfig, s: StarShares): DayResult {
  let room = c.dailyCap;
  let groupFinish = 0;
  const lines = activities.map((a) => {
    const coins =
      a.kind === "round" ? roundCoins(a.stars, a.fit, c, s)
      : a.kind === "book" ? bookCoins(a.pages, c)
      : c.enabled ? Math.max(0, a.correct) * c.groupCorrect : 0;
    if (a.kind === "group" && a.finished && c.enabled) groupFinish += c.groupFinish;
    const paid = Math.min(coins, room);
    room -= paid;
    return { coins, paid };
  });
  const capped = lines.reduce((sum, l) => sum + l.paid, 0);
  const on = c.enabled;
  const prize = extras.streakDays === 3 ? c.streak3 : extras.streakDays === 7 ? c.streak7 : extras.streakDays === 30 ? c.streak30 : 0;
  const bonuses = {
    firstRound: on && activities.length > 0 ? c.firstRound : 0,
    planDone: on && extras.planDone ? c.planDone : 0,
    streak: on ? prize : 0,
    groupFinish,
  };
  const extra = bonuses.firstRound + bonuses.planDone + bonuses.streak + bonuses.groupFinish;
  return { lines, capped, hitCap: lines.some((l) => l.paid < l.coins), bonuses, total: capped + extra };
}
