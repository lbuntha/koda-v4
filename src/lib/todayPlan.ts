import type { LearningEvent } from "./learning/events";
import { dueMistakes, dueTopics, type ReviewStore } from "./learning/review";
import { SessionAPI, SyncEngine } from "./sync";
import { storageKeyFor } from "./sync/kinds";

/**
 * Today's plan: a short, ordered list of what to do today.
 *
 * One review that is due, up to two mistakes to fix, one new lesson, and a book,
 * some tracing and a colouring page when there are picks for them. Ten minutes or so for a
 * young child — long enough to move forward, short enough to finish.
 *
 * The plan is frozen for the day once built. Without that it would reshuffle
 * under the child: finishing the new lesson makes the recommender pick a newer
 * one, and the step they just ticked would disappear instead of staying ticked.
 *
 * Which steps are done is read off this device's learning log, so a step done
 * from anywhere in the app — the path, a subject page — ticks here. The log
 * never leaves for another device, though, so the plan is also a synced learner
 * document (`todayPlan`) carrying `done`: what any device saw finished. The
 * phone then shows the tablet's plan and the tablet's ticks.
 */

/** `write` is tracing (letters, numbers, drawings); `color` is a colouring page. */
export type PlanStepKind = "review" | "fix" | "new" | "continue" | "read" | "write" | "color" | "puzzle";

export interface PlanStep {
  kind: PlanStepKind;
  /** "skillId/lessonId" for the three lesson kinds. */
  ref?: string;
  bookId?: string;
  collectionId?: string;
  /** Snapshot for a book or collection; lessons are titled live by the caller. */
  title?: string;
}

export interface TodayPlan {
  day: string;
  /** ISO; only work after this counts as doing the plan. */
  createdAt: string;
  /** Whether review steps were allowed when it was built. */
  reviewOn: boolean;
  /** Back after a break: the card says hello and the plan starts gently. */
  welcomeBack?: boolean;
  steps: PlanStep[];
  /** Steps seen done on any device: `stepKey` → when first seen. */
  done?: Record<string, string>;
}

export const MAX_FIX_STEPS = 2;
/** Days away after which the plan welcomes a child back and eases in. */
export const WELCOME_BACK_DAYS = 3;

export const STEP_MINUTES: Record<PlanStepKind, number> = {
  review: 3, fix: 2, new: 5, continue: 4, read: 5, write: 4, color: 4, puzzle: 3,
};

export interface DailyLessonChoices {
  warmup?: string;
  forward: readonly string[];
}

export interface PlanInput {
  /** Only evaluate performance when building a plan, never when reading a saved one. */
  lessonChoices?: () => DailyLessonChoices;
  availableMinutes?: number | null;
  goals?: readonly PlanStepKind[];
  day: string;
  now: Date;
  reviewOn: boolean;
  store: ReviewStore;
  /** Whether a lesson can be started today: registered, in the plan, still in the course. */
  canStart(ref: string): boolean;
  /** The recommender's first pick, or the round the child left unfinished. */
  newRef?: string | null;
  /** `newRef` is a round the child started and left, so it is carried on, not new. */
  newIsResume?: boolean;
  read?: { bookId: string; title: string } | null;
  write?: { collectionId: string; title: string } | null;
  color?: { collectionId: string; title: string } | null;
  /** Whole days since the child last finished a lesson; null if never. */
  daysAway?: number | null;
  /** End the day with the daily Word Guess. */
  puzzle?: boolean;
}

/** Word Guess, as its learning-log skill id (`src/puzzles/learning.ts`). */
const WORD_GUESS = "koda-word-guess";
const LIBRARY = "koda-library";
const TRACE = "koda-trace";
/** Colouring pages' activity id in the log (`src/trace/learning.ts`). */
const COLOR_ACTIVITY = "color";

