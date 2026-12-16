import { newId } from "./learning/learningLog";
import { request } from "./sync/api";
import { withFreshToken } from "./sync/session";

export const guidanceFields = ["explanation", "alternative", "mistake", "correction", "demonstration", "encouragement"] as const;
export type GuidanceField = typeof guidanceFields[number];
export type Guidance = Record<GuidanceField, string>;
export type TeachingLanguage = "en" | "km";
export interface Strategy {
  name: string;
  lessonRefs: string[];
  en: Guidance;
  km: Guidance;
}
export type PublishedStrategy = Pick<Strategy, "en" | "km"> & { id: string; version?: number };

export interface LibraryEntry {
  id: string;
  revision: number;
  strategy: Strategy;
  published: boolean;
  hasDraft: boolean;
}
export type LibraryAction = "draft" | "publish" | "withdraw";

export function newEntry(): LibraryEntry {
  const blank = { explanation: "", alternative: "", mistake: "", correction: "", demonstration: "", encouragement: "" };
  return {
    id: newId("guide"), revision: 0, published: false, hasDraft: true,
    strategy: { name: "", lessonRefs: [], en: { ...blank }, km: { ...blank } },
  };
}

/** Drafts may be partial. Preview and publication share the same readiness checks. */
export function readiness({ name, lessonRefs, en, km }: Strategy, available: ReadonlySet<string>) {
  if (!name.trim()) return "needName";
  if (!lessonRefs.length || lessonRefs.some(ref => !available.has(ref))) return "needLesson";
  if (!en.explanation.trim() || !km.explanation.trim()) return "needExplanation";
  for (const copy of [en, km]) {
    if (!!copy.mistake.trim() !== !!copy.correction.trim()) return "needCorrection";
  }
  if (guidanceFields.some(field => !!en[field].trim() !== !!km[field].trim())) return "needTranslation";
  return null;
}

export const teachingLibrary = {
  forLesson: (skill: string, lesson: string) => withFreshToken(async token => {
    if (!token) return [];
    const rows = await request<PublishedStrategy[]>(
      `/teaching/lessons/${encodeURIComponent(skill)}/${encodeURIComponent(lesson)}`, { token, timeoutMs: 3000 },
    );
    return rows.filter(row => [row.en, row.km].every(copy =>
      copy && guidanceFields.every(key => typeof copy[key] === "string") && copy.explanation.trim()));
  }),
  list: () => withFreshToken(token => request<LibraryEntry[]>("/teaching/library", { token })),
  save: ({ id, revision, strategy }: LibraryEntry, action: LibraryAction) =>
    withFreshToken(token => request<LibraryEntry>(`/teaching/library/${encodeURIComponent(id)}`, {
      token, method: "PUT", body: { revision, strategy, action },
    })),
};
