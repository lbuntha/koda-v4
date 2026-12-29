import React, { useContext, useMemo, useState } from "react";
import { BookOpen, RefreshCw, Search } from "lucide-react";
import { buildSkillCatalog, filterSkillCatalog, learnOrder } from "../lib/skillCatalog";
import { useSkillCatalog } from "../lib/useSkillCatalog";
import { refreshSkillRegistry } from "../lib/skillRegistryApi";
import { playSound } from "../utils/audio";
import { themeSystem } from "../lib/themeSystem";
import { UIBadge, UIButton, UISearchInput } from "./ui";
import { useSubjects } from "../lib/subjects";
import { refreshSystem } from "../lib/sync/system";
import { useT } from "../lib/i18n";
import { GradeRow, isYoung, NextCard, SkillPictures, SkillThumb } from "./learn/DiscoveryParts";
import { LearnPickContext, LearnTileGrid, useLearnTiles, type LearnPick } from "./learn/LearnTiles";
import { browsingLessonGrade, lessonFitsGrade, type LearningGrade } from "../curriculum";
import { gradeName } from "../lib/grades";

export interface SkillCatalogPageProps {
  activeLevelNumber: number;
  completedLevels: Record<number, number>;
  onSelectSkill(skillId: string, grade: LearningGrade | null): void;
  /** The grade being looked at; null is every grade. */
  grade?: LearningGrade | null;
  /** The grade the child's age suggests. */
  suggestedGrade?: LearningGrade | null;
  /** The grade this child saved as their own. */
  preferredGrade?: LearningGrade | null;
  onSaveGrade?(grade: LearningGrade): void;
  onGradeChange(grade: LearningGrade | null): void;
  /** One subject's skills, or null for Discovery itself. */
  subject: string | null;
}

/**
 * Discovery: choose a grade, carry on where you left off, or pick a picture.
 *
 * Everything on the page belongs to the chosen grade, which starts as the
 * child's own. Up to Grade 2 the pictures are bigger and there are fewer of
 * them. A skill's ages, lesson count and "Add" are on its own page, one tap in.
 */
