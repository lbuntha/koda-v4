import type { ReactNode } from "react";
import { Play } from "lucide-react";
import type { LearningGrade } from "../../curriculum";
import { tally } from "../../lib/gradeCourse";
import { gradeName } from "../../lib/grades";
import { useT } from "../../lib/i18n";
import type { SkillCatalogEntry } from "../../lib/skillCatalog";
import { UISkillThumbnail } from "../ui/UISkillThumbnail";
import { Counts } from "./GradeDiscovery";

/**
 * Pieces shared by Discovery and Write and draw. `young` (up to Grade 2) means
 * bigger names and fewer things in a row.
 */

export const isYoung = (grade: LearningGrade | null | undefined): boolean => grade != null && grade <= 2;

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

/** Skills as pictures with a name and how much is inside. */
export function SkillPictures({ skills, young, completed, showGrade = false, onOpen }: { /** For a list that mixes grades. */ showGrade?: boolean; skills: readonly SkillCatalogEntry[]; young: boolean; completed: Record<number, number>; onOpen(skillId: string): void }) {
  const { t } = useT();
  return (
    <div className="@container">
      <ul className={`grid grid-cols-2 gap-3 @lg:grid-cols-3 @lg:gap-4 @3xl:grid-cols-4 ${young ? "" : "@5xl:grid-cols-5"}`}>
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
              <span className="px-1">
                <span className={`block font-bold leading-tight text-ink ${young ? "text-base sm:text-lg" : "text-sm sm:text-base"}`}>{skill.name}</span>
                {showGrade && skill.grade !== undefined && <span className="mt-0.5 block text-xs font-bold text-muted">{gradeName(t, skill.grade)}</span>}
                <Counts of={tally(skill.lessons, completed)} className="mt-0.5 !text-xs !font-medium text-muted" />
              </span>
              {skill.completedLessons > 0 && (
                <span className="mt-auto px-1">
                  <Progress percent={skill.progressPercent} />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
