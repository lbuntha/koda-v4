import { getSkill } from "../skills/registry";
import { withGrade } from "./grades";
import { SkillStoreAPI, skillTitle } from "./skillStore";

/** "English Builders · Grade 1": a course named where its grade is not already on screen. */
export function courseTitle(t: (key: string, vars?: Record<string, string | number>) => string, skillId: string): string {
  const manifest = getSkill(skillId)?.manifest;
  return manifest ? withGrade(t, skillTitle(manifest.name, SkillStoreAPI.getSkill(skillId)), manifest.grade) : "";
}
