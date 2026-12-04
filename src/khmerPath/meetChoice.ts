/**
 * The key word each child chose when meeting a letter (Meet, when a letter has
 * more than one). Kept on this device only, per learner: on another device the
 * child gets the recommended word (`meetWordFor`) and is not asked again.
 */

const PREFIX = "koda_path_meet_choice_v1";

const keyFor = (learner: string) => `${PREFIX}:${learner}`;

function read(learner: string): Record<string, string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(keyFor(learner)) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export const MeetChoice = {
  /** The text of the key word this child chose for a course's letter, if any. */
  get(learner: string, course: string, letterId: string): string | null {
    return read(learner)[`${course}:${letterId}`] ?? null;
  },
  set(learner: string, course: string, letterId: string, word: string): void {
    try {
      localStorage.setItem(keyFor(learner), JSON.stringify({ ...read(learner), [`${course}:${letterId}`]: word }));
    } catch {
      /* storage full or off: the choice still holds on this screen */
    }
  },
};
