import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, Calculator, CheckCircle2, FlaskConical, LayoutGrid, Play, RefreshCw, Search } from "lucide-react";
import { buildSkillCatalog, filterSkillCatalog, learnOrder } from "../lib/skillCatalog";
import { useSkillCatalog } from "../lib/useSkillCatalog";
import { useSkillRegistrations } from "../lib/skillRegistrationApi";
import { refreshSkillRegistry } from "../lib/skillRegistryApi";
import { playSound } from "../utils/audio";
import { offlineMessage, useOfflineDownload } from "../lib/offlineSkill";
import { themeSystem } from "../lib/themeSystem";
import { useIsCompact } from "../lib/useBreakpoint";
import { UIBadge, UIButton, UINavTile, UIPageHeader, UISelect, UISkillCard, UISearchInput } from "./ui";
import { subjectForSkill, useSubjects } from "../lib/subjects";
import { refreshSystem } from "../lib/sync/system";
import { formatNumber, useT } from "../lib/i18n";
import { UISkillThumbnail } from "./ui/UISkillThumbnail";
import { RebusEntry } from "../rebus/ui/RebusEntry";
import { WordGuessEntry } from "../puzzles/ui/WordGuessEntry";
import { UNFILED } from "./learn/LearnTiles";
import { KhmerPathEntry } from "../khmerPath/KhmerPathEntry";
import { useSession } from "../lib/sync/useSession";
import { useSystem } from "../lib/sync/useSystem";
import { StarterPicks } from "./learn/StarterPicks";

import { browsingLessonGrade, isLearningGrade, LEARNING_GRADES, type LearningGrade } from "../curriculum";

export interface SkillCatalogPageProps {
  activeLevelNumber: number;
  completedLevels: Record<number, number>;
  onSelectSkill(skillId: string, grade: LearningGrade | null): void;
  grade?: LearningGrade | null;
  suggestedGrade?: LearningGrade | null;
  preferredGrade?: LearningGrade | null;
  onSaveGrade?(grade: LearningGrade): void;
  onGradeChange?(grade: LearningGrade | null): void;
  /** Starts a lesson directly — what a first-day "Start" pick does. */
  onStartLesson?(levelNumber: number): void;
  /** Opens Rebus Rush, the picture-puzzle game that sits on this shelf. */
  onOpenRebus?(): void;
  /** Opens Word Guess, the daily word puzzle beside it. */
  onOpenWordGuess?(): void;
  /** Open the Khmer Path (letters in the school book's order). */
  /** Open a language course's path (Khmer unless another is chosen). */
  onOpenKhmerPath?(course: string): void;
  /** Shown inside Learn, which carries the page's title: keep only the admin badge. */
  embedded?: boolean;
  childLayout?: boolean;
  /**
   * The subject chosen outside the page — a learner's Learn tiles. Given (even
   * as null, meaning all), it drives the filter and the page draws no chips of
   * its own, so a learner never sees two rows of the same choice.
   */
  subject?: string | null;
}

const PAGE_SIZE = 12;
/** A learner's "More skills" grows six at a time: two rows on a laptop, a short scroll on a phone. */
const LEARNER_PAGE = 6;

/**
 * One shape for both shelves, so a card is the same size wherever it appears.
 *
 * Wider columns than a square-ish card would need: the artwork is 16:9, and at
 * five columns a landscape picture is too small to read the title inside it.
 */
/* Three across up to a wide monitor: at four, a laptop showed the pictures and
   the titles but cut every card's button off below the fold. */
const CARD_GRID = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4";
/**
 * Below this many skills the search box stays an icon.
 *
 * A full-width box above seven cards costs a row of the first screen and
 * finds nothing a glance would not — and a six-year-old does not type. It
 * opens on a tap, and it is always open on a library big enough to need it.
 */
const SEARCH_FROM = 12;
/** A phone gets rows; a poster grid needs width to be a grid at all. */
const ROW_LIST = "space-y-2.5";

