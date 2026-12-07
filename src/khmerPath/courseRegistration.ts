/**
 * A language course is registered like a skill: on the learner's same list
 * (server, this phone's copy, and the queue that sends it when back online),
 * under its own id, `course:km`. Until it is registered the course shows its
 * units but opens none; admins see everything, as with skills.
 */

import { useSkillRegistrations } from "../lib/skillRegistrationApi";
import { useSession } from "../lib/sync/useSession";
import { useAudienceViewer } from "../skills/viewer";
import { SoundNames } from "../soundNames/store";
import { TraceShelf } from "../trace/data/shelf";
import { letterById } from "./letters";
import { unitReached } from "./path";
import { KhmerPathProgress } from "./progress";
import { cacheStopMedia, ReadContent, type PathUnit } from "./readContent";

export const courseRegistrationId = (course: string) => `course:${course}`;

/** Prepare the current and next units without holding up enrollment or opening the course. */
export async function prepareCourseForOffline(course: string): Promise<void> {
  const reached = (units: readonly PathUnit[]) => unitReached(units, KhmerPathProgress.forCourse(course).all());
  await Promise.all([ReadContent.refresh(course, reached), TraceShelf.refresh(), SoundNames.refresh(course)]);
  const units = ReadContent.units(course) ?? [];
  const start = reached(units);
  const stops = units.slice(start, start + 2).flatMap(({ stops, symbols }) =>
    stops.map((id) => ({ id, content: ReadContent.get(id, course), symbol: symbols?.[id] })),
  );
  const clips = stops.flatMap(({ id, content, symbol: indexedSymbol }) => {
    const symbol = content?.symbol || indexedSymbol || (course === "km" ? letterById(id)?.letter : undefined);
    const clip = symbol ? SoundNames.clipFor(course, symbol) : undefined;
    return clip ? [clip] : [];
  });
  await cacheStopMedia(stops.flatMap(({ content }) => content ? [content] : []), clips);
}

export function useCourseRegistrations() {
  const viewer = useAudienceViewer();
  const session = useSession();
  const { registeredIds, register, unregister } = useSkillRegistrations();
  return {
    /** The learner's age (none for an admin, who sees every unit). */
    age: viewer.showAllSkills || session?.learnerBirthYear == null ? null : viewer.age,
    showAll: viewer.showAllSkills,
    isRegistered: (course: string) => viewer.showAllSkills || registeredIds.has(courseRegistrationId(course)),
    register: async (course: string) => {
      await register(courseRegistrationId(course));
      void prepareCourseForOffline(course).catch(() => undefined);
    },
    unregister: (course: string) => unregister(courseRegistrationId(course)),
  };
}