export function buildPlan(input: PlanInput): TodayPlan {
  const steps: PlanStep[] = [];
  const used = new Set<string>();
  const welcomeBack = (input.daysAway ?? 0) >= WELCOME_BACK_DAYS;
  const addLesson = (kind: PlanStepKind, ref: string) => {
    if (used.has(ref) || !input.canStart(ref)) return false;
    used.add(ref);
    steps.push({ kind, ref });
    return true;
  };

  const choices = input.lessonChoices?.();
  if (input.reviewOn) {
    for (const topic of dueTopics(input.store, input.day)) {
      if (addLesson("review", `${topic.skillId}/${topic.lessonId}`)) break;
    }
    // Keep one review slot. Due work takes precedence over extra practice.
    const resumeMinutes = input.newIsResume ? STEP_MINUTES.continue : 0;
    const roomForWarmup = (input.availableMinutes ?? Infinity) >= STEP_MINUTES.review + resumeMinutes;
    if (!steps.length && roomForWarmup && choices?.warmup && choices.warmup !== input.newRef) {
      addLesson("review", choices.warmup);
    }
    /* After a break, one mistake rather than two: the first day back should
       feel like a warm-up, not a bill. The rest wait for the next days. */
    const maxFixes = welcomeBack ? 1 : MAX_FIX_STEPS;
    let fixes = 0;
    for (const mistake of dueMistakes(input.store, input.day)) {
      if (fixes >= maxFixes) break;
      if (addLesson("fix", mistake.key)) fixes += 1;
    }
  }
  if (!input.newRef || !addLesson(input.newIsResume ? "continue" : "new", input.newRef)) {
    for (const ref of choices?.forward ?? []) {
      if (addLesson("new", ref)) break;
    }
  }
  if (input.read) steps.push({ kind: "read", bookId: input.read.bookId, title: input.read.title });
  if (input.write) steps.push({ kind: "write", collectionId: input.write.collectionId, title: input.write.title });
  if (input.color) steps.push({ kind: "color", collectionId: input.color.collectionId, title: input.color.title });
  /* Last on purpose: the fun one is the reward for the rest. */
  if (input.puzzle) steps.push({ kind: "puzzle" });

  // Keep review and unfinished work first. A goal moves ahead of optional extras.
  const goals = input.goals;
  if (goals?.length) {
    const rank = (step: PlanStep) => step.ref ? 0 : goals.includes(step.kind) ? 1 : 2;
    steps.sort((a, b) => rank(a) - rank(b));
  }
  let remaining = input.availableMinutes ?? Infinity;
  const planned = steps.filter(step => {
    const minutes = STEP_MINUTES[step.kind];
    if (minutes > remaining) return false;
    remaining -= minutes;
    return true;
  });
  return {
    day: input.day,
    createdAt: input.now.toISOString(),
    reviewOn: input.reviewOn,
    ...(welcomeBack ? { welcomeBack: true } : {}),
    steps: planned,
  };
}

/**
 * Steps that ask for "some of this today" rather than one lesson. Anything of
 * the kind done that day counts, even before the plan was made: a child who
 * traced a picture first thing and opened Home afterwards has done the step.
 * A lesson step only counts from the plan on, since it was picked as still to do.
 */
const DAY_STEPS: ReadonlySet<PlanStep["kind"]> = new Set(["read", "write", "color", "puzzle"]);

/** The earliest log time any step of this plan can be ticked by: the start of its day. */
export const planEventsSince = (plan: TodayPlan): string => {
  const start = new Date(`${plan.day}T00:00:00`);
  return Number.isNaN(start.getTime()) ? plan.createdAt : start.toISOString();
};

