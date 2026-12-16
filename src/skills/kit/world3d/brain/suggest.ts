/**
 * Koda's suggestion brain: what Koda offers a child next, and why.
 *
 * Rules, not AI: a fixed ladder of needs, first match wins, so a parent can
 * always see why Koda said something and it works offline. Any place (Home,
 * Library, Shop, City) passes what it can offer; the brain picks the first
 * offer that serves the most pressing need. Data in, data out: the page builds
 * the context from its own stores and words the bubble itself.
 *
 *  1 timesUp     the day's minutes are spent or it is outside allowed hours
 *  2 finishSoon  a few minutes left and the plan is not done
 *    encouragement  acknowledge effort once per kind each day
 *  3 fixMistakes the plan has mistakes waiting
 *    goalNear    one of the parent's goals is a step or a day away
 *  4 rest        studied a while without a break
 *  5 studyTime   the plan is not done and it is study time
 *  6 bedtime     evening, within an hour of closing
 *  7 interest    plan done: something the child likes
 *  8 fun         anything light the place has
 *
 * Never nags: a declined need waits DECLINE_MS, the same suggestion never
 * comes twice running, and a visit gets at most MAX_PER_VISIT (time's up aside).
 *
 * Remembers across days (the diary, two weeks of Yes and Not now per idea):
 * a light idea turned down three days running rests REST_DAYS; among the
 * offers for a need, the ones the child takes come first, and equal ones take
 * turns by day, so Koda does not say the same thing every day. The pressing
 * needs (time, the plan, mistakes) are never rested.
 */

export type Need = "encouragement" | "timesUp" | "finishSoon" | "fixMistakes" | "goalNear" | "rest" | "studyTime" | "bedtime" | "interest" | "fun";

/** Something a place can do for a child, and which needs it serves. */
export interface Offer {
  id: string;
  needs: readonly Need[];
  /** Topics it has (for `interest`): a shelf of animal books, say. */
  topics?: readonly string[];
}

/** The days a child said Yes and Not now to one idea. */
export interface DiaryEntry {
  yes: string[];
  no: string[];
}

export interface SuggestMemory {
  /** The last suggestion, as `need:offer`. */
  last: string | null;
  /** Suggestions shown this visit. */
  shown: number;
  /** Only message categories are remembered, never lesson results. */
  encouraged?: { day: string; kinds: string[] };
  /** When each need was last declined ("Not now"), in ms. */
  declined: Partial<Record<Need, number>>;
  /** Answers by idea (`need:offer`), the last DIARY_DAYS days. Kept across days. */
  diary?: Record<string, DiaryEntry>;
}

export interface SuggestContext {
  encouragement?: { kind: string; band: string; ref?: string; count?: string } | null;
  nowMs: number;
  hour: number;
  /** Minutes still allowed today, or null for no cap. */
  minutesLeft: number | null;
  /** The day's minutes are spent, or it is outside allowed hours. */
  timeUp: boolean;
  /** The hour Koda opens again (said when time is up). */
  opensAt: number | null;
  /** Today's closing hour, or null for none. */
  closesAt: number | null;
  /** Today's plan, or null when there is none yet. */
  plan: {
    total: number;
    done: number;
    fixesLeft: number;
    /** About how many minutes the steps not done take. */
    minutesLeft?: number;
    /** What the waiting mistakes are about (a subject), and when they were made. */
    fixAbout?: string;
    fixWhen?: "today" | "yesterday" | "earlier";
  } | null;
  /** A parent's goal that is close: what is `left` (steps or days) and the coins it pays. */
  goal?: { id: string; left: number; coins: number; need?: number } | null;
  /** Minutes studied since the last break. */
  studiedSinceBreak: number;
  /** The hour study time starts, or null for any time. */
  studyHour: number | null;
  /** What the child likes: interests and practice goals. */
  likes: readonly string[];
  memory: SuggestMemory;
  /** Today, as YYYY-MM-DD: turns on the diary (rests, favourites, turns). */
  day?: string;
}

export interface Suggestion {
  need: Need;
  offer: string;
  /** Words for the bubble (the reason): n, steps, minutes, about, when, goal, coins, need, hour, topic. */
  values: Record<string, string>;
}

