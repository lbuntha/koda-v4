import { useSession } from "../../../lib/sync/useSession";
import { ageFromBirthYear } from "../../viewer";
import type { PracticeSetup } from "../../kit";
import { lessons } from "../lessons.json";

const starts = new Map(lessons.filter(l => l.params.question.mode)
  .map(l => [l.params.question.mode!, l.ageBand[0]]));

// A mixed set can span several grades. Keep the order and paired questions
// from the curriculum, without changing a race or a placement probe.
export function practiceForAge<T extends PracticeSetup & { seed?: string }>(setup: T, age?: number): T {
  if (!age || setup.seed || !setup.practice || !setup.modes?.length) return setup;
  const modes = setup.modes.filter(mode => (starts.get(mode) ?? 0) <= age);
  if (!modes.length || modes.length === setup.modes.length) return setup;
  return { ...setup, modes };
}

export function usePracticeSetup<T extends PracticeSetup>(setup: T): T {
  const session = useSession();
  const age = session?.learnerId && session.learnerBirthYear ? ageFromBirthYear(session.learnerBirthYear) : undefined;
  return practiceForAge(setup, age);
}
