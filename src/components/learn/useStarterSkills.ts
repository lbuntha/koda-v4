import { isUnlocked } from "../../curriculum";
import { ChildSettingsAPI } from "../../lib/childSettings";
import { firstLesson, mainSkills, prioritySkills } from "../../lib/mainSkills";
import { isMainFor, type SkillCatalogEntry } from "../../lib/skillCatalog";
import { useSubjects } from "../../lib/subjects";
import { premiumLocked } from "../../lib/premiumLessons";
import { useSkillRegistrations } from "../../lib/skillRegistrationApi";
import { starterSkills } from "../../lib/starterSkills";
import type { Viewer } from "../../skills/viewer";
import { useLearnerGrade } from "./ChildLearning";

/**
 * Where a learner with nothing added yet begins: the skills that suit their
 * age, best first, and the one way to open one — add the skill (queued on the
 * device, so it works offline), then its first lesson.
 */
export function useStarterSkills({ skills, viewer, learnerAge, completedLevels, onStartLesson }: {
  skills: SkillCatalogEntry[];
  viewer: Viewer;
  learnerAge: number | null | undefined;
  completedLevels: Record<number, number>;
  onStartLesson(levelNumber: number): void;
}) {
  const { register } = useSkillRegistrations();
  const grade = useLearnerGrade();
  const subjects = useSubjects();
  const preferred = prioritySkills(ChildSettingsAPI.current().priorities, skills, subjects);
  const mains = mainSkills(skills, grade, subjects);
  const chosen = mains.find((skill) => preferred.has(skill.id))?.id;
  const order = [...mains].sort((a, b) => Number(preferred.has(b.id)) - Number(preferred.has(a.id))).map((skill) => skill.id);
  const started = skills.map((skill) => (isMainFor(skill, grade) && skill.completedLessons === 0 ? { ...skill, nextLesson: firstLesson(skill, grade!) } : skill));
  const picks = starterSkills(started, {
    grade,
    order,
    age: learnerAge,
    canStart: (skill) =>
      Boolean(skill.nextLesson) &&
      isUnlocked(skill.nextLesson, completedLevels, viewer) &&
      !premiumLocked({ skillId: skill.id, levelNumber: skill.nextLesson.levelNumber }),
  });
  const start = async (skill: SkillCatalogEntry) => {
    await register(skill.id);
    onStartLesson(skill.nextLesson.levelNumber);
  };
  return { picks, start, chosen };
}