/** Whether the log shows this step done: since the plan was made, or that day for a day step. */
export function stepDone(step: PlanStep, plan: TodayPlan, events: readonly LearningEvent[], learnerId: string): boolean {
  const daily = DAY_STEPS.has(step.kind);
  return events.some((e) => {
    if (e.learnerId !== learnerId || e.entry === "preview") return false;
    if (daily ? e.localDay !== plan.day && e.ts < plan.createdAt : e.ts < plan.createdAt) return false;
    switch (step.kind) {
      case "read":
        /* Finished in the page-by-page reader, or its questions done in the
           passage screen — which is where some books are read, and which logs
           only the completed lesson. */
        return (
          Boolean(step.bookId) &&
          // Optional chaining: Koda conversations logged before 2026-12-10 had no lessonId.
          Boolean(e.lessonId?.startsWith(`${step.bookId}@`)) &&
          ((e.type === "reading_finished" && !e.rushed) || (e.type === "lesson_completed" && e.skillId === LIBRARY))
        );
      case "puzzle":
        return e.type === "lesson_completed" && e.skillId === WORD_GUESS;
      case "write":
        /* A trace item's completion does not say which collection it came
           from, so any finished tracing counts — which is what the step asks.
           A plan made before the Colour step existed has one step for both. */
        return (
          e.type === "lesson_completed" &&
          e.skillId === TRACE &&
          (e.activityId !== COLOR_ACTIVITY || !plan.steps.some((s) => s.kind === "color"))
        );
      case "color":
        return e.type === "lesson_completed" && e.skillId === TRACE && e.activityId === COLOR_ACTIVITY;
      default:
        return e.type === "lesson_completed" && `${e.skillId}/${e.lessonId}` === step.ref;
    }
  });
}

/**
 * Which `done` entry a step reads and writes. Lesson steps by lesson, since a
 * review, a fix and a new lesson are all done by finishing it; a book by book;
 * tracing, colouring and the puzzle by kind, as any of them that day counts.
 */
export const stepKey = (step: PlanStep): string => {
  if (step.ref) return `lesson:${step.ref}`;
  if (step.kind === "read") return `read:${step.bookId ?? ""}`;
  return step.kind;
};

/** Done here (this device's log) or on another device (the synced `done`). */
export const stepDoneAnywhere = (
  step: PlanStep,
  plan: TodayPlan,
  events: readonly LearningEvent[],
  learnerId: string,
): boolean => Boolean(plan.done?.[stepKey(step)]) || stepDone(step, plan, events, learnerId);

/**
 * The plan as shown, with a book or collection that is no longer on the shelf
 * swapped for today's pick of the same kind.
 *
 * A frozen plan can point at a book that has gone: unpublished since the
 * morning, or a bundled starter book picked in the moment before the real shelf
 * loaded. Opening it then lands on the catalog with nothing to find. Only
 * applied once the shelves have loaded, or every real book would look gone.
 */
export function healPlan(
  plan: TodayPlan,
  shelves: {
    hasBook(id: string): boolean;
    hasCollection(id: string): boolean;
    read?: { bookId: string; title: string } | null;
    write?: { collectionId: string; title: string } | null;
    color?: { collectionId: string; title: string } | null;
  },
): TodayPlan {
  let changed = false;
  const steps = plan.steps.flatMap((step): PlanStep[] => {
    if (step.kind === "read" && step.bookId && !shelves.hasBook(step.bookId)) {
      changed = true;
      return shelves.read ? [{ kind: "read", bookId: shelves.read.bookId, title: shelves.read.title }] : [];
    }
    if ((step.kind === "write" || step.kind === "color") && step.collectionId && !shelves.hasCollection(step.collectionId)) {
      changed = true;
      const pick = step.kind === "write" ? shelves.write : shelves.color;
      return pick ? [{ kind: step.kind, collectionId: pick.collectionId, title: pick.title }] : [];
    }
    return [step];
  });
  return changed ? { ...plan, steps } : plan;
}

/* ---------- storage: one plan per learner per day, synced ---------- */

/** `koda_today_plan_v1__<learnerId>`, where the sync engine also writes pulled copies. */
const keyFor = (learnerId: string) => storageKeyFor("todayPlan", learnerId)!;

const readPlan = (learnerId: string): TodayPlan | null => {
  try {
    const raw = localStorage.getItem(keyFor(learnerId));
    const plan = raw ? (JSON.parse(raw) as TodayPlan) : null;
    return plan && typeof plan.day === "string" && Array.isArray(plan.steps) ? plan : null;
  } catch {
    return null;
  }
};

