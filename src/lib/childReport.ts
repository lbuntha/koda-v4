import { accessToken, request } from "./sync";
import { localDayOf, type ConceptTotals } from "./learning/learningLog";
import {
  MASTERY_ACCURACY,
  MASTERY_DAYS,
  MIN_EVIDENCE,
  masteryFrom,
  type ConceptMastery,
  type MasteryStatus,
} from "./learning/mastery";
import type { ErrorKind } from "./learning/events";
import { translate } from "./i18n";
import { isLadderConcept } from "../trace/learning";
import { LIBRARY_SKILL_ID } from "../library/ids";

/**
 * What one child has learned, read by an adult.
 *
 * The child's own device answers this from its local log. Nobody else's can —
 * a parent's tablet has never seen the rounds — so this reads the server's
 * rollup instead, and then applies *exactly* the same judgement:
 * `masteryFrom()`, the one place the thresholds live.
 *
 * That the two sources agree is not luck. `concept_totals` folds events the way
 * the local log folds them, field for field, and `docs/ARCHITECTURE.md` §5
 * states it as a contract. If it ever drifts, this screen and the child's own
 * screen start describing different children.
 *
 * Deliberately free of the skill system, for the reason `learning/recommend.ts`
 * gives for the same choice: concepts arrive as keys, and turning a key into a
 * lesson title is the caller's job. That keeps this module testable against a
 * hand-written rollup with no registry loaded.
 */

interface ProfileResponse {
  learnerId: string;
  concepts: Partial<ConceptTotals>[];
  eventsStored: number;
  reading?: ReadingSummary;
}

export const READING_QUIZ_PARTS = ["comprehension", "matching", "vocabulary", "wordReading", "spelling"] as const;

interface ReadingScore {
  answered: number;
  correctFirstTry: number;
}

export interface ReadingSummary {
  days: number;
  readingDays: number;
  readingDates?: string[];
  booksFinished: number;
  pageVisits: number;
  quiz: Partial<Record<(typeof READING_QUIZ_PARTS)[number], ReadingScore>>;
  books?: {
    bookId: string;
    title: string | null;
    lastReadDay: string;
    finished: boolean;
    comprehension: (ReadingScore & { correctWithHelp: number; incorrectFirstTry: number }) | null;
  }[];
}

/** How many days back "this week" reaches, today included. */
export const WEEK_DAYS = 7;

/**
 * Help taken on this share of questions or more: the child has the idea but is
 * not yet working alone.
 *
 * A judgement rather than a layout choice, so it sits here with the other
 * thresholds instead of inside a component. `mastery.ts` names this case in its
 * doc comment — "high + accurate means not yet solo" — and never acts on it;
 * this is the number that acts on it.
 */
export const LEANING_ON_HELP = 0.4;

/**
 * How many more answers before this concept's figures mean anything.
 *
 * `mastery.ts` already refuses to judge below `MIN_EVIDENCE` — it returns
 * "learning" rather than a verdict. This turns that refusal into something a
 * parent can read: not "we don't know", but "three more rounds and we will".
 *
 * Zero once there is enough evidence, so a caller can treat it as a flag.
 */
export const evidenceGap = (concept: ConceptMastery): number =>
  Math.max(0, MIN_EVIDENCE - concept.questionsAnswered);

/**
 * True when a child has played, but nothing they have touched is settled enough
 * to describe yet.
 *
 * Worth its own answer because it is a genuinely different page from "has never
 * played": the record exists and is simply too young to read. Saying so beats
 * showing four sections of shrugging.
 */
export const tooEarlyToRead = (report: ChildReport): boolean =>
  report.rhythm.questionsEver > 0 &&
  report.concepts.every((concept) => evidenceGap(concept) > 0);

