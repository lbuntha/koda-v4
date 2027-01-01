import { useLearnerGrade } from "./ChildLearning";
import { companionMoment, type CompanionMoment } from "../../lib/companion";
import React from "react";
import { earnPlanDone } from "../../lib/coinEarner";
import { getCourseLessons } from "../../curriculum";
import { dailyLessonChoices } from "../../curriculum/dailyLessons";
import { premiumLocked } from "../../lib/premiumLessons";
import { useBilling } from "../../lib/useBilling";
import { PracticeProgressAPI } from "../../lib/practiceProgress";
import { useSkillRegistrations } from "../../lib/skillRegistrationApi";
import { usePermissions, useSession } from "../../lib/sync";
import { useSkillCatalog } from "../../lib/useSkillCatalog";
import { isMainFor } from "../../lib/skillCatalog";
import { prioritySkills } from "../../lib/mainSkills";
import { useSubjects } from "../../lib/subjects";
import { TodaySkips } from "../../lib/todaySkips";
import { TodayPlanStore, healPlan, markStepsDone, planEventsSince, planFor, stepDone, stepKey, storedPlanFor, type PlanStep, type TodayPlan } from "../../lib/todayPlan";
import { BookStore } from "../../library/bookStore";
import { TraceShelf } from "../../trace/data/shelf";
import { readPlanningProfile } from "../../lib/childProfile";
import { LearningLog, localDayOf } from "../../lib/learning/learningLog";
import { useStudyGate } from "../../lib/sessionTime";
import { ChildSettingsAPI } from "../../lib/childSettings";
import { shelfBundles, useTodayPicks } from "./useToday";

/**
 * Today's plan for the learner on this device: made once a day, healed when a
 * book or set is swapped out, ticked off from the learning log (and the other
 * devices), and paid for when it is all done.
 *
 * One hook for every screen that shows the plan — Home and Koda's room — so
 * the plan exists whichever the child opens first, and both read the same one.
 * A parent's screen has no plan (null).
 */
