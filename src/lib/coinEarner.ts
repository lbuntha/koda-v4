import type { LearningGrade } from "../curriculum";
import { CoinLedger } from "./coinLedger";
import { CoinsAPI, roundShare, bookCoins, roundCoins, type CoinsConfig, type GradeFit, type StarShares } from "./coins";
import type { LearningEvent } from "./learning/events";
import { recordLessonCoins } from "./learning/lessonCoins";
import { LearningLog, localDayOf } from "./learning/learningLog";
import { readLearningGrade } from "./learningGrade";
import { ScoringAPI } from "./scoring";
import { wholePlanDone } from "./todayPlan";

/**
 * The one place learning pays coins.
 *
 * Every activity already reports a finished round through `LessonTracker`
 * (`lesson_completed`: skills, Trace, Khmer Path, Word Guess, Rebus, the
 * Library's own lessons) and a finished book through the reader
 * (`reading_finished`). This listens to the learning log, so no activity has
 * its own coin code: the rule, the daily cap and the once-only bonuses are
 * applied the same way everywhere, with the same maths as the Admin simulator.
 */

/** A child's age at a learning grade: grade 1 is age 6. */
const ageAt = (grade: LearningGrade): number => grade + 5;

/** Where a lesson sits against the child's learning grade. No grade set, or no age band: "at". */
export function gradeFit(ageBand: [number, number] | undefined, grade: LearningGrade | null): GradeFit {
  if (!ageBand || grade === null) return "at";
  const age = ageAt(grade);
  if (age > ageBand[1]) return "below";
  if (age < ageBand[0]) return "above";
  return "at";
}

/** Games whose practice can earn no XP (a daily limit, a replay): then it earns no coins either. */
const XP_GOES_WITH_COINS = new Set(["koda-word-guess", "koda-rebus"]);

/** Writing and drawing: the same letter or picture each time, so a replay is a replay. */
const FIXED_ITEMS = new Set(["koda-trace"]);

/**
 * Whether this learner already finished this lesson at three stars before
 * `e`. Course lessons (they carry a level number) and Trace's letters and
 * pictures — Rebus, Word Guess and practice rounds draw new questions each
 * time, so a "replay" there is new work.
 */
export function alreadyMastered(e: LearningEvent, history: readonly LearningEvent[]): boolean {
  if (e.type !== "lesson_completed" || (e.levelNumber === undefined && !FIXED_ITEMS.has(e.skillId))) return false;
  return history.some(
    (h) =>
      h.type === "lesson_completed" &&
      h.id !== e.id &&
      h.learnerId === e.learnerId &&
      h.skillId === e.skillId &&
      h.lessonId === e.lessonId &&
      (h.stars ?? 0) >= 3 &&
      h.ts <= e.ts,
  );
}

export interface EventPay {
  kind: "round" | "book" | "group";
  coins: number;
  fit?: GradeFit;
  stars?: 1 | 2 | 3;
  ref: string;
  /** Group play: the finishing bonus, paid outside the cap. */
  finish?: number;
}

/** What one event is worth before the cap, or null when it pays nothing. Pure. */
export function payFor(
  e: LearningEvent,
  grade: LearningGrade | null,
  c: CoinsConfig,
  s: StarShares,
  mastered = false,
): EventPay | null {
  if (!c.enabled) return null;
  if (e.type === "lesson_completed") {
    if (e.entry === "preview") return null;
    const ref = `${e.skillId}/${e.lessonId}`;
    if (e.group) {
      // Together: every correct answer counts, and finishing the room adds a little.
      return { kind: "group", coins: Math.max(0, e.correctFirstTry) * c.groupCorrect, ref, finish: c.groupFinish };
    }
    const stars = Math.round(e.stars ?? 0);
    if (stars < 1) return null;
    // Practice that earned no XP (Word Guess past today's XP games, a Rebus replay): no coins either.
    if (XP_GOES_WITH_COINS.has(e.skillId) && e.practice && !((e.xpEarned ?? 0) > 0)) return null;
    const st = Math.min(3, stars) as 1 | 2 | 3;
    // A lesson already mastered pays like an easy one.
    const fit = mastered ? "below" : gradeFit(e.ageBand, grade);
    return { kind: "round", coins: Math.round(roundCoins(st, fit, c, s) * roundShare(e.skillId, e.activityId)), fit, stars: st, ref };
  }
  if (e.type === "reading_finished") {
    return { kind: "book", coins: bookCoins(e.pageCount, c), ref: e.readId };
  }
  return null;
}

export interface CoinAward {
  learner: string;
  /** Total paid for this event, bonuses included. */
  coins: number;
  /** The round or book itself, after the cap. */
  base: number;
  /** True when the cap cut the round or book short. */
  capped: boolean;
  welcome: number;
  firstRound: number;
  /** Group play's finishing bonus. */
  finish: number;
}

const awardListeners = new Set<(a: CoinAward) => void>();

