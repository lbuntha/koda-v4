import type { LearningEvent, LessonCompletedEvent, LessonAbandonedEvent } from "./learning/events";
import { WELCOME_BACK_DAYS, type TodayPlan } from "./todayPlan";
import { teachingBandFor, type TeachingBand } from "../skills/kit/teaching";

type Round = LessonCompletedEvent | LessonAbandonedEvent;
type Moment = "welcome" | "resume" | "returned" | "improved" | "supported" | "finished" | "yesterday" | "building" | "regular";
export interface CompanionMoment {
  kind: Moment;
  band: TeachingBand;
  ref?: string;
  count?: string;
}

const DAY = 86_400_000;
const newer = (a: Round, b: Round) => a.ts > b.ts || (a.ts === b.ts && a.seq > b.seq);

export interface CompanionMemory {
  stage: "starting" | "building" | "regular" | "returning";
  activeDays: number;
  daysAway: number | null;
  yesterdayRef?: string;
}

/** Use the previous seven local dates, independent of streaks or time zones.
 * XP confirms a day of activity. Only a completed round can name a lesson. */
export function companionMemory(learner: string, today: string, history: readonly LearningEvent[],
  xpDays: readonly string[] = []): CompanionMemory {
  const now = Date.parse(today);
  const days = new Set<string>();
  let daysAway: number | null = null;
  let yesterday: LessonCompletedEvent | undefined;
  function include(day: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    const gap = (now - Date.parse(day)) / DAY;
    if (!Number.isInteger(gap) || gap <= 0) return;
    if (gap <= 7) days.add(day);
    daysAway = Math.min(daysAway ?? gap, gap);
    return gap;
  }
  for (const day of xpDays) include(day);
  for (const e of history) {
    if (e.learnerId !== learner || e.entry === "preview" || e.type !== "lesson_completed" || e.questionsAnswered <= 0) continue;
    if (include(e.localDay) === 1 && e.skillId && e.lessonId && (!yesterday || newer(e, yesterday))) yesterday = e;
  }
  const stage = daysAway === null ? "starting" : daysAway >= WELCOME_BACK_DAYS ? "returning"
    : days.size >= 3 ? "regular" : "building";
  return { stage, activeDays: days.size, daysAway,
    ...(yesterday && { yesterdayRef: `${yesterday.skillId}/${yesterday.lessonId}` }) };
}

/** Each line has this many wordings in the catalogs: `kind`, `kind2`, `kind3`. */
export const COMPANION_WORDINGS = 3;

/** Pick a wording from the day and the moment itself (which lesson, how many),
 * so Koda says the same thing all day for one moment, and something new when
 * the day or the moment changes. No seed: the first wording. */
export function companionWording(seed: string | undefined, key: string): string {
  if (!seed) return key;
  let h = 0;
  for (const ch of `${seed}|${key}`) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  const n = h % COMPANION_WORDINGS;
  return n === 0 ? key : `${key}${n + 1}`;
}

/** Resolve lesson titles at display time so a language switch or retired lesson is safe. */
export function companionLine(moment: { kind: string; band: string; ref?: string; count?: string },
  titleOf: (ref: string) => string | undefined, number: (n: number) => string, day?: string) {
  const prefix = `companion.${moment.band}.`;
  const title = moment.ref && titleOf(moment.ref);
  const seed = day && `${day}|${moment.ref ?? ""}|${moment.count ?? ""}`;
  if (moment.kind === "yesterday" && !title) return { key: prefix + companionWording(seed, "building") };
  const values: Record<string, string> = {};
  if (title) values.title = title;
  if (moment.count) values.count = number(Number(moment.count));
  const key = moment.kind === "improved" && moment.count ? "improvedBy" : moment.kind;
  return { key: prefix + companionWording(seed, key), values };
}

/** Recognise observable effort. Never infer feelings, compare children, or read conversation text. */
export function companionMoment(input: {
  learner: string;
  today: string;
  age: number | null;
  plan: TodayPlan | null;
  done: readonly boolean[];
  history: readonly LearningEvent[];
  memory?: CompanionMemory;
}): CompanionMoment | null {
  const { learner, today, plan, done, history } = input;
  if (!learner || !plan?.steps.length || plan.day !== today) return null;
  const moment = (kind: Moment): CompanionMoment => ({ kind, band: teachingBandFor(input.age ?? undefined) ?? "guided" });
  if (plan.steps.every((_, i) => done[i])) return moment("finished");

  // The log may contain events pulled out of order. Compare only the same lesson.
  const cutoff = Date.parse(today) - 14 * 86400000;
  let latest: Round | undefined;
  let previous: Round | undefined;
  const eligible = (e: LearningEvent): e is Round =>
    (e.type === "lesson_completed" || e.type === "lesson_abandoned") &&
    e.learnerId === learner && e.entry !== "preview" && Boolean(e.skillId && e.lessonId);
  for (const event of history) {
    if (!eligible(event) || event.localDay !== today) continue;
    if (!latest || newer(event, latest)) latest = event;
  }
  if (!latest) {
    if (done.some(Boolean)) return null;
    const memory = input.memory ?? companionMemory(learner, today, history);
    if (plan.welcomeBack || memory.stage === "returning") return moment("welcome");
    if (plan.steps[0].kind === "continue") return moment("resume");
    if (memory.stage === "regular") return { ...moment("regular"), count: String(memory.activeDays) };
    if (memory.yesterdayRef) return { ...moment("yesterday"), ref: memory.yesterdayRef };
    return memory.stage === "building" ? moment("building") : null;
  }
  if (latest.type === "lesson_abandoned") {
    const ref = `${latest.skillId}/${latest.lessonId}`;
    return plan.steps.some((step, i) => !done[i] && step.ref === ref) ? moment("resume") : null;
  }
  if (latest.questionsAnswered <= 0) return null;
  for (const event of history) {
    if (!eligible(event) || event.skillId !== latest.skillId || event.lessonId !== latest.lessonId ||
        !newer(latest, event) || !(Date.parse(event.localDay) >= cutoff) || event.localDay > today) continue;
    if (!previous || newer(event, previous)) previous = event;
  }
  if (previous?.type === "lesson_abandoned") return moment("returned");
  if (previous && previous.questionsAnswered === latest.questionsAnswered &&
      latest.correctFirstTry > previous.correctFirstTry && previous.correctFirstTry >= 0 &&
      latest.correctFirstTry <= latest.questionsAnswered) {
    const gain = latest.correctFirstTry - previous.correctFirstTry;
    const praise = moment("improved");
    // One point uses the short line too, avoiding plural forms in the count.
    return gain >= 2 && Number.isInteger(gain) && praise.band !== "early"
      ? { ...praise, count: String(gain) } : praise;
  }
  return latest.supportsUsed > 0 ? moment("supported") : null;
}