export const SkillCatalogPage: React.FC<SkillCatalogPageProps> = ({
  activeLevelNumber,
  completedLevels,
  onSelectSkill,
  grade = null,
  suggestedGrade = null,
  preferredGrade = null,
  onSaveGrade,
  onGradeChange,
  subject,
}) => {
  const { skills, viewer } = useSkillCatalog(completedLevels);
  const { t } = useT();
  const own = preferredGrade ?? suggestedGrade;
  const young = isYoung(grade ?? own);
  const page = young ? 4 : 10;
  const gradeSkills = useMemo(
    () => grade === null ? skills : buildSkillCatalog(skills.map((skill) => ({
      ...skill,
      lessons: skill.lessons.filter((lesson) => lessonFitsGrade(lesson, grade)),
    })), completedLevels),
    [completedLevels, grade, skills],
  );
  const subjects = useSubjects();
  const pickPlace = useContext(LearnPickContext);
  const tiles = useLearnTiles();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [shown, setShown] = useState(page);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const refresh = async () => {
    setRefreshing(true);
    setRefreshError(null);
    try {
      await refreshSkillRegistry();
      await refreshSystem();
    } catch (error) {
      setRefreshError(error instanceof Error ? error.message : t("catalog.error.refresh"));
    } finally {
      setRefreshing(false);
    }
  };

  const open = (skillId: string) => {
    playSound("pop");
    onSelectSkill(skillId, grade);
  };

  const grades = (
    <div className="space-y-2">
      {viewer.showAllSkills && <UIBadge variant="primary">{t("catalog.adminBadge")}</UIBadge>}
      <GradeRow
        value={grade}
        own={own}
        onChange={(next) => {
          onGradeChange(next);
          setShown(isYoung(next ?? own) ? 4 : 10);
        }}
      >
        {/* A child who cannot spell yet has no use for a search box. */}
        {!young && subject === null && (
          <UIButton variant="secondary" size="icon" aria-label={t("catalog.search")} title={t("catalog.search")} aria-expanded={searchOpen} className="!rounded-full"
            onClick={() => {
              setSearchOpen(!searchOpen);
              setQuery("");
            }}>
            <Search />
          </UIButton>
        )}
      </GradeRow>
      {onSaveGrade && grade !== null && grade !== own && (
        <UIButton variant="ghost" size="sm" onClick={() => onSaveGrade(grade)}>{t("catalog.saveLearningGrade")}</UIButton>
      )}
    </div>
  );

  if (!skills.length) {
    return (
      <div className="space-y-5">
        {grades}
        <div className="min-h-[55vh] flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-lg text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <BookOpen className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-xl sm:text-2xl font-black tracking-tight text-ink">
              {t("catalog.empty.title")}
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
              {viewer.showAllSkills
                ? t("catalog.empty.admin")
                : t("catalog.empty.available")}
            </p>

            <div className="mt-5 flex flex-col items-center gap-2">
              <UIButton
                variant="secondary"
                icon={<RefreshCw />}
                isLoading={refreshing}
                onClick={() => void refresh()}
              >
                {t("catalog.refresh")}
              </UIButton>
              {refreshError && <p className={themeSystem.flash("error")}>{refreshError}</p>}
              {!viewer.showAllSkills && <p className="text-xs text-muted">{t("catalog.empty.askAdult")}</p>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const searching = searchOpen && !young && subject === null;
  const ordered = learnOrder(
    filterSkillCatalog(gradeSkills, searching ? query : "", "all").filter((skill) => subject === null || subjects.assignments[skill.id] === subject),
  );
  // Before Grade 1: what was made for that year comes before the first steps of a school skill.
  const madeFor = (skill: (typeof ordered)[number]) => skill.lessons.every((lesson) => browsingLessonGrade(lesson) === grade);
  const found = grade !== null && grade < 1 ? [...ordered.filter(madeFor), ...ordered.filter((skill) => !madeFor(skill))] : ordered;
  const started = found.filter((skill) => skill.completedLessons > 0 && skill.progressPercent < 100);
  const resume = started.find((skill) => skill.lessons.some((lesson) => lesson.levelNumber === activeLevelNumber)) ?? started[0];
  const next = query ? undefined : resume ?? found.find((skill) => skill.completedLessons === 0);
  const others = found.filter((skill) => skill.id !== next?.id);
  const places = subject !== null || query || !pickPlace
    ? []
    : tiles.filter((tile) => !tile.id.startsWith("subject:") || gradeSkills.some((skill) => tile.id === `subject:${subjects.assignments[skill.id]}`));

  return (
    /* `pb-24`: the last row of cards scrolls clear of the floating Ask Koda button. */
    <div className="space-y-6 pb-24">
      {grades}
      {searching && (
        <UISearchInput
          label={t("catalog.search")}
          placeholder={t("catalog.searchPlaceholder")}
          value={query}
          autoFocus
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      {next && <NextCard picture={<SkillThumb skill={next} />} title={next.name} label={t(resume ? "learnHub.keepGoing" : "learnHub.startHere")} onOpen={() => open(next.id)} />}
      {pickPlace && places.length > 0 && <LearnTileGrid tiles={places} young={young} onPick={(id: LearnPick) => pickPlace(id)} />}
      {!found.length && <p className="text-center text-muted">{t(query ? "catalog.noMatch" : "catalog.empty.grade")}</p>}
      {others.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold leading-tight text-ink">
            {query ? t("catalog.searchResults") : grade === null ? t("catalog.forYou") : t("learnHub.forGrade", { grade: gradeName(t, grade) })}
          </h2>
          <SkillPictures skills={others.slice(0, shown)} young={young} onOpen={open} />
          {others.length > shown && (
            <div className="flex justify-center pt-1">
              <UIButton variant="secondary" onClick={() => setShown(shown + page)}>{t("catalog.showMore")}</UIButton>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
