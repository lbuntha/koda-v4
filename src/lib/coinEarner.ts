import type { LearningGrade } from "../curriculum";
import { CoinLedger } from "./coinLedger";
import { CoinsAPI, bookCoins, roundCoins, type CoinsConfig, type GradeFit, type StarShares } from "./coins";
import type { LearningEvent } from "./learning/events";
import { LearningLog, localDayOf } from "./learning/learningLog";
import { readLearningGrade } from "./learningGrade";
import { ScoringAPI } from "./scoring";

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

export interface EventPay {
  kind: "round" | "book";
  coins: number;
  fit?: GradeFit;
  stars?: 1 | 2 | 3;
  ref: string;
}

/** What one event is worth before the cap, or null when it pays nothing. Pure. */
export function payFor(
  e: LearningEvent,
  grade: LearningGrade | null,
  c: CoinsConfig,
  s: StarShares,
): EventPay | null {
  if (!c.enabled) return null;
  if (e.type === "lesson_completed") {
    if (e.entry === "preview") return null;
    const stars = Math.round(e.stars ?? 0);
    if (stars < 1) return null;
    const st = Math.min(3, stars) as 1 | 2 | 3;
    const fit = gradeFit(e.ageBand, grade);
    return { kind: "round", coins: roundCoins(st, fit, c, s), fit, stars: st, ref: `${e.skillId}/${e.lessonId}` };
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
}

const awardListeners = new Set<(a: CoinAward) => void>();

/** Pay for one recorded event. Returns what was paid, or null. */
export function earnFor(e: LearningEvent, now: Date = new Date()): CoinAward | null {
  const c = CoinsAPI.current();
  const learner = e.learnerId;
  const pay = payFor(e, readLearningGrade(learner), c, ScoringAPI.current());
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
  const firstRound = CoinLedger.earn(learner, { coins: c.firstRound, why: "firstRound", once: `firstRound:${day}`, at: now, day });
  const award: CoinAward = { learner, coins: welcome + base + firstRound, base, capped: base < pay.coins, welcome, firstRound };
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

/** Told after each payment, e.g. to show "+12 coins" at the end of a round. */
export function onCoinAward(fn: (a: CoinAward) => void): () => void {
  awardListeners.add(fn);
  return () => awardListeners.delete(fn);
}

let installed: (() => void) | null = null;

/** Start paying for learning. Once per app; calling again is a no-op. */
export function installCoinEarner(): () => void {
  if (!installed) installed = LearningLog.onRecord((e) => void earnFor(e));
  return installed;
}
