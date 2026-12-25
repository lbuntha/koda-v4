import { useMemo } from "react";
import { useSession } from "../../../lib/sync/useSession";
import { ageFromBirthYear } from "../../viewer";
import type { PracticeSetup } from "../practice";
import type { Pace } from "../round/pace";

/**
 * The next question, a little harder or easier when the child is ready.
 *
 * A question's numbers often depend on each other, so narrowing one range can
 * leave nothing legal to ask. Two legal questions are drawn instead and the one
 * that suits the pace is kept. A shared race (`seed`) always draws just one.
 */
export function pacedDraw<Q>(
  setup: object, pace: Pace | undefined, seen: Set<string>, draw: (seen: Set<string>) => Q, difficulty: (question: Q) => number,
): Q {
  if (!pace || ("seed" in setup && setup.seed)) return draw(seen);
  const [first, second] = [0, 1].map(() => {
    const used = new Set(seen);
    const question = draw(used);
    return { used, question, size: difficulty(question) };
  });
  const chosen = (second.size - first.size) * pace > 0 ? second : first;
  chosen.used.forEach((key) => seen.add(key));
  return chosen.question;
}

/** A mixed set keeps its order and drops only the methods taught to older children. */
export function practiceForAge<T extends PracticeSetup & { seed?: string }>(
  setup: T, taughtFrom: ReadonlyMap<string, number>, age?: number,
): T {
  if (!age || setup.seed || !setup.practice || !setup.modes?.length) return setup;
  const modes = setup.modes.filter((mode) => (taughtFrom.get(mode) ?? 0) <= age);
  return !modes.length || modes.length === setup.modes.length ? setup : { ...setup, modes };
}

export function usePracticeForAge<T extends PracticeSetup>(setup: T, taughtFrom: ReadonlyMap<string, number>): T {
  const session = useSession();
  const age = session?.learnerId && session.learnerBirthYear ? ageFromBirthYear(session.learnerBirthYear) : undefined;
  return useMemo(() => practiceForAge(setup, taughtFrom, age), [setup, taughtFrom, age]);
}
