import React from "react";
import { earnPlanDone } from "../../lib/coinEarner";
import { getCourseLessons, satisfiedConcepts } from "../../curriculum";
import { buildCatalog } from "../../skills/catalog";
import { premiumLocked } from "../../lib/premiumLessons";
import { useBilling } from "../../lib/useBilling";
import { recommendNow } from "../../lib/learning/recommend";
import { PracticeProgressAPI } from "../../lib/practiceProgress";
import { useSkillRegistrations } from "../../lib/skillRegistrationApi";
import { usePermissions, useSession } from "../../lib/sync";
import { useSkillCatalog } from "../../lib/useSkillCatalog";
import { useSubjects } from "../../lib/subjects";
import { TodaySkips } from "../../lib/todaySkips";
import { TodayPlanStore, healPlan, markStepsDone, planEventsSince, planFor, stepDone, stepKey, type TodayPlan } from "../../lib/todayPlan";
import { BookStore } from "../../library/bookStore";
import { TraceShelf } from "../../trace/data/shelf";
import { readReview } from "../../lib/learning/review";
import { LearningLog, activeLearnerId, localDayOf } from "../../lib/learning/learningLog";
import { useStudyGate } from "../../lib/sessionTime";
import { ChildSettingsAPI } from "../../lib/childSettings";
import { XpToday } from "../../lib/xpToday";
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
  /** One per step: done here or on another device. */
  done: boolean[];
  learner: string;
  /** Whether a lesson can be started today (registered, on the family's plan). */
  startable(ref: string): boolean;
} {
  const session = useSession();
  const { can } = usePermissions();
  const isParent = Boolean(session && !session.learnerId && can("learner:create"));
  const subjectCatalog = useSubjects();
  const { left } = useStudyGate();
  const settings = ChildSettingsAPI.current();
  const { skills, viewer } = useSkillCatalog(completedLevels);
  const { registrations } = useSkillRegistrations();
  useBilling();
  const todayPicks = useTodayPicks();
  /* The plan ticks itself off from the log, and follows the parent's settings and the other devices. */
  const [, refresh] = React.useReducer((n: number) => n + 1, 0);
  React.useSyncExternalStore(TodaySkips.subscribe, TodaySkips.version, TodaySkips.version);
  React.useEffect(() => {
    const offs = [LearningLog.subscribe(refresh), ChildSettingsAPI.subscribe(refresh), XpToday.subscribe(refresh), TodayPlanStore.subscribe(refresh)];
    return () => offs.forEach((off) => off());
  }, []);

  const learner = activeLearnerId();
  const lessons = getCourseLessons(viewer);
  const byRef = new Map(lessons.map((lesson) => [`${lesson.skillId}/${lesson.id}`, lesson]));
  const byLevel = new Map(lessons.map((lesson) => [lesson.levelNumber, lesson]));
  const skillIds = new Set(skills.map((s) => s.id));
  const registeredIds = new Set(registrations.map((r) => r.skillId).filter((id) => skillIds.has(id)));
  const startable = (ref: string): boolean => {
    const lesson = byRef.get(ref);
    return Boolean(lesson && registeredIds.has(lesson.skillId) && !premiumLocked({ skillId: lesson.skillId, levelNumber: lesson.levelNumber }));
  };

  /* The new lesson: the child's own unfinished round first, else the recommender's first pick (as Home's lead card). */
  const interrupted = PracticeProgressAPI.all()
    .map((saved) => byLevel.get(saved.levelNumber))
    .find((lesson) => lesson !== undefined && registeredIds.has(lesson.skillId));
  const preferredSkills = new Set(
    Object.keys(subjectCatalog.assignments).filter((id) => settings.priorities?.includes(subjectCatalog.assignments[id])),
  );
  const completedRefs = new Set(lessons.filter((l) => (completedLevels[l.levelNumber] ?? 0) > 0).map((l) => `${l.skillId}/${l.id}`));
  const satisfied = satisfiedConcepts(completedLevels, viewer);
  const catalog = buildCatalog(viewer);
  const lead = interrupted
    ? undefined
    : recommendNow(
        { ...catalog, lessons: catalog.lessons.filter((l) => registeredIds.has(l.skillId) && !premiumLocked({ skillId: l.skillId, levelNumber: l.levelNumber ?? 0 })) },
        { preferredSkills, limit: 3, completed: completedRefs, learnerAge: session?.learnerBirthYear == null ? null : viewer.age, isSatisfied: (key) => satisfied.has(key) },
      )[0];

  /** Whole days since this learner last finished something; null if never. */
  const daysAway = (): number | null => {
    const today = localDayOf(new Date());
    let last: string | null = null;
    for (const e of LearningLog.all()) {
      if (e.learnerId === learner && e.type === "lesson_completed" && e.entry !== "preview" && e.localDay < today) {
        if (!last || e.localDay > last) last = e.localDay;
      }
    }
    if (!last) return null;
    return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / 86_400_000);
  };

  const read = todayPicks.read ? { bookId: todayPicks.read.book.id, title: todayPicks.read.book.title } : null;
  const write = todayPicks.write ? { collectionId: todayPicks.write.collection.id, title: todayPicks.write.collection.title } : null;
  const color = todayPicks.color ? { collectionId: todayPicks.color.collection.id, title: todayPicks.color.collection.title } : null;
  /* Until both shelves are read from storage they hold only the starter books
     and no collections; a plan kept then would freeze those picks for the day. */
  const shelvesReady = BookStore.ready() && TraceShelf.ready();
  const frozen = isParent || !skills.length
    ? null
    : planFor(learner, {
        day: localDayOf(new Date()),
        now: new Date(),
        reviewOn: settings.reviewEnabled,
        availableMinutes: left,
        goals: settings.goals,
        store: readReview(learner),
        canStart: startable,
        newRef: interrupted ? `${interrupted.skillId}/${interrupted.id}` : lead?.lesson.ref ?? null,
        newIsResume: Boolean(interrupted),
        daysAway: daysAway(),
        read,
        write,
        color,
        puzzle,
      }, { keep: shelvesReady });
  const plan = frozen && shelvesReady
    ? healPlan(frozen, {
        // Swapped out counts as gone: the step is filled with the next pick (which leaves it out too).
        hasBook: (id) => BookStore.shelf().some((b) => b.id === id) && !TodaySkips.has(learner, id),
        hasCollection: (id) => shelfBundles().some((c) => c.id === id) && !TodaySkips.has(learner, id),
        read,
        write,
        color,
      })
    : frozen;

  const events = plan ? LearningLog.all({ since: planEventsSince(plan) }) : [];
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

  return { plan, done, learner, startable };
}