export interface Rhythm {
  /** When this child last answered anything, or undefined if they never have. */
  lastSeenTs?: string;
  /** Distinct days practised within the last `WEEK_DAYS`. */
  daysThisWeek: number;
  /** Distinct days practised, ever. */
  daysEver: number;
  /** Rounds finished, ever. Deliberately not "this week" — see below. */
  roundsEver: number;
  questionsEver: number;
  /** Every practised day, as `YYYY-MM-DD`, oldest first. The day counts here all come from it. */
  days: string[];
  /** The practised days inside the last `WEEK_DAYS`. */
  weekDays?: string[];
  /**
   * Days practised in each of the last `TREND_WEEKS` seven-day spans, oldest
   * first, the last one ending today. Drawn as the practice trend.
   */
  weeks?: number[];
}

export interface ChildReport {
  learnerId: string;
  reading?: ReadingSummary;
  /** Raw events the server still holds. Ages out at 400 days; the rollup does not. */
  eventsStored: number;
  /** Every concept this child has touched, hardest-first. */
  concepts: ConceptMastery[];
  rhythm: Rhythm;
  /** Concept key → the skills it was practised in, which say where in Learn it belongs. */
  skillsOf: Record<string, string[]>;
}

/** The order a grown-up wants to read them in: trouble first, settled last. */
const STATUS_ORDER: MasteryStatus[] = [
  "struggling",
  "practising",
  "learning",
  "mastered",
  "not-started",
];

/**
 * Fill in what a rollup row may not carry.
 *
 * `concept_totals` rows are built by `$inc` and `$addToSet`, so a field that
 * has never been incremented is simply absent rather than zero. The API model
 * defaults most of them, but `lastSeenTs` is nullable there and is not here —
 * and a missing count must read as 0, never `NaN` on the first division.
 */
const normalise = (row: Partial<ConceptTotals>): ConceptTotals => ({
  conceptKey: row.conceptKey ?? "",
  skillIds: row.skillIds ?? [],
  questionsAnswered: row.questionsAnswered ?? 0,
  correctFirstTry: row.correctFirstTry ?? 0,
  supportsUsed: row.supportsUsed ?? 0,
  lessonsCompleted: row.lessonsCompleted ?? 0,
  lessonsAbandoned: row.lessonsAbandoned ?? 0,
  totalResponseMs: row.totalResponseMs ?? 0,
  errors: row.errors ?? {},
  practisedOn: row.practisedOn ?? [],
  lastSeenTs: row.lastSeenTs ?? "",
});

/** How many weeks the practice trend looks back. */
export const TREND_WEEKS = 8;

/** Everything a list of practised days says, so no two counts of the same days can differ. */
const dayCounts = (practised: Iterable<string>, now: Date): Pick<Rhythm, "days" | "daysThisWeek" | "daysEver" | "weekDays" | "weeks"> => {
  const days = [...new Set(practised)].sort();
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - (WEEK_DAYS - 1));
  const firstDay = localDayOf(cutoff);
  const weekDays = days.filter((day) => day >= firstDay);
  return { days, daysEver: days.length, daysThisWeek: weekDays.length, weekDays, weeks: weeklyDays(days, now) };
};

/**
 * The report with other learning days counted in: books and writing are kept
 * apart from the skill rollup, and a child who read all week has not been away.
 */
export const withLearningDays = (report: ChildReport, days: readonly string[], now: Date = new Date()): ChildReport => {
  if (days.length === 0) return report;
  const rhythm = { ...report.rhythm, ...dayCounts([...report.rhythm.days, ...days], now) };
  const lastDay = rhythm.days[rhythm.days.length - 1];
  const seen = report.rhythm.lastSeenTs;
  if (!seen || localDayOf(new Date(seen)) < lastDay) rhythm.lastSeenTs = `${lastDay}T12:00:00`;
  return { ...report, rhythm };
};