export function useTodayPlan({ completedLevels, puzzle }: {
  completedLevels: Record<number, number>;
  /** Whether the word puzzle can be opened from here (it is the plan's last step). */
  puzzle: boolean;
}): {
  plan: TodayPlan | null;
  encouragement: CompanionMoment | null;
  /** One per step: done here or on another device. */
  done: boolean[];
  learner: string;
  /** Whether a lesson can be started today (registered, on the family's plan). */
  startable(ref: string): boolean;
  contentAvailable(step: PlanStep): boolean;
  /** Read through pending sync and shelf changes even before React repaints. */
  latestPlan(): TodayPlan | null;
  refresh(): void;
  completedLevels: Record<number, number>;
} {
  const session = useSession();
  const { can } = usePermissions();
  const isParent = Boolean(session && !session.learnerId && can("learner:create"));
  const subjectCatalog = useSubjects();
  const { left } = useStudyGate();
  const { skills, viewer } = useSkillCatalog(completedLevels);
  const { registrations } = useSkillRegistrations();
  const grade = useLearnerGrade();
  useBilling();
  const todayPicks = useTodayPicks();
  /* The plan ticks itself off from the log, and follows the parent's settings and the other devices. */
  const [, refresh] = React.useReducer((n: number) => n + 1, 0);
  React.useSyncExternalStore(TodaySkips.subscribe, TodaySkips.version, TodaySkips.version);
  React.useEffect(() => {
    const offs = [LearningLog.subscribe(refresh), ChildSettingsAPI.subscribe(refresh), TodayPlanStore.subscribe(refresh)];
    return () => offs.forEach((off) => off());
  }, []);

  const now = new Date();
  const { learner, today, settings, age, history, review, daysAway, memory } = readPlanningProfile(now);
  const lessons = getCourseLessons(viewer);
  const byRef = new Map(lessons.map((lesson) => [`${lesson.skillId}/${lesson.id}`, lesson]));
  const byLevel = new Map(lessons.map((lesson) => [lesson.levelNumber, lesson]));
  const skillIds = new Set(skills.map((s) => s.id));
  /* The main courses of the child's own grade need no adding: they are what this year is for. */
  const gradeSkills = new Set(skills.filter((s) => isMainFor(s, grade)).map((s) => s.id));
  const registeredIds = new Set([...registrations.map((r) => r.skillId).filter((id) => skillIds.has(id)), ...gradeSkills]);
  const startable = (ref: string): boolean => {
    const lesson = byRef.get(ref);
    return Boolean(lesson && registeredIds.has(lesson.skillId) && !premiumLocked({ skillId: lesson.skillId, levelNumber: lesson.levelNumber }));
  };

  /* A startable interrupted round keeps its place ahead of new work. */
  const interrupted = PracticeProgressAPI.all()
    .map((saved) => byLevel.get(saved.levelNumber))
    .find((lesson) => lesson !== undefined && startable(lesson.ref));
  const preferredSkills = prioritySkills(settings.priorities, skills, subjectCatalog);
  const read = todayPicks.read ? { bookId: todayPicks.read.book.id, title: todayPicks.read.book.title } : null;
  const write = todayPicks.write ? { collectionId: todayPicks.write.collection.id, title: todayPicks.write.collection.title } : null;
  const color = todayPicks.color ? { collectionId: todayPicks.color.collection.id, title: todayPicks.color.collection.title } : null;
  /* Until both shelves are read from storage they hold only the starter books
     and no collections; a plan kept then would freeze those picks for the day. */
  const shelvesReady = BookStore.ready() && TraceShelf.ready();
  const frozen = isParent || !skills.length
    ? null
    : planFor(learner, {
        day: today,
        now,
        reviewOn: settings.reviewEnabled,
        availableMinutes: left,
        goals: settings.goals,
        store: review,
        canStart: startable,
        newRef: interrupted?.ref,
        lessonChoices: () => dailyLessonChoices({
          learner, viewer, byRef, completedLevels, preferredSkills, gradeSkills, grade, startable,
          history, learnerAge: age,
        }),
        newIsResume: Boolean(interrupted),
        daysAway,
        read,
        write,
        color,
        puzzle,
      }, { keep: shelvesReady });
  // Keep display and tap-time checks on the same shelves, including swaps.
  const hasBook = (id: string) => BookStore.shelf().some(b => b.id === id) && !TodaySkips.has(learner, id);
  const hasCollection = (id: string) => shelfBundles().some(c => c.id === id) && !TodaySkips.has(learner, id);
  const currentPlan = (source: TodayPlan | null) => source && BookStore.ready() && TraceShelf.ready()
    ? healPlan(source, { hasBook, hasCollection, read, write, color })
    : source;
  const plan = currentPlan(frozen);
  const latestPlan = () => currentPlan(storedPlanFor(learner, today) ?? frozen);
  const contentAvailable = (step: PlanStep) => {
    if (step.ref) return startable(step.ref);
    if (step.bookId) return BookStore.ready() && hasBook(step.bookId);
    if (step.collectionId) return TraceShelf.ready() && hasCollection(step.collectionId);
    return step.kind === "puzzle" && puzzle;
  };

  const since = plan ? planEventsSince(plan) : null;
  const events = since ? history.filter(event => event.ts >= since) : [];
  /** Done on this device, from its own log: what this device tells the others. */
  const doneHere = plan ? plan.steps.map((step) => stepDone(step, plan, events, learner)) : [];
  const done = plan ? plan.steps.map((step, i) => doneHere[i] || Boolean(plan.done?.[stepKey(step)])) : [];
  const doneHereKeys = plan ? plan.steps.filter((_, i) => doneHere[i]).map(stepKey).join("|") : "";
  const day = plan?.day ?? "";
  React.useEffect(() => {
    if (!doneHereKeys || !day) return;
    markStepsDone(learner, day, doneHereKeys.split("|"));
  }, [doneHereKeys, day, learner]);
  const allDone = done.length > 0 && done.every(Boolean);
  React.useEffect(() => {
    // Once a day: the earner keeps the key, so a repaint or another device pays nothing more.
    if (allDone && day === localDayOf(new Date())) earnPlanDone(learner);
  }, [allDone, day, learner]);

  const encouragement = companionMoment({ learner, today, age, plan, done, history, memory });
  return { plan, done, learner, startable, encouragement, contentAvailable, latestPlan, refresh, completedLevels };
}
