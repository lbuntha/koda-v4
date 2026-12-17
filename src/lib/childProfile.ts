import { companionMemory } from "./companion";
import { XpLedger } from "./xpLedger";
import { teachingResults } from "./learning/teachingMemory";
import { ageFromBirthYear } from "../skills/viewer";
import { teachingBandFor } from "../skills/kit/teaching";
import { ChildSettingsAPI, studyDay } from "./childSettings";
import { currentLanguage } from "./i18n";
import { readInterests } from "./interests";
import { LearningLog, activeLearnerId, localDayOf } from "./learning/learningLog";
import { getAllMastery } from "./learning/mastery";
import { dueMistakes, dueTopics, readReview } from "./learning/review";
import { readLearningGrade } from "./learningGrade";
import { loadDiary } from "./suggestionDiary";
import { SessionAPI, type Session } from "./sync/session";

/** Never substitute the catalogue's preview age for an unknown learner age. */
export function learnerAge(session: Session | null, learner: string, now = new Date()): number | null {
  if (session?.learnerBirthYear == null || session.platformRole === "admin" || session.platformRole === "core") return null;
  if (session.learnerId && session.learnerId !== learner) return null;
  return ageFromBirthYear(session.learnerBirthYear, now.getFullYear());
}

/** The planner needs the source events but should not compute every mastery on each render. */
export function readPlanningProfile(now = new Date()) {
  const learner = activeLearnerId();
  const today = localDayOf(now);
  const settings = ChildSettingsAPI.for(learner);
  const history = LearningLog.all();
  const memory = companionMemory(learner, today, history, XpLedger.activeDays(learner), XpLedger.total(learner));
  return {
    learner, today, settings, history, memory, daysAway: memory.daysAway,
    age: learnerAge(SessionAPI.current(), learner, now),
    review: readReview(learner),
  };
}

/**
 * Active child's offline snapshot. Re-read after a learner or store change.
 * No second persisted profile, raw answers, birth year or conversation text.
 * The study gate still decides access, including subscription limits.
 */
export function readChildProfile(now = new Date()) {
  const { learner, today, settings, age, review, daysAway, memory } = readPlanningProfile(now);
  const { sessionMinutes, allowedHours, reminderHour } = studyDay(settings, now);
  const mastery = getAllMastery();
  return {
    learner, today, age,
    teachingBand: teachingBandFor(age ?? undefined),
    interfaceLanguage: currentLanguage(),
    learningGrade: readLearningGrade(learner),
    settings,
    schedule: { sessionMinutes, allowedHours, reminderHour: reminderHour ?? null },
    learning: {
      mastery,
      teaching: teachingResults(LearningLog.profile().teaching),
      strengths: mastery.filter(m => m.status === "mastered").map(m => m.conceptKey),
      needsSupport: mastery.filter(m => m.status === "struggling").map(m => m.conceptKey),
      dueLessons: dueMistakes(review, today).map(m => m.key),
      dueConcepts: dueTopics(review, today).map(t => t.conceptKey),
      daysAway,
    },
    engagement: {
      companion: memory,
      interests: readInterests(learner) ?? [],
      skills: LearningLog.skillUsage().map(({ skillId, plays, completed, abandoned, lastUsedTs }) =>
        ({ skillId, plays, completed, abandoned, lastUsedTs })),
      suggestions: loadDiary(learner) ?? {},
    },
  };
}

export type ChildProfile = ReturnType<typeof readChildProfile>;
