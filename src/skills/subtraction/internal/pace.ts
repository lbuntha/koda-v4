import type { Pace, RoundQuestion } from "../../kit";
import { isRegrouping } from "./data/subtractionNumbers";

type Sized = RoundQuestion & { minuend?: number; subtrahend?: number; difference?: number; values?: number[] };

/** What makes one draw more work than another, by the work the method asks for. */
export function difficulty(q: Sized): number {
  const { minuend: a, subtrahend: b, difference: d } = q;
  if (a === undefined || b === undefined || d === undefined) {
    return (q.values ?? []).reduce((sum, value) => sum + value, 0);
  }
  if (/count_up|match_groups|missing_addend|subtrahend_unknown/.test(q.taskKind)) return d;
  if (/bridge|count_back|path_back|frame|fingers|remove|separate/.test(q.taskKind)) return b;
  return (a <= 999 && isRegrouping(a, b) ? 1000 : 0) + a + b;
}

/**
 * The next question, a little harder or easier when the child is ready.
 *
 * A subtraction's ranges depend on each other (exchanges, bridges, small gaps),
 * so narrowing one of them can leave no legal question. Two legal questions are
 * drawn instead and the one that suits the pace is kept.
 */
export function pacedQuestion<Q extends Sized>(
  setup: object, pace: Pace | undefined, seen: Set<string>, draw: (seen: Set<string>) => Q,
): Q {
  if (!pace || ("seed" in setup && setup.seed)) return draw(seen);
  const candidates = [0, 1].map(() => {
    const used = new Set(seen);
    const question = draw(used);
    return { used, question, size: difficulty(question) };
  });
  const [first, second] = candidates;
  const chosen = (second.size - first.size) * pace > 0 ? second : first;
  chosen.used.forEach((key) => seen.add(key));
  return chosen.question;
}