/** Pay for one recorded event. Returns what was paid, or null. */
export function earnFor(e: LearningEvent, now: Date = new Date()): CoinAward | null {
  const c = CoinsAPI.current();
  const learner = e.learnerId;
  const mastered = alreadyMastered(e, e.type === "lesson_completed" ? LearningLog.all({ skillId: e.skillId }) : []);
  const pay = payFor(e, readLearningGrade(learner), c, ScoringAPI.current(), mastered);
  if (!pay || !learner) return null;
  const day = localDayOf(now);

  // The wallet starts with the welcome gift, paid with the first earning ever.
  const welcome = CoinLedger.earn(learner, { coins: c.welcomeGift, why: "welcome", once: "welcome", forever: true, at: now, day });
  const base = CoinLedger.earn(learner, {
    coins: pay.coins,
    why: pay.kind,
    ref: pay.ref,
    ...(pay.stars ? { stars: pay.stars } : {}),
    cap: c.dailyCap,
    at: now,
    day,
  });
  const finish = pay.finish ? CoinLedger.earn(learner, { coins: pay.finish, why: "groupFinish", ref: pay.ref, at: now, day }) : 0;
  const firstRound = CoinLedger.earn(learner, { coins: c.firstRound, why: "firstRound", once: `firstRound:${day}`, at: now, day });
  const award: CoinAward = { learner, coins: welcome + base + finish + firstRound, base, capped: base < pay.coins, welcome, firstRound, finish };
  if (award.coins > 0 || award.capped) awardListeners.forEach((fn) => fn(award));
  return award;
}

/** Today's plan finished: its bonus, once a day. Returns what was paid. */
export function earnPlanDone(learner: string, now: Date = new Date()): number {
  const c = CoinsAPI.current();
  if (!c.enabled || !learner) return 0;
  const day = localDayOf(now);
  return CoinLedger.earn(learner, { coins: c.planDone, why: "planDone", once: `planDone:${day}`, at: now, day });
}

/**
 * The plan prize, paid the moment the last step is finished, wherever the
 * child is. Home asks too; the once-a-day key keeps it to one payment.
 */
export function earnPlanIfDone(learner: string, events: readonly LearningEvent[], now: Date = new Date()): number {
  if (!learner || !CoinsAPI.current().enabled) return 0;
  const day = localDayOf(now);
  if (CoinLedger.hasPaid(learner, `planDone:${day}`) || !wholePlanDone(learner, day, events)) return 0;
  const paid = earnPlanDone(learner, now);
  if (paid > 0) awardListeners.forEach((fn) => fn({ learner, coins: paid, base: 0, capped: false, welcome: 0, firstRound: 0, finish: 0 }));
  return paid;
}

/**
 * The prize for each badge the first time it is earned.
 *
 * The first time a child's badges are seen, the ones they already hold are
 * noted as given without paying: they were earned before coins existed, and a
 * pile of coins on the first day would be a windfall, not a prize.
 */
export function earnBadgePrizes(learner: string, badgeIds: readonly string[], now: Date = new Date()): number {
  const c = CoinsAPI.current();
  if (!c.enabled || !learner) return 0;
  if (!CoinLedger.hasPaid(learner, "badges:seen")) {
    CoinLedger.markPaid(learner, ["badges:seen", ...badgeIds.map((id) => `badge:${id}`)]);
    return 0;
  }
  let paid = 0;
  for (const id of badgeIds) {
    paid += CoinLedger.earn(learner, { coins: c.newBadge, why: "newBadge", ref: id, once: `badge:${id}`, forever: true, at: now });
  }
  if (paid > 0) awardListeners.forEach((fn) => fn({ learner, coins: paid, base: 0, capped: false, welcome: 0, firstRound: 0, finish: 0 }));
  return paid;
}

/** Streak lengths that pay a prize, and the rule field that says how much. */
const STREAK_PRIZES = [
  [3, "streak3"],
  [7, "streak7"],
  [30, "streak30"],
] as const;

/**
 * The streak prize, when today's practice has just made the run 3, 7 or 30
 * long. `period` is the streak's own day (or week) key, so the prize is paid
 * once for reaching that length; a new run that reaches it again pays again.
 */
export function earnStreakPrize(learner: string, streakDays: number, countedToday: boolean, period: string, now: Date = new Date()): number {
  const c = CoinsAPI.current();
  if (!c.enabled || !learner || !countedToday) return 0;
  const prize = STREAK_PRIZES.find(([n]) => n === streakDays);
  if (!prize) return 0;
  const [n, field] = prize;
  const paid = CoinLedger.earn(learner, { coins: c[field], why: `streak${n}`, once: `streak${n}:${period}`, at: now });
  if (paid > 0) awardListeners.forEach((fn) => fn({ learner, coins: paid, base: 0, capped: false, welcome: 0, firstRound: 0, finish: 0 }));
  return paid;
}

/** Told after each payment, e.g. to show "+12 coins" at the end of a round. */
export function onCoinAward(fn: (a: CoinAward) => void): () => void {
  awardListeners.add(fn);
  return () => awardListeners.delete(fn);
}

let installed: (() => void) | null = null;

/** Start paying for learning. Once per app; calling again is a no-op. */
export function installCoinEarner(): () => void {
  if (!installed)
    installed = LearningLog.onRecord((e) => {
      const award = earnFor(e);
      if (e.type === "lesson_completed" || e.type === "reading_finished") {
        const day = localDayOf(new Date());
        const plan = earnPlanIfDone(e.learnerId, LearningLog.all({ since: new Date(`${day}T00:00:00`).toISOString() }));
        if (e.type === "lesson_completed") recordLessonCoins(e, (award?.coins ?? 0) + plan);
      }
    });
  return installed;
}
