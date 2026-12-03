/**
 * A language course is registered like a skill: on the learner's same list
 * (server, this phone's copy, and the queue that sends it when back online),
 * under its own id, `course:km`. Until it is registered the course shows its
 * units but opens none; admins see everything, as with skills.
 */

import { useSkillRegistrations } from "../lib/skillRegistrationApi";
import { useAudienceViewer } from "../skills/viewer";

export const courseRegistrationId = (course: string) => `course:${course}`;

export function useCourseRegistrations() {
  const viewer = useAudienceViewer();
  const { registeredIds, register, unregister } = useSkillRegistrations();
  return {
    /** The learner's age (none for an admin, who sees every unit). */
    age: viewer.showAllSkills ? null : viewer.age,
    showAll: viewer.showAllSkills,
    isRegistered: (course: string) => viewer.showAllSkills || registeredIds.has(courseRegistrationId(course)),
    register: (course: string) => register(courseRegistrationId(course)),
    unregister: (course: string) => unregister(courseRegistrationId(course)),
  };
}
