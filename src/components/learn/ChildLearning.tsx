import type { ReactNode } from "react";
import { formatNumber, useT } from "../../lib/i18n";
import { SUBJECT_TONES, type Subject, type SubjectCatalog } from "../../lib/subjects";
import { themeSystem, type SubjectTint } from "../../lib/themeSystem";
import { svgAssetIds, type SvgAssetId } from "../../assets/svg";
import { UIArtIcon } from "../ui";
import type { TalentRow } from "../../lib/learning/talent";
import { TalentInsights } from "./TalentInsights";
import { lessonFitsGrade, learningGradeForAge, suggestedLearningGrade, type LearningGrade } from "../../curriculum";
import { gradeName } from "../../lib/gradeName";
import { useLearningGrade } from "../../lib/learningGrade";
import { useSession } from "../../lib/sync/useSession";
import type { Lesson } from "../../skills/types";

/** The art a subject draws when its catalog entry names none, by the subject's own id. */
const DEFAULT_ART: Record<string, SvgAssetId> = {
  math: "subject-math",
  science: "subject-science",
  thinking: "subject-thinking",
  reading: "subject-reading",
  writing: "subject-writing",
  language: "subject-language",
};
const DEFAULT_TONE: Record<string, SubjectTint> = {
  math: "indigo",
  science: "emerald",
  thinking: "purple",
  reading: "cyan",
  writing: "pink",
  language: "purple",
};
const ROTATION: readonly SubjectTint[] = ["indigo", "emerald", "purple", "cyan", "pink"];

/** A subject's picture: the one the catalog names, else its own default, else a puzzle piece. */
export function subjectArt(subject: Pick<Subject, "id" | "icon">): SvgAssetId {
  const named = subject.icon as SvgAssetId | null | undefined;
  if (named && (svgAssetIds as readonly string[]).includes(named)) return named;
  return DEFAULT_ART[subject.id] ?? "subject-thinking";
}

/** A subject's colour: the one the catalog names, else its own default, else one by position. */
export function subjectTone(subject: Pick<Subject, "id" | "tone">, index = 0): SubjectTint {
  if (subject.tone && (SUBJECT_TONES as readonly string[]).includes(subject.tone)) return subject.tone as SubjectTint;
  return DEFAULT_TONE[subject.id] ?? ROTATION[index % ROTATION.length];
}

/**
 * Your strengths: the three subjects with the most finished lessons.
 *
 * Nothing until two subjects have one — a single subject is not a strength,
 * it is the only thing tried. Ties keep the catalog's order, so the list does
 * not shuffle between visits.
 */
export function childStrengths(done: readonly { skillId: string }[], catalog: SubjectCatalog): Subject[] {
  const counts = new Map<string, number>();
  for (const lesson of done) {
    const subjectId = catalog.assignments[lesson.skillId];
    if (subjectId) counts.set(subjectId, (counts.get(subjectId) ?? 0) + 1);
  }
  if (counts.size < 2) return [];
  return catalog.subjects
    .map((subject, order) => ({ subject, order, count: counts.get(subject.id) ?? 0 }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count || a.order - b.order)
    .slice(0, 3)
    .map((entry) => entry.subject);
}

/** Count the selected grade, or all teaching lessons before a grade is chosen. */
export function gradeLessons<T extends Pick<Lesson, "ageBand" | "curricula">>(
  lessons: readonly T[],
  age: number | null,
  preferredGrade: LearningGrade | null = null,
): { grade: LearningGrade | undefined; lessons: readonly T[] } {
  const grade = preferredGrade ?? (age === null ? undefined : learningGradeForAge(age));
  return { grade, lessons: grade === undefined ? lessons : lessons.filter((lesson) => lessonFitsGrade(lesson, grade)) };
}

export function useLearnerGrade(): LearningGrade | undefined {
  const session = useSession();
  const preferred = useLearningGrade(session?.learnerId);
  return preferred ?? suggestedLearningGrade(session?.learnerBirthYear) ?? undefined;
}

/** `inBar`: the title only repeats the page name, which the phone's top bar already shows — hidden there. */
export function ChildPageTitle({ children, inBar = false }: { children: ReactNode; inBar?: boolean }) {
  return <h1 className={`flex items-center gap-2 text-[1.75rem] font-bold leading-tight tracking-tight text-ink sm:text-4xl ${inBar ? "child-title-in-bar" : ""}`}>{children}</h1>;
}

export function ChildProgressCard({ completed, total, grade, strengths, onOpenSubject, talent, goal }: {
  completed: number;
  total: number;
  grade?: number;
  strengths: readonly Subject[];
  onOpenSubject?: (subjectId: string) => void;
  /** Talent & Insights; once it has rows it replaces the strengths tiles. */
  talent?: readonly TalentRow[];
  /** Today's goal, as one more line of the same card. */
  goal?: ReactNode;
}) {
  const { t } = useT();
  const percent = total > 0 ? Math.round(100 * completed / total) : 0;
  const label = t("home.yourProgress");
  const heading = grade == null ? t("home.lessonsMastered") : gradeName(t, grade);
  return (
    <section aria-label={label} className={themeSystem.card("default", "p-4 sm:p-5")}>
      <h2 className="text-lg font-bold leading-tight text-ink">{label}</h2>
      {completed === 0 ? (
        <div className="mt-3 flex items-center gap-3.5">
          <UIArtIcon id="kit-sparkle" className="size-14" />
          <div className="min-w-0">
            <p className="font-semibold text-ink">{heading}</p>
            <p className="text-sm text-muted">
              {grade !== undefined && total === 0
                ? t("catalog.empty.grade")
                : t("childLearning.progressWelcome", { total: formatNumber(total) })}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-4">
          <div
            role="progressbar"
            aria-label={label}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="grid size-[5.25rem] shrink-0 place-items-center rounded-full p-2"
            style={{ background: `conic-gradient(var(--color-violet-500) ${percent}%, var(--koda-line) 0)` }}
          >
            <span className="grid size-full place-items-center rounded-full bg-surface text-lg font-bold tabular-nums text-ink">
              {t("childLearning.percent", { percent: formatNumber(percent) })}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-lg font-semibold leading-tight text-ink">{heading}</p>
            <p className="mt-0.5 text-sm text-muted">{t("childLearning.lessons", { done: formatNumber(completed), total: formatNumber(total) })}</p>
          </div>
        </div>
      )}
      {goal && <div className="mt-4 border-t border-line pt-3">{goal}</div>}
      {talent && talent.length > 0 ? (
        <TalentInsights rows={talent} className="mt-4 border-t border-line pt-3" />
      ) : strengths.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <h3 className="text-sm font-bold text-ink">{t("childLearning.strengths")}</h3>
          <ul className="mt-2 grid grid-cols-3 gap-2">
            {strengths.map((subject, index) => (
              <li key={subject.id}>
                <button
                  type="button"
                  onClick={() => onOpenSubject?.(subject.id)}
                  className={`flex w-full flex-col items-center gap-1 rounded-xl border px-1 py-2 text-xs font-semibold transition hover:-translate-y-0.5 motion-reduce:transition-none ${themeSystem.subject.tile(subjectTone(subject, index))}`}
                >
                  <UIArtIcon id={subjectArt(subject)} className="size-8" />
                  <span className="max-w-full truncate">{subject.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