/** Practised days counted into seven-day spans ending today, oldest first. */
export const weeklyDays = (days: string[], now: Date = new Date()): number[] => {
  const counts = new Array<number>(TREND_WEEKS).fill(0);
  const today = new Date(`${localDayOf(now)}T00:00:00`);
  for (const day of days) {
    const date = new Date(`${day}T00:00:00`);
    if (Number.isNaN(date.getTime())) continue;
    const back = Math.round((today.getTime() - date.getTime()) / 86_400_000);
    if (back < 0) continue;
    const week = Math.floor(back / WEEK_DAYS);
    if (week < TREND_WEEKS) counts[TREND_WEEKS - 1 - week] += 1;
  }
  return counts;
};

/**
 * Turn a child's rollup into the reading a screen shows.
 *
 * Pure, so the shape of the answer can be tested without a server.
 */
export function buildReport(
  learnerId: string,
  rows: Partial<ConceptTotals>[],
  eventsStored: number = 0,
  now: Date = new Date(),
): ChildReport {
  const totals = rows.map(normalise).filter((t) => t.conceptKey);
  const concepts = totals
    .map(masteryFrom)
    .sort(
      (a, b) =>
        STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
        a.conceptKey.localeCompare(b.conceptKey),
    );

  /*
   * Rounds are counted ever, not this week, because the rollup cannot answer
   * the second question: `practisedOn` carries dates and `lessonsCompleted`
   * carries a cumulative count, and nothing ties one to the other. Showing an
   * invented weekly figure would be worse than showing an honest lifetime one.
   */
  return {
    learnerId,
    eventsStored,
    concepts,
    rhythm: {
      lastSeenTs: totals.map((t) => t.lastSeenTs).filter(Boolean).sort().pop() || undefined,
      // A day appears once per concept: the union is the answer, a sum would count one afternoon three times.
      ...dayCounts(totals.flatMap((t) => t.practisedOn), now),
      roundsEver: totals.reduce((sum, t) => sum + t.lessonsCompleted, 0),
      questionsEver: totals.reduce((sum, t) => sum + t.questionsAnswered, 0),
    },
    skillsOf: Object.fromEntries(totals.map((t) => [t.conceptKey, t.skillIds])),
  };
}

/**
 * One child's report, from the server.
 *
 * Needs `learner_data:read`, which the route enforces — an owner, a parent or a
 * caregiver has it. A child's own device may call this only for itself, and the
 * server decides that, not this function.
 */
export async function fetchChildReport(
  learnerId: string,
  signal?: AbortSignal,
): Promise<ChildReport> {
  const token = await accessToken();
  const profile = await request<ProfileResponse>(`/sync/profile/${learnerId}`, { token, signal });
  // Reading and writing have their own sections with evidence specific to each activity.
  const concepts = (profile.concepts ?? []).filter((concept) =>
    !isLadderConcept(concept.conceptKey ?? "") &&
    !(profile.reading && concept.skillIds?.includes(LIBRARY_SKILL_ID)),
  );
  return { ...buildReport(profile.learnerId, concepts, profile.eventsStored ?? 0), reading: profile.reading };
}

/**
 * What a mistake actually was, in a sentence a parent can act on.
 *
 * The taxonomy is already documented where it is declared (`learning/events.ts`);
 * this is the same distinction said to a grown-up rather than to a developer.
 * It is the most useful thing on the page: everything else says *how much* a
 * child has practised, and only this says *what is going wrong*.
 */
/**
 * Wording lives in the catalogs (`report.error.<kind>.*`);
 * these are getters so every read is in the language on screen, and call sites
 * keep reading `ERROR_COPY[kind].label` as they always did.
 */
const worded = <K extends string>(prefix: string, fields: readonly K[]): Record<K, string> =>
  Object.defineProperties(
    {} as Record<K, string>,
    Object.fromEntries(fields.map((field) => [field, { get: () => translate(`${prefix}.${field}`), enumerable: true }])),
  );

