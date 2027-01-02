import { accessToken, request } from "./sync";
import { cacheSystemSetting } from "./sync/system";
import { filedSubjects, parseSubjects, SUBJECT_SETTING } from "./subjects";
import { translate } from "./i18n";

/** Files skills under subjects ("" for none), starting from the latest saved list so other changes are kept. */
export async function assignSubjects(changes: Record<string, string>): Promise<void> {
  const token = await accessToken();
  const settings = await request<Record<string, unknown>>("/system", { token });
  const latest = filedSubjects(parseSubjects(settings[SUBJECT_SETTING]));
  const assignments = { ...latest.assignments };
  for (const [skillId, subjectId] of Object.entries(changes)) {
    if (subjectId && !latest.subjects.some((subject) => subject.id === subjectId)) throw new Error(translate("admin.skillSubjectEditor.thatSubjectWasRemovedReopenThe"));
    if (subjectId) assignments[skillId] = subjectId; else delete assignments[skillId];
  }
  const saved = await request<{ value: string }>("/system/subjects", {
    method: "PATCH", token, body: { value: JSON.stringify({ ...latest, assignments }) },
  });
  cacheSystemSetting(SUBJECT_SETTING, saved.value);
}