export const DECLINE_MS = 10 * 60_000;
export const MAX_PER_VISIT = 4;
export const REST_AFTER_MIN = 15;
export const FINISH_SOON_MIN = 5;
/** Bedtime is an evening thing: never before this hour. */
export const EVENING_HOUR = 18;
/** How long the diary keeps answers. */
export const DIARY_DAYS = 14;
/** Turned down this many days running, a light idea rests… */
export const REST_AFTER_NO_DAYS = 3;
/** …for this many days. */
export const REST_DAYS = 3;
/** Ideas that may rest: the light ones. The rest of the ladder always matters. */
const MAY_REST: readonly Need[] = ["interest", "fun"];

export const EMPTY_MEMORY: SuggestMemory = { last: null, shown: 0, declined: {} };

const key = (need: Need, offer: string) => `${need}:${offer}`;

/** Whether a need applies now, with the words it needs. */
function needed(need: Need, ctx: SuggestContext): Record<string, string> | null {
  const { plan } = ctx;
  const planOpen = plan !== null && plan.done < plan.total;
  switch (need) {
    case "timesUp":
      return ctx.timeUp ? (ctx.opensAt === null ? {} : { hour: String(ctx.opensAt) }) : null;
    case "finishSoon":
      return planOpen && ctx.minutesLeft !== null && ctx.minutesLeft <= FINISH_SOON_MIN
        ? { n: String(ctx.minutesLeft), steps: String(plan!.total - plan!.done) }
        : null;
    case "encouragement": {
      const { encouragement, day, memory } = ctx;
      if (!encouragement || !day || ctx.studiedSinceBreak >= REST_AFTER_MIN) return null;
      if (memory.encouraged?.day === day && memory.encouraged.kinds.includes(encouragement.kind)) return null;
      return { ...encouragement, day };
    }
    case "fixMistakes":
      if (!planOpen || plan!.fixesLeft <= 0) return null;
      return {
        n: String(plan!.fixesLeft),
        ...(plan!.fixAbout ? { about: plan!.fixAbout } : {}),
        ...(plan!.fixWhen ? { when: plan!.fixWhen } : {}),
      };
    case "goalNear": {
      const goal = ctx.goal;
      if (!planOpen || !goal || goal.left <= 0) return null;
      return { goal: goal.id, n: String(goal.left), coins: String(goal.coins), ...(goal.need !== undefined ? { need: String(goal.need) } : {}) };
    }
    case "rest":
      return ctx.studiedSinceBreak >= REST_AFTER_MIN ? { n: String(ctx.studiedSinceBreak) } : null;
    case "studyTime":
      if (!planOpen || (ctx.studyHour !== null && ctx.hour < ctx.studyHour)) return null;
      return { steps: String(plan!.total - plan!.done), ...(plan!.minutesLeft !== undefined ? { minutes: String(plan!.minutesLeft) } : {}) };
    case "bedtime":
      return ctx.closesAt !== null && ctx.hour >= EVENING_HOUR && ctx.hour >= ctx.closesAt - 1 && ctx.hour < ctx.closesAt ? {} : null;
    case "interest":
      return !planOpen && ctx.likes.length ? {} : null;
    case "fun":
      return {};
  }
}

const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

/** Turned down REST_AFTER_NO_DAYS answer-days running, the last within REST_DAYS. */
function resting(entry: DiaryEntry | undefined, day: string): boolean {
  if (!entry) return false;
  const answered = [...new Set([...entry.yes, ...entry.no])].sort().reverse().slice(0, REST_AFTER_NO_DAYS);
  if (answered.length < REST_AFTER_NO_DAYS || answered.some((d) => entry.yes.includes(d))) return false;
  return dayNumber(day) - dayNumber(answered[0]) <= REST_DAYS;
}

const liking = (entry: DiaryEntry | undefined) => (entry ? entry.yes.length - entry.no.length : 0);

