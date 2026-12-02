/**
 * The Khmer Path in the learning log.
 *
 * The same `LessonTracker` every skill, book and Trace use, so a hear-and-find
 * round counts as a day practised, shows in the child's journal and the parent's
 * summary, and is counted under Write in Learn's Think · Read · Write (the
 * server's `WRITE_SKILLS`). Writing the letter itself is already logged by
 * Trace (`koda-trace`), through the trace player.
 *
 * The mapping:
 * - **A lesson is one round**: a letter's hear-and-find (`find`), or a group's
 *   check (`check`). Opened on the first tap, so opening a round and leaving
 *   at once records nothing.
 * - **A question is one tap-the-letter**; every tap is an answer, so a wrong
 *   tap then the right one reads as "wrong first time", with the letter tapped.
 * - A Read round (`read`) logs each picture, sentence question and word built.
 * - Nothing is logged for meeting a letter, or for tapping sounds to hear them:
 *   there is nothing to get right.
 */

import { LessonTracker } from "../lib/learning";

export const KHMER_PATH_SKILL_ID = "koda-khmer-path";
export const KHMER_PATH_CONCEPT = "khmer-letters";
/** Another course's practice logs under its own skill (koda-path-en); Khmer keeps the id its children's history has. */
export const LANGUAGE_PATH_PREFIX = "koda-path-";
export const pathSkillId = (course: string): string => (course === "km" ? KHMER_PATH_SKILL_ID : `${LANGUAGE_PATH_PREFIX}${course}`);
export const isPathSkill = (skillId: string): boolean => skillId === KHMER_PATH_SKILL_ID || skillId.startsWith(LANGUAGE_PATH_PREFIX);

/** What a parent reads for the concept, as the other modules name theirs. */
export const KHMER_PATH_CONCEPT_NAMES: Readonly<Record<string, { lesson: string; skill: string }>> = {
  [KHMER_PATH_CONCEPT]: { lesson: "Knowing the Khmer letters", skill: "Learn Khmer" },
};

/** A letter's hear-and-find, a group's check, or a stop's reading. */
export type RoundKind = "find" | "check" | "read";

/** One question as the log sees it. */
export interface LoggedQuestion {
  /** e.g. `khmer_hear`, `khmer_read_picture`, `khmer_build`. */
  taskKind: string;
  /** What is asked, in a word ("hear", a sentence). */
  prompt?: string;
  /** The right answer, as text. */
  expected: string;
  itemCount?: number;
}

export class KhmerPathRecorder {
  private tracker: LessonTracker;
  private open = false;
  /** The question on screen, and whether the log has it yet. */
  private onScreen: { index: number; q: LoggedQuestion; logged: boolean } | null = null;

  constructor(kind: RoundKind, stopId: string, course = "km") {
    this.tracker = new LessonTracker({
      skillId: pathSkillId(course),
      activityId: kind,
      lessonId: course === "km" ? `khmer-path:${stopId}` : `path-${course}:${stopId}`,
      conceptKey: course === "km" ? KHMER_PATH_CONCEPT : `${course}-letters`,
      practice: false,
    });
  }

  private log(index: number, q: LoggedQuestion) {
    this.tracker.present({ questionId: String(index), index, ...q });
  }

  /** Question `index` is on screen. Showing the same one again (a re-render) records nothing. */
  present(index: number, q: LoggedQuestion) {
    if (this.onScreen?.index === index) return;
    this.onScreen = { index, q, logged: this.open };
    if (this.open) this.log(index, q);
  }

  /** A letter was tapped. The first tap opens the round in the log. */
  tapped(index: number, letter: string, correct: boolean) {
    const shown = this.onScreen;
    if (!shown || shown.index !== index) return;
    if (!this.open) {
      this.open = true;
      this.tracker.startLesson("path");
    }
    if (!shown.logged) {
      this.log(index, shown.q);
      shown.logged = true;
    }
    this.tracker.answered({ questionId: String(index), correct, given: letter });
  }

  complete(stars: number, xpEarned: number) {
    if (!this.open) return;
    this.tracker.completeLesson({ stars, xpEarned });
    this.open = false;
  }

  /** Left before the end. A no-op when nothing was answered. */
  abandon() {
    if (!this.open) return;
    this.tracker.abandonLesson();
    this.open = false;
  }
}
