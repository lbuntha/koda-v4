import type { ReactNode } from "react";
import { Play } from "lucide-react";
import { LEARNING_GRADES, type LearningGrade } from "../../curriculum";
import { gradeName } from "../../lib/gradeName";
import { useT } from "../../lib/i18n";
import type { SkillCatalogEntry } from "../../lib/skillCatalog";
import { playSound } from "../../utils/audio";
import { UISkillThumbnail } from "../ui/UISkillThumbnail";

/**
 * The pieces of a child's Discovery: choose a grade, carry on, pick a picture.
 * A picture and a name each — no ages, counts or taglines to read past.
 * `young` (up to Grade 2) means bigger pictures and fewer of them.
 */

export const isYoung = (grade: LearningGrade | null | undefined): boolean => grade != null && grade <= 2;

/** The grades as one row of buttons; the child's own carries a dot. */
export function GradeRow({ value, own, onChange, children }: { value: LearningGrade | null; own: LearningGrade | null; onChange(grade: LearningGrade | null): void; children?: ReactNode }) {
  const { t } = useT();
  return (
    <div className="flex items-center gap-2">
      <div role="radiogroup" aria-label={t("learn.chooseGrade")} className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
        {[...LEARNING_GRADES, null].map((grade) => {
          const on = grade === value;
          return (
            <button
              key={grade ?? "all"}
              type="button"
              role="radio"
              aria-checked={on}
              ref={on ? (el) => el?.scrollIntoView?.({ block: "nearest", inline: "center" }) : undefined}
              onClick={() => {
                if (on) return;
                playSound("pop");
                onChange(grade);
              }}
              className={`relative min-h-11 shrink-0 rounded-full px-4 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                on ? "bg-violet-600 text-white dark:bg-violet-500" : "bg-surface text-body ring-1 ring-line hover:text-violet-700 dark:hover:text-violet-200"
              }`}
            >
              {grade === 0 && <img src="/skills/prek-math/pre-k.webp" alt="" width={36} height={36} className="-my-1 -ml-1.5 mr-1.5 inline-block size-9 object-contain" />}
              {grade === null ? t("catalog.allGrades") : gradeName(t, grade)}
              {grade !== null && grade === own && <span aria-hidden className="absolute right-1 top-1 size-2.5 rounded-full bg-emerald-500 ring-2 ring-surface" />}
            </button>
          );
        })}
      </div>
      {children}
    </div>
  );
}

export const SkillThumb = ({ skill }: { skill: SkillCatalogEntry }) => (
  <UISkillThumbnail thumbnail={skill.thumbnail} fallbackIconName={skill.iconName} category={skill.category} fill cover />
);

const Progress = ({ percent }: { percent: number }) => (
  <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-line">
    <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(6, percent)}%` }} />
  </span>
);

/** The one thing to press next: where the child left off, or the first thing for their grade. */
export function NextCard({ picture, title, label, onOpen }: { picture: ReactNode; title: string; label: string; onOpen(): void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full items-center gap-4 rounded-3xl bg-gradient-to-r from-violet-600 to-indigo-500 p-3 text-left text-white shadow-md transition hover:shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 sm:gap-6 sm:p-4"
    >
      <span className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-2xl bg-white/20 sm:w-52">
        {picture}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-white/85">{label}</span>
        <span className="line-clamp-2 text-xl font-bold leading-snug pb-1 sm:text-2xl">{title}</span>
      </span>
      <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-violet-700 transition group-hover:scale-105 motion-reduce:transition-none sm:mr-2 sm:size-16">
        <Play className="ml-0.5 size-7 fill-current" />
      </span>
    </button>
  );
}

/** Skills as pictures with a name. */
export function SkillPictures({ skills, young, onOpen }: { skills: readonly SkillCatalogEntry[]; young: boolean; onOpen(skillId: string): void }) {
  return (
    <ul className={`grid grid-cols-2 gap-3 sm:gap-4 ${young ? "sm:grid-cols-3 lg:grid-cols-4" : "sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5"}`}>
      {skills.map((skill) => (
        <li key={skill.id}>
          <button
            type="button"
            onClick={() => onOpen(skill.id)}
            className="flex h-full w-full flex-col gap-2 rounded-3xl bg-surface p-2 pb-3 text-left shadow-sm ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 motion-reduce:transition-none"
          >
            <span className="relative block aspect-video w-full overflow-hidden rounded-2xl bg-surface-muted">
              <SkillThumb skill={skill} />
            </span>
            <span className={`px-1 font-bold leading-tight text-ink ${young ? "text-base sm:text-lg" : "text-sm sm:text-base"}`}>{skill.name}</span>
            {skill.completedLessons > 0 && (
              <span className="mt-auto px-1">
                <Progress percent={skill.progressPercent} />
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
