import { isPracticeLesson, isUnlocked, skillPathLessons, type ResolvedLesson } from "./index";
import type { LessonCompletedEvent, LearningEvent } from "../lib/learning/events";
import { MIN_EVIDENCE, STRUGGLING_ACCURACY } from "../lib/learning/mastery";
import { ADVANCE_ACCURACY } from "../lib/learning/recommend";
import { difficultyLevel } from "../skills/difficulty";
import type { RoundChallenge } from "../skills/types";
import type { Viewer } from "../skills/viewer";

export function teachingRound(event: LearningEvent): event is LessonCompletedEvent {
  return event.type === "lesson_completed" && !event.practice && !event.group &&
    event.entry !== "preview" && event.questionsAnswered > 0;
}

type Direction = RoundChallenge["direction"];

function directionOf(round: LessonCompletedEvent): Direction | undefined {
  if (round.firstTryAccuracy >= ADVANCE_ACCURACY) return "stretch";
  if (round.firstTryAccuracy < STRUGGLING_ACCURACY) return "warmup";
}

/** Use the shortest consistent run with at least two rounds and eight
 * first attempts. Short puzzles may need more rounds to reach that bar. */
export function challengeDirection(round: LessonCompletedEvent, history: readonly LearningEvent[]) {
  if (!teachingRound(round)) return;
  const direction = directionOf(round);
  if (!direction) return;
  let answered = round.questionsAnswered;
  for (let i = history.length - 1; i >= 0; i--) {
    const event = history[i];
    if (!teachingRound(event) || event.id === round.id || event.learnerId !== round.learnerId ||
        event.skillId !== round.skillId || event.conceptKey !== round.conceptKey) continue;
    if (directionOf(event) !== direction) return;
    answered += event.questionsAnswered;
    if (answered >= MIN_EVIDENCE) return direction;
  }
}

/** Restrict the offer to the child's visible teaching path and grade. */
export function selectChallenge(
  current: ResolvedLesson,
  direction: Direction,
  completed: Record<number, number>,
  viewer: Viewer,
) {
  const level = difficultyLevel(current.difficulty);
  if (!level || !current.conceptKey || isPracticeLesson(current)) return;
  const path = skillPathLessons(current, viewer);
  const at = path.findIndex(l => l.ref === current.ref);
  if (at < 0) return;
  const target = direction === "stretch" ? level + 1 : level - 1;
  const fits = (lesson: ResolvedLesson) =>
    lesson.conceptKey === current.conceptKey && difficultyLevel(lesson.difficulty) === target &&
    lesson.ageBand && lesson.ageBand[0] <= viewer.age && viewer.age <= lesson.ageBand[1];

  if (direction === "warmup") {
    const earlier = path.slice(0, at).reverse().find(l => completed[l.levelNumber] > 0 && fits(l));
    if (earlier) return { direction, lesson: earlier, number: path.indexOf(earlier) + 1 };
    return;
  }

  // The SDK closes the round just before the app saves stars. Count this
  // completion for prerequisite checks without writing any progress here.
  const next = path[at + 1];
  if (!next || !fits(next) || completed[next.levelNumber] > 0) return;
  const afterRound = { ...completed, [current.levelNumber]: 1 };
  if (isUnlocked(next, afterRound, viewer)) return { direction, lesson: next, number: at + 2 };
}