const ERROR_KINDS: ErrorKind[] = [
  "off_by_one", "off_by_more", "reversed", "guessed_fast", "timed_out",
  "miscounted_items", "sequence_slip", "place_value", "unknown",
];
export const ERROR_COPY: Record<ErrorKind, { label: string; detail: string; fix: string }> = Object.fromEntries(
  ERROR_KINDS.map((kind) => [kind, worded(`report.error.${kind}`, ["label", "detail", "fix"] as const)]),
) as Record<ErrorKind, { label: string; detail: string; fix: string }>;

/**
 * How many days a week of practice is the bar worth aiming for.
 *
 * Spacing is the single strongest thing a family controls: `mastery.ts` will
 * not call anything secure until it has been practised on more than one day,
 * for exactly this reason. Three short sessions is the number the page asks
 * for, because it is reachable — a bar nobody hits is a bar nobody reads twice.
 */
export const GOOD_WEEK_DAYS = 3;

/**
 * The one thing to do about this concept next, in a sentence.
 *
 * The point of the whole page. A status badge tells a parent where a child is;
 * it does not tell them what to do on Tuesday evening, and "practising" is the
 * band most children spend most of their time in, so a page that stops at the
 * badge says nothing actionable about almost everything on it.
 *
 * Every branch names the *actual* missing ingredient rather than offering
 * encouragement. A concept sits at "practising" for exactly one of four
 * reasons, and `mastery.ts` knows which: help still being taken, only one day
 * of practice, first-try accuracy under the bar, or no finished round yet.
 * Saying which one is what turns a report into an instruction — "one round on
 * another day" is something a parent can do; "keep practising" is not.
 */
export const nextStep = (concept: ConceptMastery): string => {
  const gap = evidenceGap(concept);
  if (concept.questionsAnswered === 0) return translate("report.next.notPlayed");
  // Said before the status, because below MIN_EVIDENCE the status is a
  // placeholder and any advice drawn from it would be advice about noise.
  if (gap > 0) {
    return translate("report.next.tooSoon", { count: gap });
  }

  switch (concept.status) {
    case "struggling":
      return translate("report.next.struggling");
    case "practising":
      if (concept.supportRate >= LEANING_ON_HELP) {
        return translate("report.next.hints");
      }
      if (concept.daysPractised < MASTERY_DAYS) {
        return translate("report.next.anotherDay");
      }
      if (concept.firstTryAccuracy < MASTERY_ACCURACY) {
        return translate("report.next.fewerSlips");
      }
      return translate("report.next.finishRound");
    case "mastered":
      return translate("report.next.mastered");
    default:
      return translate("report.next.nothing");
  }
};

/**
 * The one thing to do next, for the whole child.
 *
 * A parent opening this page asks one question — *what should they do now?* —
 * and the page used to answer it with four sections and thirteen rows, leaving
 * the reader to work out which row mattered. This picks the row.
 *
 * The order is the pedagogy, not a convenience: something going wrong beats
 * something nearly finished, which beats something too new to judge, which
 * beats a suggestion to try something new. Within a band, the concept where a
 * single session changes the most.
 *
 * `lessonOf` keeps this module free of the skill system, the same way the rest
 * of the file is: concepts arrive as keys, and turning a key into a lesson
 * title stays the caller's job.
 */
export interface NextMove {
  /** The lesson this is about, or null when the advice is not about one. */
  conceptKey: string | null;
  /** What to do, in one sentence a parent can act on tonight. */
  action: string;
  /** Why it is the thing to do. One line, no numbers. */
  why: string;
}