/** The offers for a need, in the order Koda tries them today. */
function ordered(need: Need, fits: readonly Offer[], memory: SuggestMemory, day: string | undefined): Offer[] {
  if (!day) return [...fits];
  const diary = memory.diary ?? {};
  let open = MAY_REST.includes(need) ? fits.filter((o) => !resting(diary[key(need, o.id)], day)) : [...fits];
  /* Liked first; equal ones take turns, a different one first each day. */
  const turn = dayNumber(day);
  open = open
    .map((o, i) => ({ o, i, like: liking(diary[key(need, o.id)]) }))
    .sort((a, b) => b.like - a.like || a.i - b.i)
    .map((x) => x.o);
  const best = open.length ? liking(diary[key(need, open[0].id)]) : 0;
  const tied = open.filter((o) => liking(diary[key(need, o.id)]) === best);
  const shift = turn % Math.max(1, tied.length);
  return [...tied.slice(shift), ...tied.slice(0, shift), ...open.slice(tied.length)];
}

const LADDER: readonly Need[] = ["timesUp", "finishSoon", "encouragement", "fixMistakes", "goalNear", "rest", "studyTime", "bedtime", "interest", "fun"];

/** Koda's next suggestion here, or null (nothing fits, or enough said this visit). */
export function suggest(ctx: SuggestContext, offers: readonly Offer[]): Suggestion | null {
  const { memory } = ctx;
  for (const need of LADDER) {
    /* Time's up is the one thing always worth saying; then nothing else is. */
    if (ctx.timeUp && need !== "timesUp") return null;
    if (need !== "timesUp" && memory.shown >= MAX_PER_VISIT) return null;
    const declinedAt = memory.declined[need];
    if (declinedAt !== undefined && ctx.nowMs - declinedAt < DECLINE_MS) continue;
    const values = needed(need, ctx);
    if (!values) continue;
    let fits = offers.filter((o) => o.needs.includes(need));
    if (need === "interest") {
      const liked = fits.filter((o) => o.topics?.some((t) => ctx.likes.includes(t)));
      if (liked.length) fits = liked;
    }
    fits = ordered(need, fits, memory, ctx.day);
    if (!fits.length) continue;
    const offer = fits.find((o) => key(need, o.id) !== memory.last) ?? fits[0];
    /* The topic Koda names: one this offer has, else the child's first like. */
    if (need === "interest") values.topic = ctx.likes.find((l) => offer.topics?.includes(l)) ?? ctx.likes[0];
    return { need, offer: offer.id, values };
  }
  return null;
}

/** Note a suggestion that was shown. */
export function remember(memory: SuggestMemory, s: Suggestion): SuggestMemory {
  const next = { ...memory, last: key(s.need, s.offer), shown: memory.shown + 1 };
  if (s.need === "encouragement") {
    const { day, kind } = s.values;
    const kinds = memory.encouraged?.day === day ? memory.encouraged.kinds : [];
    next.encouraged = { day, kinds: [...new Set([...kinds, kind])] };
  }
  return next;
}

/** An answer in the diary, dropping days older than DIARY_DAYS. */
function write(memory: SuggestMemory, idea: string, day: string, answer: keyof DiaryEntry): SuggestMemory {
  const oldest = dayNumber(day) - DIARY_DAYS;
  const diary: Record<string, DiaryEntry> = {};
  for (const [k, entry] of Object.entries({ ...memory.diary, [idea]: memory.diary?.[idea] ?? { yes: [], no: [] } })) {
    const add = (list: string[], kind: keyof DiaryEntry) =>
      [...new Set(k === idea && kind === answer ? [...list, day] : list)].filter((d) => dayNumber(d) > oldest);
    const kept = { yes: add(entry.yes, "yes"), no: add(entry.no, "no") };
    if (kept.yes.length || kept.no.length) diary[k] = kept;
  }
  return { ...memory, diary };
}

/** The child took a suggestion ("Let's go!"). */
export function took(memory: SuggestMemory, s: Suggestion, day: string): SuggestMemory {
  return write(memory, key(s.need, s.offer), day, "yes");
}

/** The child said "Not now": keep quiet about this need for a while (and, given the idea and day, note it in the diary). */
export function decline(memory: SuggestMemory, need: Need, nowMs: number, offer?: string, day?: string): SuggestMemory {
  const quiet = { ...memory, declined: { ...memory.declined, [need]: nowMs } };
  return offer && day ? write(quiet, key(need, offer), day, "no") : quiet;
}
