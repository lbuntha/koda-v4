import { ChildSettingsAPI, studyDay, type AllowedHours, type ChildSettings } from "../lib/childSettings";
import { LearningLog, localDayOf } from "../lib/learning/learningLog";
import { SessionTimeAPI, nextOpeningHour, studyGateNow, type StudyGate } from "../lib/sessionTime";
import { planEventsSince, stepDoneAnywhere, storedPlanFor, type TodayPlan } from "../lib/todayPlan";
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
  if (typeof reminder === "number") return reminder;
  const shift = settings.schoolShift;
  return shift && shift in SHIFT_STUDY_HOUR ? SHIFT_STUDY_HOUR[shift as keyof typeof SHIFT_STUDY_HOUR] : null;
}

/** Today's closing hour, or null when any hour is open. */
export const closingHour = (hours: AllowedHours | null): number | null => hours?.to ?? null;

const breakKey = (learner: string) => `koda.suggest.break.${learner}`;
const memoryKey = (learner: string) => `koda.suggest.memory.${learner}`;
/** The diary outlives the tab: kept on the device, per child. */
const diaryKey = (learner: string) => `koda.suggest.diary.${learner}`;

function loadDiary(learner: string): SuggestMemory["diary"] {
  try {
    const raw = JSON.parse(localStorage.getItem(diaryKey(learner)) ?? "null");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
    const diary: NonNullable<SuggestMemory["diary"]> = {};
    for (const [idea, entry] of Object.entries(raw as Record<string, { yes?: unknown; no?: unknown }>)) {
      const days = (v: unknown) => (Array.isArray(v) ? v.filter((d): d is string => typeof d === "string") : []);
      diary[idea] = { yes: days(entry?.yes), no: days(entry?.no) };
    }
    return diary;
  } catch {
    return undefined;
  }
}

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
    return withDiary({ last: typeof raw.last === "string" ? raw.last : null, shown: 0, declined: raw.declined ?? {} });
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

/** How far today's plan has got, for the brain. */
export function planProgress(plan: TodayPlan | null, done: readonly boolean[]): SuggestContext["plan"] {
  if (!plan || !plan.steps.length) return null;
  return {
    total: plan.steps.length,
    done: done.filter(Boolean).length,
    fixesLeft: plan.steps.filter((s, i) => s.kind === "fix" && !done[i]).length,
  };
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
}): SuggestContext {
  const { now, gate, settings } = input;
  return {
    nowMs: now.getTime(),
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
  };
}

/** The brain's context for this child, now, read from the app's stores. */
export function suggestContext(input: { learner: string; now?: Date; likes: readonly string[]; memory: SuggestMemory }): SuggestContext {
  const now = input.now ?? new Date();
  const settings = ChildSettingsAPI.for(input.learner);
  const plan = storedPlanFor(input.learner, localDayOf(now));
  const events = plan ? LearningLog.all({ since: planEventsSince(plan) }) : [];
  const done = plan ? plan.steps.map((step) => stepDoneAnywhere(step, plan, events, input.learner)) : [];
  const gate = studyGateNow(now);
  return contextFrom({
    now,
    gate,
    settings,
    opensAt: gate.closed ? nextOpeningHour(settings, now) : null,
    plan: planProgress(plan, done),
    studied: studiedSinceBreak(input.learner, SessionTimeAPI.spentToday(input.learner, now)),
    likes: input.likes,
    memory: input.memory,
  });
}
