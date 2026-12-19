import { readInterests, type Interest } from "../../../lib/interests";
import { activeLearnerId } from "../../../lib/learning/learningLog";

/**
 * The child's interests, choosing what a question is *about*.
 *
 * A child who picked animals counts fish and butterflies more often than
 * pencils. "More often", not "only": most questions (`share`, two in three)
 * come from what the child likes when anything matches, and the rest from the
 * whole set, so every child still meets every object and no lesson turns into
 * one picture over and over.
 *
 * Read on each question rather than once: interests can change between
 * sessions, and the read is one small local value. No learner, no interests,
 * or nothing that matches → the whole set, exactly as before.
 */
export function preferInterests<T>(
  items: readonly T[],
  tagsOf: (item: T) => readonly Interest[] | undefined,
  options: { share?: number; random?: () => number; interests?: readonly Interest[] | null } = {},
): readonly T[] {
  const random = options.random ?? Math.random;
  const learner = activeLearnerId();
  const liked = options.interests !== undefined ? options.interests : learner ? readInterests(learner) : null;
  if (!liked?.length) return items;
  const matching = items.filter((item) => tagsOf(item)?.some((tag) => liked.includes(tag)));
  if (!matching.length || matching.length === items.length) return items;
  return random() < (options.share ?? 2 / 3) ? matching : items;
}
