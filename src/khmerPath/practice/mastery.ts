/**
 * Practice to mastery: the score a child fills to 100 at a stop, the order
 * questions come in, and the score kept on this device between visits.
 *
 * The meter's points are mastery, never XP: XP follows the skills' rule
 * (`scoreRound` on first-try answers) when the stop is mastered.
 */

import { activeLearnerId } from "../../lib/learning";
import { progressId } from "../progress";

export const MASTERED = 100;
/** From here questions are harder and worth less, and a mistake costs more. */
export const CHALLENGE_AT = 80;

/** The meter after one answer: +15 / −8, and in the Challenge Zone +10 / −10, kept within 0–100. */
export function scoreAfter(score: number, right: boolean): number {
  const zone = score >= CHALLENGE_AT;
  const next = score + (right ? (zone ? 10 : 15) : zone ? -10 : -8);
  return Math.max(0, Math.min(MASTERED, next));
}

export interface Queued {
  key: string;
  /** The kind of question: the first pass takes one of each kind in turn. */
  kind?: string;
  challenge: boolean;
  /** False: shown to read, without points, once per round. */
  scored: boolean;
}

export interface QueueState<Q extends Queued> {
  normal: Q[];
  challenge: Q[];
  pool: { normal: Q[]; challenge: Q[] };
  served: number;
  seenKinds: ReadonlySet<string>;
  last: string | null;
  seed: number;
}

function shuffle<T>(list: readonly T[], seed: number): T[] {
  const out = [...list];
  let s = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** One of each kind in turn (kinds in the order they first appear), each kind keeping its own order. */
function alternate<Q extends Queued>(list: readonly Q[]): Q[] {
  const byKind = new Map<string, Q[]>();
  for (const q of list) byKind.set(q.kind ?? "", [...(byKind.get(q.kind ?? "") ?? []), q]);
  const out: Q[] = [];
  for (let i = 0; out.length < list.length; i++) for (const qs of byKind.values()) if (qs[i]) out.push(qs[i]);
  return out;
}

export function startQueue<Q extends Queued>(normal: Q[], challenge: Q[], seed: number): QueueState<Q> {
  return { normal: alternate(normal), challenge: alternate(challenge), pool: { normal: [...normal], challenge: [...challenge] }, served: 0, seenKinds: new Set(), last: null, seed };
}

/** Another pass over a pool: shuffled, scored questions only, not starting with the one just asked. */
function refill<Q extends Queued>(pool: readonly Q[], last: string | null, seed: number): Q[] {
  const out = shuffle(
    pool.filter((q) => q.scored),
    seed,
  );
  if (out.length > 1 && out[0].key === last) out.push(out.shift()!);
  return out;
}

export function nextQuestion<Q extends Queued>(s: QueueState<Q>, score: number): { q: Q; s: QueueState<Q> } {
  const inChallenge = score >= CHALLENGE_AT && s.pool.challenge.length > 0;
  // Give new activity types priority as the round enters the Challenge Zone.
  const introduction = inChallenge && s.served > 0 ? s.normal.findIndex((q) => q.kind && !s.seenKinds.has(q.kind)) : -1;
  const which: "normal" | "challenge" = inChallenge && introduction < 0 ? "challenge" : "normal";
  let list = s[which];
  if (!list.length) list = refill(s.pool[which], s.last, s.seed + s.served + 1);
  // A list that came out empty (only unscored questions): the other list, or ask again what there is.
  if (!list.length) list = s.pool[which].length ? [...s.pool[which]] : [...s.pool.normal, ...s.pool.challenge];
  if (introduction > 0) list = [list[introduction], ...list.slice(0, introduction), ...list.slice(introduction + 1)];
  // Not the same question twice in a row when another is waiting.
  if (list.length > 1 && list[0].key === s.last) list = [list[1], list[0], ...list.slice(2)];
  const [q, ...rest] = list;
  const seenKinds = q.kind && !s.seenKinds.has(q.kind) ? new Set([...s.seenKinds, q.kind]) : s.seenKinds;
  return { q, s: { ...s, [which]: rest, served: s.served + 1, seenKinds, last: q.key } };
}

/** A missed question comes back two questions later. */
export function missedAgain<Q extends Queued>(s: QueueState<Q>, q: Q): QueueState<Q> {
  const which = q.challenge && s.pool.challenge.some((c) => c.key === q.key) ? "challenge" : "normal";
  const list = s[which].filter((x) => x.key !== q.key);
  return { ...s, [which]: [...list.slice(0, 2), q, ...list.slice(2)] };
}

const PREFIX = "koda_path_practice_v1";
type Store = Record<string, number>;
const keyFor = (learner: string) => `${PREFIX}:${learner}`;

function read(learner: string): Store {
  try {
    const parsed = JSON.parse(localStorage.getItem(keyFor(learner)) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Store) : {};
  } catch {
    return {};
  }
}

/** Each stop's meter, per learner, on this device (a nudge, like `Missed`: a new tablet starts at 0 and loses nothing earned). */
export const PracticeScores = {
  get(course: string, stopId: string, learner = activeLearnerId()): number {
    const v = read(learner)[progressId(course, stopId)];
    return typeof v === "number" && v >= 0 && v <= MASTERED ? v : 0;
  },
  set(course: string, stopId: string, score: number, learner = activeLearnerId()) {
    try {
      localStorage.setItem(keyFor(learner), JSON.stringify({ ...read(learner), [progressId(course, stopId)]: score }));
    } catch {
      /* storage full: the meter starts again next time */
    }
  },
  /** Tests. */
  reset() {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k);
  },
};