export const SkillCatalogPage: React.FC<SkillCatalogPageProps> = ({
  activeLevelNumber,
  completedLevels,
  onSelectSkill,
  grade = null,
  suggestedGrade = null,
  preferredGrade = null,
  onSaveGrade,
  onGradeChange,
  onStartLesson,
  onOpenRebus,
  onOpenWordGuess,
  onOpenKhmerPath,
  embedded = false,
  childLayout = false,
  subject,
}) => {
  const { skills, viewer } = useSkillCatalog(completedLevels);
  const session = useSession();
  const { t } = useT();
  const gradeSkills = useMemo(
    () => grade === null ? skills : buildSkillCatalog(skills.map((skill) => ({
      ...skill,
      lessons: skill.lessons.filter((lesson) => browsingLessonGrade(lesson) === grade),
    })), completedLevels),
    [completedLevels, grade, skills],
  );
  const system = useSystem();
  const subjects = useSubjects();
  const { registeredIds, register } = useSkillRegistrations();
  const [query, setQuery] = useState("");
  const [ownCategory, setCategory] = useState("all");
  const outside = subject !== undefined;
  const category = outside ? subject ?? "all" : ownCategory;
  const [searchOpen, setSearchOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [moreShown, setMoreShown] = useState(LEARNER_PAGE);
  const [registeringId, setRegisteringId] = useState<string | null>(null);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const { progress: offline, prepare } = useOfflineDownload();
  const [offlineSkillId, setOfflineSkillId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const categories = useMemo(
    () => subjects.subjects.filter((subject) => viewer.showAllSkills || skills.some((skill) => skill.subjectId === subject.id)),
    [subjects, skills, viewer.showAllSkills],
  );
  useEffect(() => {
    if (category !== "all" && category !== UNFILED && !categories.some((subject) => subject.id === category)) {
      setCategory("all");
      setVisibleLimit(PAGE_SIZE);
    }
  }, [categories, category]);
  const visible = useMemo(
    () =>
      filterSkillCatalog(gradeSkills, query, "all").filter((skill) =>
        category === "all"
          ? true
          : category === UNFILED
            ? !subjectForSkill(subjects, skill.id)
            : subjectForSkill(subjects, skill.id)?.id === category,
      ),
    [category, gradeSkills, query, subjects],
  );
  const resume =
    gradeSkills.find(
      (skill) =>
        skill.completedLessons > 0 &&
        skill.progressPercent < 100 &&
        skill.lessons.some((lesson) => lesson.levelNumber === activeLevelNumber),
    ) ?? gradeSkills.find((skill) => skill.completedLessons > 0 && skill.progressPercent < 100);
  const compact = useIsCompact();
  /* Skills with no subject still need a chip, or the chips' counts stop
     adding up to "For you" and those skills can only be found unfiltered. */
  const unfiledCount = skills.filter((skill) => !subjectForSkill(subjects, skill.id)).length;
  const showSearch = searchOpen || Boolean(query) || skills.length > SEARCH_FROM;
  const unfiltered = !query && category === "all";
  const firstDay = unfiltered && !viewer.showAllSkills && registeredIds.size === 0;
  const showResume = unfiltered && Boolean(resume);

  /*
   * One shelf, in the order a learner would put it in themselves.
   *
   * There used to be a "Recommended for you" section above this one. It is
   * gone: the app never fed it the server signals it sorted on, so it was
   * ranking by raw progress under a heading that claimed to know better, and
   * the same cards then appeared again a scroll further down. What is left is
   * an order rather than a claim — what is on the go first, then whatever
   * changed most recently, with finished skills last. See `learnOrder`.
   *
   * Only the resume card is held back, because it is already on screen above.
   * A filtered view is a different question ("show me everything matching"), so
   * it lists everything.
   */
  const browse = learnOrder(unfiltered ? visible.filter((skill) => skill.id !== resume?.id) : visible);
  const shownAbove = new Set(showResume && resume ? [resume.id] : []);
  /*
   * The learner's own skills, as their own group.
   *
   * Added and not-added skills used to share one shelf, so "how am I doing in
   * the skills I chose?" meant hunting for the cards without an Add button.
   * Each of these carries its progress from 0. Only unfiltered and not for an
   * admin, who has every skill and nothing to separate.
   */
  const mine = unfiltered && !viewer.showAllSkills ? browse.filter((skill) => registeredIds.has(skill.id)) : [];
  const rest = mine.length ? browse.filter((skill) => !registeredIds.has(skill.id)) : browse;
  const visiblePage = rest.slice(0, visibleLimit);
  const card = (skill: (typeof skills)[number]) => (
    <UISkillCard
      key={skill.id}
      size={compact ? "sm" : "md"}
      title={skill.name}
      tagline={skill.tagline}
      thumbnail={skill.thumbnail}
      fallbackIconName={skill.iconName}
      category={skill.category}
      subjectName={skill.subjectName}
      ages={skill.ages}
      lessonCount={skill.lessonCount}
      completedLessons={skill.completedLessons}
      progressPercent={skill.progressPercent}
      status={skill.status}
      registered={viewer.showAllSkills || registeredIds.has(skill.id)}
      registering={registeringId === skill.id}
      onOpen={() => open(skill.id)}
      onRegister={() => void add(skill.id)}
    />
  );

  const open = (skillId: string) => {
    playSound("pop");
    onSelectSkill(skillId, grade);
  };

  /*
   * Adding a skill, then making it work on a train.
   *
   * Two steps rather than one, and the second is the one that used to be
   * invisible: enrolling is a row on the server, and it downloads nothing,
   * because a skill's lessons and artwork are already in the app bundle. Its
   * recorded voice is not — that caches as a child plays — so a skill added at
   * home and opened in the car spoke in the browser's voice with nothing having
   * warned anybody. Now it is a step with a count and an end.
   *
   * The download is not allowed to fail the add. A child is enrolled either
   * way; what a dropped connection costs is Koda's voice, and offering the
   * download again next time is a better answer than refusing the skill.
   */
  const add = async (skillId: string) => {
    setRegistrationError(null);
    setRegisteringId(skillId);
    try {
      await register(skillId);
    } catch (error) {
      setRegistrationError(error instanceof Error ? error.message : t("catalog.error.add"));
      return;
    } finally {
      setRegisteringId(null);
    }
    setOfflineSkillId(skillId);
    await prepare(skillId);
  };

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

  const gradePicker = onGradeChange && (
    <div className="flex flex-wrap items-end gap-2">
      <label className="block w-full max-w-xs space-y-1.5">
        <span className="text-sm font-semibold text-ink">{t("learn.chooseGrade")}</span>
        <UISelect
          value={grade ?? ""}
          onChange={(event) => {
            const next = Number(event.target.value);
            onGradeChange(isLearningGrade(next) ? next : null);
            setVisibleLimit(PAGE_SIZE);
            setMoreShown(LEARNER_PAGE);
          }}
        >
          <option value="">{t("catalog.allGrades")}</option>
          {LEARNING_GRADES.map((value) => (
            <option key={value} value={value}>
              {t(value === suggestedGrade ? "catalog.suggestedGrade" : "ages.grade", { grade: value })}
            </option>
          ))}
        </UISelect>
      </label>
      {onSaveGrade && grade !== null && grade !== preferredGrade && (
        <UIButton variant="secondary" onClick={() => onSaveGrade(grade)}>{t("catalog.saveLearningGrade")}</UIButton>
      )}
    </div>
  );

  if (!skills.length) {
    return (
      <div className="space-y-5">
        {gradePicker}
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

  /*
   * A learner's Discovery on "All", as the owner's mockup lays it out: the
   * place tiles above (the menu, games included), then where they left off,
   * three skills picked for them, and the rest as "More skills", six at a
   * time — the same skill card the rest of the app uses.
   */
  if (outside && subject === null) {
    const continuing = query ? undefined : resume;
    const others = browse.filter((skill) => skill.id !== continuing?.id);
    const picks = grade === null && !query ? others.slice(0, 3) : [];
    // Everything else, a few at a time: pictures load as they are asked for, not all at once.
    const more = others.slice(picks.length);
    return (
      <div className="space-y-6 pb-24">
        {gradePicker}
        {!query && grade !== null && visible.length === 0 && <p className="text-sm text-muted">{t("catalog.empty.grade")}</p>}
        <UISearchInput
          label={t("catalog.search")}
          placeholder={t("catalog.searchPlaceholder")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setMoreShown(LEARNER_PAGE);
          }}
        />
        {query && !visible.length && <p className="text-sm text-muted">{t("catalog.noMatch")}</p>}
        {continuing && (
          <section className="space-y-2.5">
            <h2 className="text-lg font-bold leading-tight text-ink">{t("catalog.continueLearning")}</h2>
            <button
              type="button"
              onClick={() => open(continuing.id)}
              className={themeSystem.card("interactive", "flex w-full items-center gap-3 p-3 text-left")}
            >
              <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-surface-muted">
                <UISkillThumbnail thumbnail={continuing.thumbnail} fallbackIconName={continuing.iconName} category={continuing.category} fill cover />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{continuing.name}</span>
                <span className="block truncate text-sm text-muted">
                  {[continuing.subjectName, `${formatNumber(continuing.completedLessons)}/${formatNumber(continuing.lessonCount)}`].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-violet-600 text-white dark:bg-violet-500">
                <Play className="size-4 fill-current" />
              </span>
            </button>
          </section>
        )}
        {picks.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-lg font-bold leading-tight text-ink">{t("learnHub.recommended")}</h2>
            <div className={CARD_GRID}>{picks.map(card)}</div>
          </section>
        )}
        {more.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-lg font-bold leading-tight text-ink">{t("catalog.moreSkills")}</h2>
            <div className={CARD_GRID}>{more.slice(0, moreShown).map(card)}</div>
            {more.length > moreShown && (
              <div className="flex justify-center pt-1">
                <UIButton type="button" variant="secondary" onClick={() => setMoreShown((n) => n + LEARNER_PAGE)}>
                  {t("catalog.showMore")}
                </UIButton>
              </div>
            )}
          </section>
        )}
      </div>
    );
  }

  const featured = (
    <>
      {firstDay && onStartLesson && (
        <StarterPicks skills={skills} viewer={viewer} learnerAge={session?.learnerBirthYear == null ? null : viewer.age} completedLevels={completedLevels} onStartLesson={onStartLesson} />
      )}
      {/* Language courses are tiles of their own on a learner's Learn. */}
      {onOpenKhmerPath && !outside && <KhmerPathEntry onOpen={onOpenKhmerPath} />}
      {onOpenWordGuess && <WordGuessEntry onOpen={onOpenWordGuess} />}
      {onOpenRebus && system.allows("rebus.enabled") && <RebusEntry onOpen={onOpenRebus} />}
    </>
  );

  return (
    /* `pb-24`: the last row of cards scrolls clear of the floating Ask Koda button. */
    <div className={`${themeSystem.spacing.section} pb-24`}>
      {/* The title goes on a phone — the toolbar says "Learn" already. The badge
          stays: it is the only thing here explaining why unreleased skills are
          on screen. */}
      {embedded ? (
        viewer.showAllSkills && (
          <div className="flex justify-end">
            <UIBadge variant="primary">{t("catalog.adminBadge")}</UIBadge>
          </div>
        )
      ) : (
      <UIPageHeader
        eyebrow={t("catalog.eyebrow")}
        title={t("nav.game")}
        subtitle={
          viewer.showAllSkills
            ? t("catalog.subtitleAdmin", { count: skills.length })
            : t("catalog.subtitle")
        }
        action={viewer.showAllSkills ? <UIBadge variant="primary">{t("catalog.adminBadge")}</UIBadge> : undefined}
      />
      )}

      {gradePicker}
      {!childLayout && !outside && featured}

      {showSearch && (
        <UISearchInput
          label={t("catalog.search")}
          placeholder={t("catalog.searchPlaceholder")}
          value={query}
          autoFocus={searchOpen && !query}
          onChange={(event) => {
            setQuery(event.target.value);
            setVisibleLimit(PAGE_SIZE);
          }}
        />
      )}

      {!outside && <div role="group" className={childLayout ? "grid grid-cols-2 gap-2.5 p-0.5 sm:grid-cols-3 sm:gap-4" : "flex items-center gap-2 overflow-x-auto pb-1"} aria-label={t("catalog.subjects")}>
        {[
          { id: "all", name: t("catalog.forYou") },
          ...categories,
          ...(unfiledCount ? [{ id: UNFILED, name: t("catalog.unfiled") }] : []),
        ].map(({ id: value, name }) => {
          const selectSubject = () => {
            setCategory(value);
            setVisibleLimit(PAGE_SIZE);
          };
          if (childLayout) {
            const Icon = value === "math" ? Calculator : value === "science" ? FlaskConical : value === "all" ? LayoutGrid : BookOpen;
            return (
              <UINavTile key={value} large icon={<Icon />} label={name} isActive={category === value} aria-pressed={category === value} onClick={selectSubject} />
            );
          }
          return (
          <button
            key={value}
            type="button"
            onClick={selectSubject}
            aria-pressed={category === value}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold border-2 transition ${
              category === value
                ? "bg-indigo-600 border-indigo-700 text-white"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-muted hover:border-indigo-300"
            }`}
          >
            {name}{" "}
            <span className="ml-1 opacity-70">
              {value === "all"
                ? skills.length
                : value === UNFILED
                  ? unfiledCount
                  : skills.filter((skill) => skill.subjectId === value).length}
            </span>
          </button>
          );
        })}
        {!showSearch && (childLayout ? (
          <UINavTile
            large
            icon={<Search />}
            label={t("catalog.search")}
            onClick={() => setSearchOpen(true)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={t("catalog.search")}
            title={t("catalog.search")}
            className="ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-slate-200 bg-white text-muted transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-800 dark:bg-slate-900"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
        ))}
      </div>}

      {/* On a learner's tiles the games stay on "All", under the tiles; a subject shows its skills only. */}
      {childLayout && (!outside || subject === null) && featured}

      {registrationError && <p className={themeSystem.flash("error")}>{registrationError}</p>}

      {/* Said where the skill was added from, so the step belongs to the thing
          the child just tapped rather than appearing as a system message. */}
      {offlineSkillId && offlineMessage(offline) && (
        <p
          aria-live="polite"
          className={themeSystem.flash(offline.state === "incomplete" ? "warning" : "info")}
        >
          {skills.find((skill) => skill.id === offlineSkillId)?.name ?? t("catalog.thisSkill")} —{" "}
          {offlineMessage(offline)}
        </p>
      )}

      {/* The same card the grid below uses, one size up — this was thirty-five
          lines of hand-built banner with its own progress bar, which is exactly
          the duplication the size scale exists to remove. */}
      {showResume && resume && (
        <UISkillCard
          size="lg"
          eyebrow={t("catalog.continueLearning")}
          title={resume.name}
          tagline={resume.tagline}
          thumbnail={resume.thumbnail}
          fallbackIconName={resume.iconName}
          category={resume.category}
          subjectName={resume.subjectName}
          lessonCount={resume.lessonCount}
          completedLessons={resume.completedLessons}
          progressPercent={resume.progressPercent}
          actionLabel={t("catalog.openSkill")}
          onOpen={() => open(resume.id)}
        />
      )}

      {mine.length > 0 && (
        <section>
          <h2 className="mb-3 font-black text-lg text-ink">{t("catalog.yourSkills")}</h2>
          <div className={compact ? ROW_LIST : CARD_GRID}>{mine.map(card)}</div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold leading-tight text-ink">
              {query
                ? t("catalog.searchResults")
                : category !== "all"
                  ? [...categories, { id: UNFILED, name: t("catalog.unfiled") }].find((c) => c.id === category)?.name
                  : shownAbove.size || firstDay || mine.length
                    ? t("catalog.moreSkills")
                    : t("catalog.forYou")}
            </h2>
            {/* The count only where no chip already says it: a search. */}
            {query && <p className="text-xs text-muted">{t("catalog.skills", { count: browse.length })}</p>}
          </div>
          {skills.every((skill) => skill.progressPercent === 100) && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
              <CheckCircle2 className="w-4 h-4" /> {t("catalog.allComplete")}
            </span>
          )}
        </div>
        {rest.length ? (
          <div className={compact ? ROW_LIST : CARD_GRID}>
            {visiblePage.map(card)}
          </div>
        ) : unfiltered ? (
          /* Everything this learner has is already on screen above. Saying "no
             matching skills" under it would read as the library being empty. */
          <p className="text-sm text-muted">
            {grade !== null && visible.length === 0 ? t("catalog.empty.grade") : t("catalog.everySkill")}
          </p>
        ) : (
          <div className={`${themeSystem.card("default")} p-8 text-center`}>
            <p className="font-mono font-black text-ink">{t("catalog.noMatch")}</p>
            <p className="mt-1 text-sm text-muted">{t("catalog.noMatchHint")}</p>
            <UIButton
              className="mt-3"
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery("");
                setCategory("all");
                setVisibleLimit(PAGE_SIZE);
              }}
            >
              {t("studio.clearFilters")}
            </UIButton>
          </div>
        )}
        {rest.length > visiblePage.length && (
          <div className="mt-4 flex justify-center">
            <UIButton
              type="button"
              variant="secondary"
              onClick={() => setVisibleLimit((current) => current + PAGE_SIZE)}
            >
              {t("catalog.showMore")}
            </UIButton>
          </div>
        )}
      </section>
    </div>
  );
};
