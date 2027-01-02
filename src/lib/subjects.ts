import { useMemo, useSyncExternalStore } from "react";
import { System } from "./sync/system";

export const SUBJECT_SETTING = "learning.subjects";
/** The tones a subject may wear: the lesson icon tones, never amber. */
export const SUBJECT_TONES = ["cyan", "indigo", "purple", "pink", "emerald"] as const;
export type SubjectTone = (typeof SUBJECT_TONES)[number];
export interface Subject {
  id: string;
  name: string;
  /** Art id drawn on the subject's Learn tile and strength chip, e.g. "kit-letters". */
  icon?: string | null;
  /** One of the lesson icon tones (cyan, indigo, purple, pink, emerald). */
  tone?: string | null;
}
export interface SubjectCatalog { subjects: Subject[]; assignments: Record<string, string> }
/** The subject that holds every game: Discovery opens it as the Thinking Games page. */
export const THINKING = "thinking";
export const DEFAULT_SUBJECTS: SubjectCatalog = {
  subjects: [
    { id: "math", name: "Math" },
    { id: "english", name: "English", icon: "kit-letters", tone: "indigo" },
    { id: "science", name: "Science", icon: "kit-hint", tone: "cyan" },
    { id: "social-studies", name: "Social Studies", icon: "kit-globe", tone: "emerald" },
    { id: "art", name: "Art", icon: "kit-palette", tone: "pink" },
    { id: THINKING, name: "Thinking Games" },
  ],
  assignments: {
    "prek-math": "math",
    "prek-words": "english",
    "prek-art": "art",
    measurement: "math",
    "market-day": "math",
    "reverse-math": "math",
    science: "science",
    "kindergarten-community": "social-studies",
    "kindergarten-science": "science",
    "kindergarten-english": "english",
    "kindergarten-math": "math",
    "grade1-math": "math",
    "grade2-math": "math",
    "grade3-math": "math",
    "grade1-english": "english",
    "grade2-english": "english",
    "grade3-english": "english",
    "grade1-science": "science",
    "grade2-science": "science",
    "grade3-science": "science",
    "grade1-community": "social-studies",
    "grade2-community": "social-studies",
    "grade3-community": "social-studies",
    counting: "math",
    addition: "math",
    subtraction: "math",
    multiplication: "math",
    division: "math",
    fractions: "math",
    observation: "thinking",
    "cube-play": "thinking",
    "bottle-sort": "thinking",
    "color-sweeper": "thinking",
    "category-sort": "thinking",
    sudoku: "thinking",
    "dot-connect": "thinking",
    "cross-math": "thinking",
    "number-merge": "thinking",
    "tile-match": "thinking",
    "box-split": "thinking",
    tangram: "thinking",
    "counting-adventure": "thinking",
  },
};

/** The owner's subjects, then the ones Koda ships that their saved list does not have yet. */
export const knownSubjects = (catalog: SubjectCatalog): Subject[] => [
  ...catalog.subjects,
  ...DEFAULT_SUBJECTS.subjects.filter((own) => !catalog.subjects.some((subject) => subject.id === own.id)),
];

/**
 * The owner's saved list, completed: a skill they never filed sits in the subject
 * it ships with, and that subject joins the list. Every page reads this one, so the
 * Studio, Subjects, Discovery and reports agree on where a skill is.
 */
export function filedSubjects(catalog: SubjectCatalog): SubjectCatalog {
  const named = (name: string) => catalog.subjects.find((subject) => subject.name.trim().toLowerCase() === name.toLowerCase());
  const subjects = catalog.subjects.map((subject) =>
    // Its name before it held every game. A name the owner typed is kept.
    subject.id === THINKING && subject.name === "Thinking" && !named("Thinking Games") ? { ...subject, name: "Thinking Games" } : subject);
  const assignments = { ...catalog.assignments };
  for (const [skillId, shippedId] of Object.entries(DEFAULT_SUBJECTS.assignments)) {
    if (assignments[skillId]) continue;
    const shipped = DEFAULT_SUBJECTS.subjects.find((subject) => subject.id === shippedId)!;
    const home = subjects.find((subject) => subject.id === shippedId) ?? named(shipped.name);
    if (!home) subjects.push(shipped);
    assignments[skillId] = home?.id ?? shippedId;
  }
  return { subjects, assignments };
}

export function validateSubjects(catalog: SubjectCatalog): string | null {
  if (!Array.isArray(catalog.subjects) || catalog.subjects.length > 100) return "Use up to 100 subjects.";
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const subject of catalog.subjects) {
    if (!subject || typeof subject.id !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(subject.id) || ids.has(subject.id)) return "Each subject needs a unique ID.";
    if (typeof subject.name !== "string" || !subject.name.trim() || subject.name.trim().length > 60) return "Subject names must be 1–60 characters.";
    const name = subject.name.trim().toLowerCase();
    if (names.has(name)) return "Subject names must be unique.";
    if (subject.icon != null && (typeof subject.icon !== "string" || !/^[a-z0-9-]{1,80}$/.test(subject.icon))) return "A subject's picture must be an art id.";
    if (subject.tone != null && !SUBJECT_TONES.includes(subject.tone as SubjectTone)) return "Pick a subject colour from the list.";
    ids.add(subject.id);
    names.add(name);
  }
  if (!catalog.assignments || typeof catalog.assignments !== "object" || Array.isArray(catalog.assignments)) return "Choose subjects for your skills.";
  if (Object.values(catalog.assignments).some((id) => typeof id !== "string" || !ids.has(id))) return "Reassign skills before removing their subject.";
  return null;
}

export function parseSubjects(value: unknown): SubjectCatalog {
  try {
    const parsed = JSON.parse(String(value)) as SubjectCatalog;
    return validateSubjects(parsed) ? DEFAULT_SUBJECTS : parsed;
  } catch {
    return DEFAULT_SUBJECTS;
  }
}

export function useSubjects(): SubjectCatalog {
  const settings = useSyncExternalStore(System.subscribe, System.snapshot);
  return useMemo(() => filedSubjects(parseSubjects(settings[SUBJECT_SETTING])), [settings]);
}

export function subjectForSkill(catalog: SubjectCatalog, skillId: string): Subject | undefined {
  return catalog.subjects.find((subject) => subject.id === catalog.assignments[skillId]);
}
