/**
 * The Language Studio's last copy of what it read: courses, a course's units, a
 * unit's stops. A screen shows the copy at once and asks the server for a fresh
 * one, so an editor on slow internet is not left waiting on every tap. Kept on
 * this device (a few KB a unit); a whole course's stops are kept in memory only.
 */

const PREFIX = "koda_path_studio_v1:";
const memory = new Map<string, unknown>();

export const StudioCache = {
  get<T>(key: string): T | undefined {
    if (memory.has(key)) return memory.get(key) as T;
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw === null) return undefined;
      const value = JSON.parse(raw) as T;
      memory.set(key, value);
      return value;
    } catch {
      return undefined;
    }
  },
  set(key: string, value: unknown, keep = true) {
    memory.set(key, value);
    if (!keep) return;
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* storage full: the copy stays in memory for this visit */
    }
  },
  /** Tests; `keepStored` forgets only this visit's memory, as a reload would. */
  reset({ keepStored = false } = {}) {
    memory.clear();
    if (keepStored) return;
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k);
  },
};

export const cacheKeys = {
  courses: "courses",
  units: (course: string) => `units:${course}`,
  stops: (course: string, unit: string) => `stops:${course}:${unit}`,
  courseStops: (course: string) => `course-stops:${course}`,
  checklist: (course: string) => `checklist:${course}`,
};
