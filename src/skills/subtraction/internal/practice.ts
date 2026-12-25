import { useSession } from "../../../lib/sync/useSession";
import { ageFromBirthYear } from "../../viewer";
import type { PracticeSetup } from "../../kit";
import { teachingLessons } from "./examples";

const taughtFrom = new Map(teachingLessons.map((lesson) => [lesson.params.question.mode!, lesson.ageBand[0]]));

/** A mixed set keeps its order and drops only the methods taught to older children. */
export function practiceForAge<T extends PracticeSetup & { seed?: string }>(setup: T, age?: number): T {
  if (!age || setup.seed || !setup.practice || !setup.modes?.length) return setup;
  const modes = setup.modes.filter((mode) => (taughtFrom.get(mode) ?? 0) <= age);
  return !modes.length || modes.length === setup.modes.length ? setup : { ...setup, modes };
}

export function usePracticeSetup<T extends PracticeSetup>(setup: T): T {
  const session = useSession();
  const age = session?.learnerId && session.learnerBirthYear ? ageFromBirthYear(session.learnerBirthYear) : undefined;
  return practiceForAge(setup, age);
}
