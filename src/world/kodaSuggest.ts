import { studiedBefore } from "../lib/learnerProgress";
import { companionMemory, companionMoment } from "../lib/companion";
import { learnerAge } from "../lib/childProfile";
import { SessionAPI } from "../lib/sync/session";
import { diaryKey, loadDiary } from "../lib/suggestionDiary";
import { ChildSettingsAPI, reminderOn, studyDay, type AllowedHours, type ChildSettings } from "../lib/childSettings";
import { LearningLog, localDayOf } from "../lib/learning/learningLog";
import { SessionTimeAPI, nextOpeningHour, studyGateNow, type StudyGate } from "../lib/sessionTime";
import { STEP_MINUTES, planEventsSince, stepDoneAnywhere, storedPlanFor, type TodayPlan } from "../lib/todayPlan";
import { readReview } from "../lib/learning/review";
import type { GoalStand } from "../lib/rewards";
import { SUBJECT_SETTING, filedSubjects, parseSubjects, subjectForSkill } from "../lib/subjects";
import { System } from "../lib/sync";
import { EMPTY_MEMORY, type SuggestContext, type SuggestMemory } from "../skills/kit/world3d/brain/suggest";

/**
 * What Koda's suggestion brain (kit `brain/suggest`) needs to know, read from
 * the app: the day's time and hours (the weekend's own on a weekend), Today's
 * plan, breaks, the parent's schedule and goals, and the child's interests.
 * Any Koda World place builds its context here and passes its own offers.
 */

/** When study time starts after school, by shift (flexible or unset: any time). */
export const SHIFT_STUDY_HOUR = { morning: 14, afternoon: 8, fullDay: 17 } as const;

/** The hour study time starts today: the parent's reminder, else from the school shift. */
export function studyHourFor(settings: ChildSettings, now: Date): number | null {
  const reminder = studyDay(settings, now).reminderHour;
  if (typeof reminder === "number") return reminderOn(settings, now) ? reminder : null;
  const shift = settings.schoolShift;
  return shift && shift in SHIFT_STUDY_HOUR ? SHIFT_STUDY_HOUR[shift as keyof typeof SHIFT_STUDY_HOUR] : null;
}

/** Today's closing hour, or null when any hour is open. */
export const closingHour = (hours: AllowedHours | null): number | null => hours?.to ?? null;

const breakKey = (learner: string) => `koda.suggest.break.${learner}`;
const memoryKey = (learner: string) => `koda.suggest.memory.${learner}`;

/** A break was taken (play, rest, bed): study minutes count again from here. */
export function markBreak(learner: string, spentMinutes: number): void {
  try {
    sessionStorage.setItem(breakKey(learner), String(spentMinutes));
  } catch {
    /* no storage: every visit counts from the start of the day */
  }
}

/** Minutes studied since the last break (today's minutes when none was taken). */
export function studiedSinceBreak(learner: string, spentMinutes: number): number {
  let mark = 0;
  try {
    mark = Number(sessionStorage.getItem(breakKey(learner)) ?? 0) || 0;
  } catch {
    /* none */
  }
  /* A new day's minutes start below yesterday's mark: count from zero. */
  return spentMinutes >= mark ? spentMinutes - mark : spentMinutes;
}

/** What Koda has said and been told "Not now" about, kept across visits in this tab. */
export function loadMemory(learner: string): SuggestMemory {
  const diary = loadDiary(learner);
  const withDiary = (memory: SuggestMemory): SuggestMemory => (diary ? { ...memory, diary } : memory);
  try {
    const raw = JSON.parse(sessionStorage.getItem(memoryKey(learner)) ?? "null");
    if (!raw || typeof raw !== "object" || typeof raw.declined !== "object") return withDiary(EMPTY_MEMORY);
    /* A new visit: Koda may speak again, but remembers what was declined. */
    const encouraged = raw.encouraged;
    const valid = typeof encouraged?.day === "string" && Array.isArray(encouraged.kinds) &&
      encouraged.kinds.every((kind: unknown) => typeof kind === "string");
    return withDiary({ ...(valid ? { encouraged } : {}), last: typeof raw.last === "string" ? raw.last : null, shown: 0, declined: raw.declined ?? {} });
  } catch {
    return withDiary(EMPTY_MEMORY);
  }
}

export function saveMemory(learner: string, memory: SuggestMemory): void {
  const { diary, ...visit } = memory;
  try {
    if (diary) localStorage.setItem(diaryKey(learner), JSON.stringify(diary));
  } catch {
    /* the diary is a nicety */
  }
  try {
    sessionStorage.setItem(memoryKey(learner), JSON.stringify(visit));
  } catch {
    /* forgotten on reload, which is fine */
  }
}

