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
 *  3 fixMistakes the plan has mistakes waiting
 *  4 rest        studied a while without a break
 *  5 studyTime   the plan is not done and it is study time
 *  6 bedtime     evening, within an hour of closing
 *  7 interest    plan done: something the child likes
 *  8 fun         anything light the place has
 *
 * Never nags: a declined need waits DECLINE_MS, the same suggestion never
 * comes twice running, and a visit gets at most MAX_PER_VISIT (time's up aside).
 */

export type Need = "timesUp" | "finishSoon" | "fixMistakes" | "rest" | "studyTime" | "bedtime" | "interest" | "fun";

/** Something a place can do for a child, and which needs it serves. */
export interface Offer {
  id: string;
  needs: readonly Need[];
  /** Topics it has (for `interest`): a shelf of animal books, say. */
  topics?: readonly string[];
}

export interface SuggestMemory {
  /** The last suggestion, as `need:offer`. */
  last: string | null;
  /** Suggestions shown this visit. */
  shown: number;
  /** When each need was last declined ("Not now"), in ms. */
  declined: Partial<Record<Need, number>>;
}

export interface SuggestContext {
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
  plan: { total: number; done: number; fixesLeft: number } | null;
  /** Minutes studied since the last break. */
  studiedSinceBreak: number;
  /** The hour study time starts, or null for any time. */
  studyHour: number | null;
  /** What the child likes: interests and practice goals. */
  likes: readonly string[];
  memory: SuggestMemory;
}

export interface Suggestion {
  need: Need;
  offer: string;
  /** Words for the bubble: n (minutes or mistakes), hour, topic. */
  values: Record<string, string>;
}

export const DECLINE_MS = 10 * 60_000;
export const MAX_PER_VISIT = 4;
export const REST_AFTER_MIN = 15;
export const FINISH_SOON_MIN = 5;
/** Bedtime is an evening thing: never before this hour. */
export const EVENING_HOUR = 18;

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
      return planOpen && ctx.minutesLeft !== null && ctx.minutesLeft <= FINISH_SOON_MIN ? { n: String(ctx.minutesLeft) } : null;
    case "fixMistakes":
      return planOpen && plan!.fixesLeft > 0 ? { n: String(plan!.fixesLeft) } : null;
    case "rest":
      return ctx.studiedSinceBreak >= REST_AFTER_MIN ? {} : null;
    case "studyTime":
      return planOpen && (ctx.studyHour === null || ctx.hour >= ctx.studyHour) ? {} : null;
    case "bedtime":
      return ctx.closesAt !== null && ctx.hour >= EVENING_HOUR && ctx.hour >= ctx.closesAt - 1 && ctx.hour < ctx.closesAt ? {} : null;
    case "interest":
      return !planOpen && ctx.likes.length ? {} : null;
    case "fun":
      return {};
  }
}

const LADDER: readonly Need[] = ["timesUp", "finishSoon", "fixMistakes", "rest", "studyTime", "bedtime", "interest", "fun"];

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
  return { ...memory, last: key(s.need, s.offer), shown: memory.shown + 1 };
}

/** The child said "Not now": keep quiet about this need for a while. */
export function decline(memory: SuggestMemory, need: Need, nowMs: number): SuggestMemory {
  return { ...memory, declined: { ...memory.declined, [need]: nowMs } };
}
