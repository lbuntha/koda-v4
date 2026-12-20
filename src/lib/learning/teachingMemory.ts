import type { LearningEvent, TeachingUse } from "./events";
import type { PublishedStrategy } from "../teachingLibrary";

interface Task {
  skillId: string;
  lessonId: string;
  conceptKey: string;
  taskKind: string;
}

export interface TeachingResult extends TeachingUse {
  shown: number;
  helpedCorrect: number;
  checks: number;
  independent: number;
  reviews: number;
  retained: number;
}

interface Topic extends Task {
  methods: Record<string, TeachingResult>;
  // Only the most recent aid is attributable on the next answer.
  open?: { questionId: string; method: string };
  pending?: { questionId: string; method: string; day: string; checked: boolean };
}

export type TeachingMemory = Record<string, Topic>;
const taskKey = (task: Task) => JSON.stringify([task.skillId, task.lessonId, task.conceptKey, task.taskKind]);

/** Fold into a single learner's existing profile, independently of mastery and rewards. */
export function recordTeaching(memory: TeachingMemory, event: LearningEvent) {
  if (event.group || event.practice || event.entry === "preview") return;
  if (event.type !== "answer_submitted" && event.type !== "support_used") return;
  const { skillId, lessonId, conceptKey, taskKind, questionId } = event;
  if (!taskKind || !questionId) return;
  const task = { skillId, lessonId, conceptKey, taskKind };
  const key = taskKey(task);
  if (event.type === "support_used") {
    const use = event.teaching;
    if (!use) {
      // A different aid intervened. Avoid crediting the older method.
      if (memory[key]?.open?.questionId === questionId) delete memory[key].open;
      return;
    }
    const topic: Topic = memory[key] ??= { ...task, methods: {} };
    const method = JSON.stringify([use.strategyId, use.version, use.language, use.method]);
    const result = topic.methods[method] ??= {
      ...use, shown: 0, helpedCorrect: 0, checks: 0, independent: 0, reviews: 0, retained: 0,
    };
    result.shown++;
    topic.open = { questionId, method };
    return;
  }

  const topic = memory[key];
  if (!topic) return;
  const { pending, open } = topic;
  if (pending && event.attempt === 1 && questionId !== pending.questionId && event.localDay >= pending.day) {
    const result = topic.methods[pending.method];
    const solo = event.correct && event.supportsUsed === 0;
    if (event.localDay > pending.day) {
      // First comparable question on a later day, even after the event log trims.
      result.reviews++;
      if (solo) result.retained++;
      delete topic.pending;
    } else if (!pending.checked) {
      result.checks++;
      if (solo) result.independent++;
      pending.checked = true;
    }
    // Another intervention or unsuccessful retrieval breaks the attribution.
    if (!solo) delete topic.pending;
  }

  if (open?.questionId !== questionId) return;
  delete topic.open;
  if (event.correct && event.supportsUsed > 0) {
    topic.methods[open.method].helpedCorrect++;
    topic.pending = { questionId, method: open.method, day: event.localDay, checked: false };
  }
}

/** The strategy id "Let's do it together" (kit `useTogether`) is recorded under. */
export const TOGETHER_STRATEGY = "together";

/**
 * How many times working a question through together has led this child to a
 * right answer in this lesson. A child it has helped twice gets it offered
 * after the first wrong answer instead of the second: they are the child who
 * needs it, and waiting for a second miss only adds a failure first.
 */
export function togetherHelped(memory: TeachingMemory | undefined, skillId: string, lessonId: string): number {
  let helped = 0;
  for (const topic of Object.values(memory ?? {})) {
    if (topic.skillId !== skillId || topic.lessonId !== lessonId) continue;
    for (const row of Object.values(topic.methods)) {
      if (row.strategyId === TOGETHER_STRATEGY) helped += row.helpedCorrect;
    }
  }
  return helped;
}

/** Public summaries omit transient question IDs and never expose the mutable store. */
export function teachingResults(memory: TeachingMemory = {}) {
  return Object.values(memory).flatMap(({ skillId, lessonId, conceptKey, taskKind, methods }) =>
    Object.values(methods).map(result => ({ skillId, lessonId, conceptKey, taskKind, ...result })));
}

/** Preserve publication order until repeated independent checks and delayed recall agree. */
export function preferProven(
  strategies: PublishedStrategy[], memory: TeachingMemory | undefined, task: Task, language: TeachingUse["language"],
): PublishedStrategy[] {
  const topic = memory?.[taskKey(task)];
  if (!topic || strategies.length < 2) return strategies;
  const score = (strategy: PublishedStrategy) => {
    if (!strategy.version) return 0;
    let checks = 0, independent = 0, reviews = 0, retained = 0;
    for (const row of Object.values(topic.methods)) {
      if (row.strategyId !== strategy.id || row.version !== strategy.version || row.language !== language) continue;
      checks += row.checks;
      independent += row.independent;
      reviews += row.reviews;
      retained += row.retained;
    }
    if (checks < 3 || independent * 3 < checks * 2 || !reviews || retained * 3 < reviews * 2) return 0;
    return (independent + retained) / (checks + reviews);
  };
  return [...strategies].sort((a, b) => score(b) - score(a));
}