/** What Koda can say about the waiting mistakes: a skill's subject, and the day a lesson's mistake was last made. */
export interface MistakeFacts {
  subjectOf(skillId: string): string | undefined;
  lastWrongDay(ref: string): string | undefined;
  today: string;
}

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** How far today's plan has got, for the brain, and (given the facts) why its mistakes matter. */
export function planProgress(plan: TodayPlan | null, done: readonly boolean[], facts?: MistakeFacts): SuggestContext["plan"] {
  if (!plan || !plan.steps.length) return null;
  const open = plan.steps.filter((_, i) => !done[i]);
  const progress: NonNullable<SuggestContext["plan"]> = {
    total: plan.steps.length,
    done: done.filter(Boolean).length,
    fixesLeft: open.filter((s) => s.kind === "fix").length,
  };
  if (!facts) return progress;
  progress.minutesLeft = open.reduce((sum, step) => sum + STEP_MINUTES[step.kind], 0);
  const fix = open.find((s) => s.kind === "fix" && s.ref);
  if (fix?.ref) {
    const about = facts.subjectOf(fix.ref.split("/")[0]);
    if (about) progress.fixAbout = about;
    const day = facts.lastWrongDay(fix.ref);
    if (day) {
      const ago = daysBetween(day, facts.today);
      progress.fixWhen = ago <= 0 ? "today" : ago === 1 ? "yesterday" : "earlier";
    }
  }
  return progress;
}

/** Fewer steps than this to a goal and Koda mentions it. */
export const GOAL_NEAR_STEPS = 2;

/**
 * The parent's goal (Rewards) the child is closest to, if it is close: the plan
 * goal a step or two away, else the days goal that today would complete.
 * Null offline (the goals come from the server) or when none is near.
 */
export function nearGoal(goals: readonly GoalStand[] | null | undefined): SuggestContext["goal"] {
  if (!goals) return null;
  const plan = goals.find((g) => g.id === "plan" && !g.met && (g.total ?? 0) > 0);
  if (plan) {
    const needed = Math.ceil(((plan.total ?? 0) * (plan.percent ?? 70)) / 100);
    const left = needed - (plan.done ?? 0);
    if (left > 0 && left <= GOAL_NEAR_STEPS) return { id: "plan", left, coins: plan.coins ?? 0 };
  }
  const days = goals.find((g) => g.id === "days" && !g.met && (g.need ?? 0) > 0);
  if (days && (days.need ?? 0) - ((days.run ?? 0) % (days.need ?? 1)) === 1) return { id: "days", left: 1, coins: days.coins ?? 0, need: days.need };
  return null;
}

/** The brain's context from parts already read (pure: the tests use this). */
export function contextFrom(input: {
  now: Date;
  gate: StudyGate;
  settings: ChildSettings;
  opensAt: number | null;
  plan: SuggestContext["plan"];
  studied: number;
  likes: readonly string[];
  memory: SuggestMemory;
  goal?: SuggestContext["goal"];
  encouragement?: SuggestContext["encouragement"];
}): SuggestContext {
  const { now, gate, settings } = input;
  return {
    nowMs: now.getTime(),
    encouragement: input.encouragement,
    hour: now.getHours(),
    minutesLeft: gate.left,
    timeUp: gate.closed,
    /* Named only for hours not yet open; a day whose minutes are spent opens tomorrow. */
    opensAt: gate.outsideHours && !gate.dayDone ? input.opensAt : null,
    /* The gate already holds today's hours (the weekend's own on a weekend). */
    closesAt: closingHour(gate.hours),
    plan: input.plan,
    studiedSinceBreak: input.studied,
    studyHour: studyHourFor(settings, now),
    /* Interests only: the parent's practice goals already order Today's plan. */
    likes: input.likes,
    memory: input.memory,
    day: localDayOf(now),
    goal: input.goal ?? null,
  };
}

/** The brain's context for this child, now, read from the app's stores. */
export function suggestContext(input: { learner: string; now?: Date; likes: readonly string[]; memory: SuggestMemory; goals?: readonly GoalStand[] | null }): SuggestContext {
  const now = input.now ?? new Date();
  const settings = ChildSettingsAPI.for(input.learner);
  const plan = storedPlanFor(input.learner, localDayOf(now));
  const history = plan ? LearningLog.all() : [];
  const since = plan ? planEventsSince(plan) : "";
  const events = history.filter(e => e.ts >= since);
  const done = plan ? plan.steps.map((step) => stepDoneAnywhere(step, plan, events, input.learner)) : [];
  const gate = studyGateNow(now);
  return contextFrom({
    now,
    gate,
    settings,
    opensAt: gate.closed ? nextOpeningHour(settings, now) : null,
    plan: planProgress(plan, done, mistakeFacts(input.learner, now)),
    studied: studiedSinceBreak(input.learner, SessionTimeAPI.spentToday(input.learner, now)),
    likes: input.likes,
    memory: input.memory,
    goal: nearGoal(input.goals),
    encouragement: gate.closed ? null : companionMoment({
      learner: input.learner, today: localDayOf(now), age: learnerAge(SessionAPI.current(), input.learner, now),
      plan, done, history,
      memory: companionMemory(input.learner, localDayOf(now), history, studiedBefore(input.learner)),
    }),
  });
}

/** The facts from this device: the subjects the owner set, and the child's own mistakes. */
function mistakeFacts(learner: string, now: Date): MistakeFacts {
  const subjects = filedSubjects(parseSubjects(System.snapshot()[SUBJECT_SETTING]));
  const mistakes = Object.values(readReview(learner).mistakes);
  return {
    subjectOf: (skillId) => subjectForSkill(subjects, skillId)?.name,
    lastWrongDay: (ref) => mistakes.filter((m) => m.key === ref).map((m) => m.lastWrongDay).sort().pop(),
    today: localDayOf(now),
  };
}
