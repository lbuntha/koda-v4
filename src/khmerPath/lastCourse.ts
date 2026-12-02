/** The language course this learner played last, so Learn's one Play continues it. Per learner, on this device. */

import { activeLearnerId } from "../lib/learning";

const keyFor = (learner: string) => `koda_path_last_course_v1:${learner}`;

export const LastCourse = {
  get(learner = activeLearnerId()): string {
    try {
      return localStorage.getItem(keyFor(learner)) || "km";
    } catch {
      return "km";
    }
  },
  set(course: string, learner = activeLearnerId()) {
    try {
      localStorage.setItem(keyFor(learner), course);
    } catch {
      /* storage off: Learn opens Khmer, as before */
    }
  },
};
