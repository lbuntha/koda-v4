import { translate } from "../../../lib/i18n";

/**
 * What a finished round is congratulated *for*.
 *
 * The end screen used to say "Level 7 Mastered!" whatever had happened — the
 * same sentence for a first perfect round and for a tenth replay. A message that
 * never changes stops being read, and a child who has just done something rare is told nothing about
 * it.
 *
 * So: name the single most notable true thing. One headline, not a wall of
 * badges — a screen that celebrates five things at once celebrates none of them,
 * and a five-year-old reads the biggest line and taps the button.
 *
 * The order below is the whole rule, and it is ordered by how *rare* the fact
 * is, not by how good it is:
 *
 *   0. the last lesson    — the end of a path, which happens once
 *   1. a lesson mastered  — right first time, on more than one day
 *   2. a streak milestone — days in a row, which nothing but showing up earns
 *   3. a perfect round    — every question right first time, with no help
 *   4. the daily goal     — the thing the child was actually aiming at today
 *   5. stars              — always true, so it is what is left when nothing
 *                           above is
 */

/** Streak lengths worth stopping for. Between them the flame is just shown. */
export const STREAK_MILESTONES = [3, 5, 7, 10, 14, 21, 30, 50, 75, 100] as const;

export type PraiseKind = "finale" | "mastered" | "streak" | "perfect" | "goal" | "stars";

export interface PraiseFacts {
  stars: 1 | 2 | 3;
  /** Every question right first time, with no help taken. */
  perfect: boolean;
  /** Days (or weeks) of streak, as the learner's cadence counts them. */
  streakDays: number;
  /** Whether the streak counts days or weeks, so the wording can say which. */
  cadence?: "daily" | "weekly";
  /** Rounds finished today, and how many the learner was aiming for. */
  dailySolved: number;
  dailyGoal: number;
  /**
   * The last lesson of its path has just been finished.
   *
   * Above every other fact, because it is the rarest
   * thing on the list: a child finishes a course once. It is also the one the
   * screen previously never said at all — the last lesson ended with the same
   * "Round complete" as the first, and a button back to a list with nothing
   * left on it.
   */
  finale?: boolean;
  /** This round moved the lesson's skill to mastered. */
  newlyMastered?: boolean;
  /** The round just played was practice, so the finale says which set ended. */
  practiceRound?: boolean;
}

export interface RoundPraise {
  /** Which fact won, so the screen can pick an icon and a test can assert. */
  kind: PraiseKind;
  /** The small line above the headline. */
  tag: string;
  /** The big line. One achievement, named. */
  headline: string;
  /** A sentence under it, saying what it means. Never a second achievement. */
  note: string;
}

const isMilestone = (days: number): boolean =>
  (STREAK_MILESTONES as readonly number[]).includes(days);

/** "day" / "days", or the weekly learner's "week" / "weeks". */
export function roundPraise(facts: PraiseFacts): RoundPraise {
  const { stars, perfect, streakDays, cadence, dailySolved, dailyGoal } = facts;

  if (facts.finale) {
    // Which set ended, because they are two different achievements: the lessons
    // are the course, and the practice is the whole course again with the
    // hints, the voice and the explanations taken away.
    return facts.practiceRound
      ? {
          kind: "finale",
          tag: translate("praise.practiceComplete.tag"),
          headline: translate("praise.practiceComplete.headline"),
          note: translate("praise.practiceComplete.note"),
        }
      : {
          kind: "finale",
          tag: translate("praise.skillComplete.tag"),
          headline: translate("praise.skillComplete.headline"),
          // Says what was finished, not how well: a child who took three goes at
          // half of them has still reached the end, and this is the sentence
          // about reaching the end. The stars already report the last round.
          note: translate("praise.skillComplete.note"),
        };
  }

  if (facts.newlyMastered) {
    return {
      kind: "mastered",
      tag: translate("praise.mastered.tag"),
      headline: translate("praise.mastered.headline"),
      note: translate("praise.mastered.note"),
    };
  }

  if (isMilestone(streakDays)) {
    return {
      kind: "streak",
      tag: translate("praise.streak.tag"),
      headline: translate(cadence === "weekly" ? "praise.streak.weeks" : "praise.streak.days", { count: streakDays }),
      // Said about the child rather than the number: showing up is the habit
      // the streak exists to build, and it is the part they control.
      note: translate("praise.streak.note"),
    };
  }

  if (perfect) {
    return {
      kind: "perfect",
      tag: translate("praise.perfect.tag"),
      headline: translate("praise.perfect.headline"),
      note: translate("praise.perfect.note"),
    };
  }

  // Met today, this round — not "met today", which would repeat on every round
  // after it and turn the one moment worth marking into wallpaper.
  if (dailyGoal > 0 && dailySolved >= dailyGoal && dailySolved - 1 < dailyGoal) {
    return {
      kind: "goal",
      tag: translate("praise.goal.tag"),
      headline: translate("praise.goal.headline"),
      note: translate("praise.goal.note", { count: dailyGoal }),
    };
  }

  const byStars: Record<1 | 2 | 3, { headline: string; note: string }> = {
    3: { headline: translate("praise.stars3.headline"), note: translate("praise.stars3.note") },
    2: { headline: translate("praise.stars2.headline"), note: translate("praise.stars2.note") },
    1: { headline: translate("praise.stars1.headline"), note: translate("praise.stars1.note") },
  };

  return { kind: "stars", tag: translate("praise.roundComplete"), ...byStars[stars] };
}
