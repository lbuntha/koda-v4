import { isPracticeLesson } from "../skills/kit/practice";
import { playCopy } from "../skills/kit/round/hints";
import type { Lesson, TeachingStrategyId } from "../skills/types";

// These activities supply their own contextual hints and demonstrations.
// A new activity uses authored instructions unless it declares its own method.
const activityStrategies = new Map<string, TeachingStrategyId>([
  ["tangram/board", "piece-placement"],
  ["tangram/area", "area-units"],
]);

/** One read-only view for authored lessons and future editing tools. */
export function lessonTeaching(lesson: Lesson) {
  if (isPracticeLesson(lesson)) return { mode: "practice" } as const;
  const copy = playCopy(lesson.params);
  return {
    mode: "teaching",
    strategyId: lesson.teaching?.strategyId ?? activityStrategies.get(lesson.activity) ?? "lesson-steps",
    objective: copy.targetObjective ?? lesson.concept,
    copy,
  } as const;
}

const text = (value: unknown): value is string => typeof value === "string" && !!value.trim();
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** Check JSON at the authoring boundary. Never change a learner's saved lesson. */
export function teachingIssues(lesson: Lesson): string[] {
  const issues: string[] = [];
  if (!text(lesson.title)) issues.push("missing title");
  if (!text(lesson.concept)) issues.push("missing concept description");
  if (!text(lesson.activity) || !/^[^/\s]+\/[^/\s]+$/.test(lesson.activity)) {
    issues.push("expected activity skillId/activityId");
  }
  const question = lesson.params?.question;
  if (!record(question)) issues.push("missing params.question");
  else if (question.practice !== undefined && typeof question.practice !== "boolean") {
    issues.push("practice must be a boolean");
  }
  const play = lesson.params?.play;
  if (play !== undefined && !record(play)) issues.push("invalid params.play");
  const guide = lessonTeaching(lesson);
  if (guide.mode === "practice") {
    if (lesson.teaching !== undefined) issues.push("practice cannot declare a teaching strategy");
    return issues;
  }

  const supported = activityStrategies.get(lesson.activity) ?? "lesson-steps";
  if (lesson.teaching !== undefined && lesson.teaching?.strategyId !== supported) {
    issues.push(`expected teaching.strategyId "${supported}" for ${lesson.activity}`);
  }
  const { copy } = guide;
  const steps = supported === "lesson-steps";
  if (!text(copy.audioPrompt)) issues.push("missing audioPrompt");
  if ((steps || copy.targetObjective !== undefined) && !text(copy.targetObjective)) issues.push("invalid targetObjective");
  if ((steps || copy.kidTip !== undefined) && !text(copy.kidTip)) issues.push("invalid kidTip");
  if ((steps || copy.stepByStep !== undefined) &&
      (!Array.isArray(copy.stepByStep) || !copy.stepByStep.length || !copy.stepByStep.every(text))) {
    issues.push("expected nonempty stepByStep instructions");
  }
  if (copy.prompts !== undefined && (!record(copy.prompts) || !Object.values(copy.prompts).every(text))) {
    issues.push("invalid prompts");
  }
  return issues;
}