export const whatNext = (
  report: ChildReport,
  childName: string,
  lessonOf: (conceptKey: string) => string,
): NextMove | null => {
  if (report.rhythm.questionsEver === 0) return null;

  const inBand = (status: MasteryStatus) =>
    report.concepts.filter((concept) => concept.status === status);

  /* Worst first: the round that changes the most is the one going worst. */
  const stuck = inBand("struggling").sort((a, b) => a.firstTryAccuracy - b.firstTryAccuracy)[0];
  if (stuck) {
    return {
      conceptKey: stuck.conceptKey,
      action: translate("report.move.stuck.action", { name: childName, lesson: lessonOf(stuck.conceptKey) }),
      why: translate("report.move.stuck.why"),
    };
  }

  /* Best first: the one closest to finished finishes soonest. */
  const nearly = inBand("practising").sort((a, b) => b.firstTryAccuracy - a.firstTryAccuracy)[0];
  if (nearly) {
    const lesson = lessonOf(nearly.conceptKey);
    if (nearly.supportRate >= LEANING_ON_HELP) {
      return {
        conceptKey: nearly.conceptKey,
        action: translate("report.move.hints.action", { lesson }),
        why: translate("report.move.hints.why", { name: childName }),
      };
    }
    if (nearly.daysPractised < MASTERY_DAYS) {
      return {
        conceptKey: nearly.conceptKey,
        action: translate("report.move.day.action", { lesson }),
        why: translate("report.move.day.why"),
      };
    }
    if (nearly.firstTryAccuracy < MASTERY_ACCURACY) {
      return {
        conceptKey: nearly.conceptKey,
        action: translate("report.move.slips.action", { lesson }),
        why: translate("report.move.slips.why"),
      };
    }
    return {
      conceptKey: nearly.conceptKey,
      action: translate("report.move.finish.action", { lesson }),
      why: translate("report.move.finish.why"),
    };
  }

  /* Most evidence first: the one closest to being readable at all. */
  const early = inBand("learning").sort((a, b) => b.questionsAnswered - a.questionsAnswered)[0];
  if (early) {
    return {
      conceptKey: early.conceptKey,
      action: translate("report.move.early.action", { lesson: lessonOf(early.conceptKey) }),
      why: translate("report.move.early.why"),
    };
  }

  return {
    conceptKey: null,
    action: translate("report.move.done.action"),
    why: translate("report.move.done.why", { name: childName }),
  };
};

/**
 * The whole report as one verdict, for the parent with ten seconds.
 *
 * The order is what to act on first: a child who has stopped playing needs
 * that said before anything about how the playing went; something going wrong
 * beats something too new to judge; and a week that went well but too rarely
 * is told apart from one that simply went well.
 */
export type GlanceTone = "quiet" | "help" | "early" | "light" | "good";

export interface Glance {
  tone: GlanceTone;
  /** Lessons in each band. */
  counts: Record<"mastered" | "practising" | "learning" | "struggling", number>;
}

/**
 * Whether enough is going badly to say so out loud: more than a third of the
 * lessons that can be judged. One hard lesson is named where a parent can act
 * on it, and is no reason to say the child is struggling.
 */
export const needsHelp = (struggling: number, judged: number): boolean => judged > 0 && struggling / judged > 1 / 3;

export const glance = (report: ChildReport): Glance => {
  const counts = { mastered: 0, practising: 0, learning: 0, struggling: 0 };
  for (const concept of report.concepts) {
    if (concept.status in counts) counts[concept.status as keyof typeof counts] += 1;
  }
  const tone: GlanceTone =
    report.rhythm.daysThisWeek === 0
      ? "quiet"
      : needsHelp(counts.struggling, counts.mastered + counts.practising + counts.struggling)
        ? "help"
        : tooEarlyToRead(report)
          ? "early"
          : report.rhythm.daysThisWeek < GOOD_WEEK_DAYS
            ? "light"
            : "good";
  return { tone, counts };
};

/** The last `WEEK_DAYS` local dates, oldest first, ending today. */
export const lastWeek = (now: Date = new Date()): string[] =>
  Array.from({ length: WEEK_DAYS }, (_, i) => {
    const date = new Date(now);
    date.setDate(date.getDate() - (WEEK_DAYS - 1 - i));
    return localDayOf(date);
  });
