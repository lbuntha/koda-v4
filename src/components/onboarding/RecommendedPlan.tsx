import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, Compass, Footprints, RefreshCw } from "lucide-react";
import type { LearningGrade } from "../../curriculum";
import { gradeName } from "../../lib/grades";
import { subjectOf } from "../../lib/gradeCourse";
import { useT } from "../../lib/i18n";
import { firstLesson, lessonsFor, mainSkills } from "../../lib/mainSkills";
import { useSkillCatalog } from "../../lib/useSkillCatalog";
import { knownSubjects, useSubjects } from "../../lib/subjects";
import { withoutPracticeLabel } from "../../skills/kit/practice";
import { useAudienceViewer } from "../../skills/viewer";
import { playSound } from "../../utils/audio";
import { UIButton, UISkillThumbnail } from "../ui";
import { SetupScreen } from "./SetupScreen";

const NOTHING_DONE: Record<number, number> = {};

/**
 * What a new child will learn, shown to the parent who just said their grade.
 * One subject may be put first; doing nothing leaves it to Koda. A grade with
 * nothing published yet is passed over.
 */
export function RecommendedPlan({ child, grade, onContinue }: {
  child: { name: string };
  grade: LearningGrade;
  /** The skill the parent put first, if any. */
  onContinue(first: string | null): void;
}) {
  const { t } = useT();
  const { region } = useAudienceViewer();
  const viewer = useMemo(() => ({ age: grade + 5, isDeveloper: false, showAllSkills: false, region }), [grade, region]);
  const { skills } = useSkillCatalog(NOTHING_DONE, viewer);
  const subjects = useSubjects();
  const mains = mainSkills(skills, grade, subjects);
  const [first, setFirst] = useState<string | null>(null);

  const nothing = mains.length === 0;
  useEffect(() => {
    if (nothing) onContinue(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when there is nothing to show
  }, [nothing]);
  if (nothing) return null;

  /* A course made for one grade is named by its subject: "Math", not "Kindergarten Math". */
  const nameOf = (skill: (typeof mains)[number]) =>
    (skill.grade === grade && knownSubjects(subjects).find((subject) => subject.id === subjectOf(skill.id, subjects))?.name) || skill.name;
  const reasons = [
    { id: "grade", Icon: BookOpenCheck },
    grade >= 2 ? { id: "level", Icon: Compass } : { id: "steps", Icon: Footprints },
    { id: "lasts", Icon: RefreshCw },
  ];

  return (
    <SetupScreen
      title={t("setup.plan.title", { name: child.name })}
      body={`${gradeName(t, grade)} · ${t("setup.plan.body")}`}
      action={
        <UIButton variant="primary" size="lg" className="w-full" onClick={() => onContinue(first)}>
          {t("setup.continue")}
        </UIButton>
      }
    >
      <div className="grid gap-3">
        {mains.map((skill) => {
          const chosen = first === skill.id;
          return (
            <button
              key={skill.id}
              type="button"
              aria-pressed={chosen}
              onClick={() => {
                setFirst(chosen ? null : skill.id);
                playSound("pop");
              }}
              className={`flex min-h-20 w-full cursor-pointer items-center gap-3 rounded-2xl border-2 p-2.5 text-left transition ${
                chosen ? "border-violet-600 bg-violet-50 dark:border-violet-400 dark:bg-violet-950" : "border-line bg-surface hover:border-violet-300"
              }`}
            >
              <span className="relative block aspect-video w-28 shrink-0 overflow-hidden rounded-xl">
                <UISkillThumbnail thumbnail={skill.thumbnail} fallbackIconName={skill.iconName} category={skill.category} size="sm" fill cover />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-extrabold leading-tight text-ink">{nameOf(skill)}</span>
                <span className="block text-sm font-semibold text-muted">{t("setup.plan.lessons", { count: lessonsFor(skill, grade).length })}</span>
                <span className="block text-sm text-muted">
                  {t("setup.plan.starts", { title: withoutPracticeLabel(firstLesson(skill, grade).title) })}
                </span>
              </span>
              {chosen && (
                <span className="shrink-0 rounded-full bg-violet-600 px-3 py-1 text-sm font-bold text-white">{t("setup.plan.first")}</span>
              )}
            </button>
          );
        })}
      </div>

      <ul className="mt-6 grid gap-3">
        {reasons.map(({ id, Icon }) => (
          <li key={id} className="flex items-center gap-3 font-bold text-ink">
            <Icon aria-hidden className="size-6 shrink-0 text-violet-700 dark:text-violet-300" />
            {t(`setup.plan.${id}`)}
          </li>
        ))}
      </ul>
    </SetupScreen>
  );
}
