import { buildJournal, shiftDay, type JournalEvent } from "../../../lib/learning/journal";
import { localDayOf } from "../../../lib/learning/learningLog";
import { dueTopics, fixedSince, rememberedSince, type FixedMistake, type RememberedTopic, type ReviewStore } from "../../../lib/learning/review";
import type { PlanStep, PlanStepKind } from "../../../lib/todayPlan";
import type { Recommendation } from "./types";

/**
 * SC9-00 · What did I practise? What got easier? What can I try next?
 *
 * One answer for one child over the last `days` local days, which every SC9
 * screen draws and none works out again: the "why" line, the reflection card
 * and the parent's week. Three kinds of evidence stay apart, because the plan
 * asks for them apart: practice (finished work), correction (a mistake fixed on
 * two later days) and retention (a review passed when it was due). Nothing here
 * writes, pays or plans; "next" is the plan's own next step, only labelled.
 * When nothing got easier the lists are empty — never padded.
 */

/** A journal event, plus whose it is when it came from a shared device's log. */
export type GrowthEvent = JournalEvent & { learnerId?: string };

export type GrowthWhy = Exclude<PlanStepKind, "review"> | "due-review" | "warm-up";

export interface GrowthLesson {
  skillId: string;
  lessonId: string;
  rounds: number;
  minutes: number;
}

export interface GrowthBook {
  bookId: string;
  lessonId: string;
  pages: number;
  finished: boolean;
  minutes: number;
}

export type GrowthNext =
  | { kind: "none" }
  | { kind: "done" }
  | { kind: "step"; step: Readonly<PlanStep>; why: GrowthWhy };

export interface Growth {
  /** First and last local day of the window, `YYYY-MM-DD`. */
  from: string;
  to: string;
  practised: { lessons: GrowthLesson[]; books: GrowthBook[]; days: number; minutes: number };
  fixed: FixedMistake[];
  remembered: RememberedTopic[];
  next: GrowthNext;
}

export interface GrowthInput {
  learner: string;
  events: readonly GrowthEvent[];
  review: ReviewStore;
  /** SC1's pick from today's plan; leave out where there is no plan to show. */
  recommendation?: Recommendation;
  now?: Date;
  /** 1 for "today", 7 for the parent's week. */
  days: number;
}

function nextOf(recommendation: Recommendation | undefined, review: ReviewStore, today: string): GrowthNext {
  if (!recommendation || recommendation.status === "no-plan") return { kind: "none" };
  if (recommendation.status === "complete") return { kind: "done" };
  const step = recommendation.activity.step;
  if (step.kind !== "review") return { kind: "step", step, why: step.kind };
  /* The plan also fills an empty review slot with a warm-up; only a topic the
     review list has due today is "due". */
  const due = dueTopics(review, today).some((t) => `${t.skillId}/${t.lessonId}` === step.ref);
  return { kind: "step", step, why: due ? "due-review" : "warm-up" };
}

export function growthFor({ learner, events, review, recommendation, now = new Date(), days }: GrowthInput): Growth {
  const window = Math.max(1, Math.floor(days));
  const to = localDayOf(now);
  const from = shiftDay(to, -(window - 1));
  const own = events.filter((e) => !e.learnerId || e.learnerId === learner);
  const journal = buildJournal(own, now, window);

  const lessons = new Map<string, GrowthLesson>();
  const books = new Map<string, GrowthBook>();
  /* The journal lists days newest first; walk oldest first so the last
     revision read is the one kept. */
  for (const day of [...journal.days].reverse()) {
    for (const l of day.lessons) {
      const key = `${l.skillId}/${l.lessonId}`;
      const sum = lessons.get(key) ?? { skillId: l.skillId, lessonId: l.lessonId, rounds: 0, minutes: 0 };
      lessons.set(key, { ...sum, rounds: sum.rounds + l.rounds, minutes: sum.minutes + l.minutes });
    }
    for (const b of day.books) {
      const sum = books.get(b.bookId) ?? { bookId: b.bookId, lessonId: b.lessonId, pages: 0, finished: false, minutes: 0 };
      books.set(b.bookId, { ...sum, lessonId: b.lessonId, pages: sum.pages + b.pages, finished: sum.finished || b.finished, minutes: sum.minutes + b.minutes });
    }
  }

  return {
    from,
    to,
    practised: {
      lessons: [...lessons.values()],
      books: [...books.values()],
      days: journal.days.length,
      minutes: journal.days.reduce((total, day) => total + day.minutes, 0),
    },
    fixed: fixedSince(review, from).filter((f) => f.day <= to),
    remembered: rememberedSince(review, from).filter((r) => r.day <= to),
    next: nextOf(recommendation, review, to),
  };
}