const sendPlan = (learnerId: string, plan: TodayPlan) => {
  /* Only the signed-in learner's own plan. For a moment at start the active
     learner is still this device's local id, and the server refuses a learner
     session writing any record but its own; a refusal stops the whole queue. */
  if (!learnerId || SessionAPI.current()?.learnerId !== learnerId) return;
  try {
    SyncEngine.recordDoc("todayPlan", learnerId, plan as unknown as Record<string, unknown>, { learnerId });
  } catch {
    /* offline or signed out: it goes with a later save, or stays on this device */
  }
};

/** Keep it here and send it, so the learner's other devices show the same plan. */
const savePlan = (learnerId: string, plan: TodayPlan) => {
  try {
    localStorage.setItem(keyFor(learnerId), JSON.stringify(plan));
  } catch {
    /* the plan still works for this visit */
  }
  sendPlan(learnerId, plan);
};

/**
 * Note steps this device saw done, for the learner's other devices.
 *
 * Called after render with the steps the log shows done. Writes only when
 * something is new, so it is quiet on every other render.
 */
export function markStepsDone(learnerId: string, day: string, keys: readonly string[], now = new Date()): void {
  const stored = readPlan(learnerId);
  if (!stored || stored.day !== day) return;
  const fresh = keys.filter((k) => !stored.done?.[k]);
  if (!fresh.length) return;
  const at = now.toISOString();
  const done = { ...(stored.done ?? {}) };
  for (const k of fresh) done[k] = at;
  savePlan(learnerId, { ...stored, done });
}

/**
 * Whether every step of the learner's plan for `day` is done, here or on
 * another device. False when there is no plan for that day, or it is empty.
 *
 * For the coin earner: it asks after each finished activity, wherever the
 * child is, so the plan prize does not wait for Home to be opened.
 */
export function wholePlanDone(learnerId: string, day: string, events: readonly LearningEvent[]): boolean {
  const plan = readPlan(learnerId);
  if (!plan || plan.day !== day || !plan.steps.length) return false;
  return plan.steps.every((step) => stepDoneAnywhere(step, plan, events, learnerId));
}

/**
 * The learner's plan for `day` as Home made it (here or on another device),
 * or null when Home has not made one yet today. Read-only: for places that
 * show the same plan elsewhere (Koda's room), so there is only ever one plan.
 */
export function storedPlanFor(learnerId: string, day: string): TodayPlan | null {
  const plan = readPlan(learnerId);
  return plan && plan.day === day ? plan : null;
}

/* Repaint when a pulled copy lands (the sync engine nudges with a storage event). */
let version = 0;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key && !e.key.startsWith(keyFor(""))) return;
    version += 1;
    listeners.forEach((l) => l());
  });
}
export const TodayPlanStore = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  version: () => version,
};

/**
 * Today's plan for a learner: the one already made today (here or on another
 * device), or a new one.
 *
 * Rebuilt when the day changes or the review switch was flipped since. An
 * empty plan is not kept, so a child who has nothing yet gets one as soon as
 * there is something to put in it. Nor is one built before the book and trace
 * shelves have loaded (`keep: false`): it would freeze whatever the shelves
 * held in that first moment — the bundled starter books — for the whole day.
 */
export function planFor(learnerId: string, input: PlanInput, options: { keep?: boolean } = {}): TodayPlan {
  const keep = options.keep ?? true;
  const stored = readPlan(learnerId);
  if (stored && stored.day === input.day && stored.reviewOn === input.reviewOn && stored.steps.length) {
    /* A plan made before the puzzle step existed (or before the game was on)
       gains it at the end, keeping its start time so the ticks it has stay. */
    if (input.availableMinutes == null && input.puzzle && !stored.steps.some((s) => s.kind === "puzzle")) {
      const grown = { ...stored, steps: [...stored.steps, { kind: "puzzle" as const }] };
      if (keep) savePlan(learnerId, grown);
      return grown;
    }
    /* A plan kept before plans synced has never been sent; the engine skips a
       body it already sent, so this costs nothing once it has gone. */
    if (keep) sendPlan(learnerId, stored);
    return stored;
  }
  const plan = buildPlan(input);
  if (plan.steps.length && keep) savePlan(learnerId, plan);
  return plan;
}
