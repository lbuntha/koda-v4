import type { LearningEvent, LessonCompletedEvent, LessonAbandonedEvent } from "./learning/events";
import { WELCOME_BACK_DAYS, type TodayPlan } from "./todayPlan";
import { teachingBandFor, type TeachingBand } from "../skills/kit/teaching";

type Round = LessonCompletedEvent | LessonAbandonedEvent;
type Moment = "welcome" | "resume" | "returned" | "improved" | "perfect" | "mastered" | "learned" | "busy" | "gentle" | "first" | "supported" | "finished" |
  "yesterday" | "building" | "regular";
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
  /** Never studied on any device: no earlier day here, and nothing in their record (a new phone has no log). */
  firstDay?: boolean;
}

/** Use the previous seven local dates, independent of streaks or time zones.
 * `earlier` is what their record knows (`studiedBefore`). Only a completed round can name a lesson. */
export function companionMemory(learner: string, today: string, history: readonly LearningEvent[],
  earlier?: { days: readonly string[]; ever: boolean }): CompanionMemory {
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
  for (const day of earlier?.days ?? []) include(day);
  for (const e of history) {
    if (e.learnerId !== learner || e.entry === "preview" || e.type !== "lesson_completed" || e.questionsAnswered <= 0) continue;
    if (include(e.localDay) === 1 && e.skillId && e.lessonId && (!yesterday || newer(e, yesterday))) yesterday = e;
  }
  const stage = daysAway === null ? "starting" : daysAway >= WELCOME_BACK_DAYS ? "returning"
    : days.size >= 3 ? "regular" : "building";
  return { stage, activeDays: days.size, daysAway, ...(stage === "starting" && earlier?.ever === false && { firstDay: true }),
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

/** The wording for an age. Teaching bands stop at 12; a teenager gets the oldest wording, not a young child's. */
export const companionBand = (age: number | null | undefined): TeachingBand =>
  teachingBandFor(age ?? undefined) ?? (age != null && age > 12 ? "independent" : "guided");

/** Leaving the same lesson this many times (since last finishing it): Koda is gentle about it. */
export const GENTLE_FROM = 2;

/** Lessons finished in one day that Koda says something about. */
export const BUSY_AT: readonly number[] = [3, 5, 10];

/** A round this good (share right on the first try) is about the learning, even with a little help. */
export const GOOD_SCORE = 0.8;

/** The fewest questions in a round for "better than last time" (0/1 then 1/1 is mostly luck). */
export const IMPROVED_FROM = 3;

/** The fewest questions a round needs before "all right" is worth a cheer. */
export const PERFECT_FROM = 2;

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
  const moment = (kind: Moment): CompanionMoment => ({ kind, band: companionBand(input.age) });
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
    /* No study on any earlier day: the child's very first day with Koda. */
    return memory.stage === "building" ? moment("building") : memory.firstDay ? moment("first") : null;
  }
  if (latest.type === "lesson_abandoned") {
    /* Left again: the times this lesson was left since it was last finished
       (within two weeks). Once is nothing to remark on; more is a hard one, so
       Koda is gentle rather than asking to pick it up. */
    let left = 0;
    let finished = "";
    for (const event of history) {
      if (eligible(event) && event.type === "lesson_completed" && event.skillId === latest.skillId &&
          event.lessonId === latest.lessonId && event.ts > finished) finished = event.ts;
    }
    for (const event of history) {
      if (eligible(event) && event.type === "lesson_abandoned" && event.skillId === latest.skillId &&
          event.lessonId === latest.lessonId && event.ts > finished && Date.parse(event.localDay) >= cutoff) left++;
    }
    if (left >= GENTLE_FROM) return { ...moment("gentle"), count: String(left) };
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
  /* Better than last time, on a round big enough that one answer is not luck. */
  if (previous && previous.questionsAnswered === latest.questionsAnswered && latest.questionsAnswered >= IMPROVED_FROM &&
      latest.correctFirstTry > previous.correctFirstTry && previous.correctFirstTry >= 0 &&
      latest.correctFirstTry <= latest.questionsAnswered) {
    const gain = latest.correctFirstTry - previous.correctFirstTry;
    const praise = moment("improved");
    // One point uses the short line too, avoiding plural forms in the count.
    return gain >= 2 && Number.isInteger(gain) && praise.band !== "early"
      ? { ...praise, count: String(gain) } : praise;
  }
  /* A good day's work: the 3rd, 5th and 10th lesson finished today. */
  let todayCount = 0;
  for (const event of history) {
    if (eligible(event) && event.type === "lesson_completed" && event.localDay === today && event.questionsAnswered > 0) todayCount++;
  }
  if (BUSY_AT.includes(todayCount)) return { ...moment("busy"), count: String(todayCount) };
  const seen = history.some(event => eligible(event) && event.type === "lesson_completed" &&
    event.skillId === latest.skillId && event.lessonId === latest.lessonId && newer(latest, event));
  const real = latest.questionsAnswered >= PERFECT_FROM;
  if (latest.supportsUsed > 0) {
    /* A little help on a new lesson that went well: the learning is the story, not the help. */
    const good = latest.correctFirstTry >= latest.questionsAnswered * GOOD_SCORE;
    return real && good && !seen ? moment("learned") : moment("supported");
  }
  if (!real) return null;
  /* On a real round (one lucky answer is not one), with no help: all right on the
     first try is "perfect" when the lesson is new and "mastered" when done before;
     a new lesson finished at all is "learned". */
  if (latest.correctFirstTry === latest.questionsAnswered) return moment(seen ? "mastered" : "perfect");
  return seen ? null : moment("learned");
}
