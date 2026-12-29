import { isUnlocked } from "../../curriculum";
import type { SkillCatalogEntry } from "../../lib/skillCatalog";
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
  const picks = starterSkills(skills, {
    grade,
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
  return { picks, start };
}
