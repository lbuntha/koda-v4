import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, RefreshCw, Search } from "lucide-react";
import { filterSkillCatalog, learnOrder } from "../lib/skillCatalog";
import { useSkillCatalog } from "../lib/useSkillCatalog";
import { refreshSkillRegistry } from "../lib/skillRegistryApi";
import { useSkillRegistrations } from "../lib/skillRegistrationApi";
import { playSound } from "../utils/audio";
import { themeSystem } from "../lib/themeSystem";
import { UIBadge, UIButton, UISearchInput } from "./ui";
import { UIGradeIcon } from "./ui/UIGradeIcon";
import { DEFAULT_SUBJECTS, useSubjects } from "../lib/subjects";
import { refreshSystem } from "../lib/sync/system";
import { useT } from "../lib/i18n";
import { Picture } from "../skills/kit/early/Picture";
import { isYoung, SkillPictures } from "./learn/DiscoveryParts";
import { DiscoveryBack } from "./learn/DiscoveryPlaceHeader";
import { CategoryCards, CategoryLessons, Counts, Doors, GradeChooser, PlaceTitle, SectionTitle, SubjectCards, type Door } from "./learn/GradeDiscovery";
import { LearnPickContext, learnTiles, tilePicture, useLearnTiles, type LearnTile } from "./learn/LearnTiles";
import { getCourseUnits, type LearningGrade, type ResolvedLesson } from "../curriculum";
import { courseCategories, GAMES, gameShelves, gradePlaces, lessonsOf, tally } from "../lib/gradeCourse";
import { gradeName } from "../lib/grades";

export interface SkillCatalogPageProps {
  completedLevels: Record<number, number>;
  onSelectSkill(skillId: string, grade: LearningGrade | null): void;
  onStartLesson(levelNumber: number): void;
  /** The grade being looked at; null is every grade. */
  grade?: LearningGrade | null;
  /** The grade the child's age suggests. */
  suggestedGrade?: LearningGrade | null;
  /** The grade this child saved as their own. */
  preferredGrade?: LearningGrade | null;
  onSaveGrade?(grade: LearningGrade): void;
  onGradeChange(grade: LearningGrade | null): void;
  /** One subject, `GAMES`, or null for Discovery itself. */
  subject: string | null;
  /** One category of that subject; kept by the app so a finished lesson comes back to it. */
  category: string | null;
  onCategory(id: string | null): void;
}

/** The two games that are places of their own, and playing with a friend. */
const GAME_PICTURE: Record<string, string> = { "game:word": "letter-small-w", "game:rebus": "key" };

/** A subject the owner's list does not have yet still has a name and a picture. */
const SHIPPED_TILES = learnTiles(DEFAULT_SUBJECTS.subjects, { reading: "", writing: "" });

/**
 * Discovery: a grade, its subjects, their categories, their lessons.
 *
 * Every page is one question with a few big answers. A skill made for the
 * grade (`grade` in its manifest) is the subject; skills that span grades sit
 * under it as more practice, and games are all behind one door.
 */
export const SkillCatalogPage: React.FC<SkillCatalogPageProps> = ({
  completedLevels,
  onSelectSkill,
  onStartLesson,
  grade = null,
  suggestedGrade = null,
  preferredGrade = null,
  onSaveGrade,
  onGradeChange,
  subject,
  category,
  onCategory,
}) => {
  const { skills, viewer } = useSkillCatalog(completedLevels);
  const { registeredIds, register } = useSkillRegistrations();
  const { t, language } = useT();
  const own = preferredGrade ?? suggestedGrade;
  const young = isYoung(grade ?? own);
  const subjects = useSubjects();
  const places = useMemo(() => gradePlaces(skills, subjects, grade, completedLevels), [skills, subjects, grade, completedLevels]);
  const pickPlace = useContext(LearnPickContext);
  const tiles = useLearnTiles();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  /* A new page starts at its top. */
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.scrollIntoView?.({ block: "start" });
  }, [subject, category, choosing, grade]);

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
  /** Playing a lesson of the grade's own course adds the course: there is nothing to ask a five-year-old. */
  const play = (lesson: ResolvedLesson) => {
    playSound("pop");
    if (!registeredIds.has(lesson.skillId)) void register(lesson.skillId).catch(() => undefined);
    onStartLesson(lesson.levelNumber);
  };
  const go = (next: () => void) => () => {
    playSound("pop");
    next();
  };

  const tileById = new Map(tiles.map((tile) => [tile.id, tile]));
  /** The owner's tile, else the shipped one, named in the language on screen unless the owner renamed it. */
  const tileOf = (id: string): LearnTile => {
    const shipped = SHIPPED_TILES.find((tile) => tile.id === `subject:${id}`);
    const tile = tileById.get(`subject:${id}`) ?? shipped ?? { id: `subject:${id}`, label: id, art: "discovery-thinking", tone: "indigo" };
    return shipped && tile.label === shipped.label && language !== "en" ? { ...tile, label: t(`learnHub.subject.${id}`) } : tile;
  };
  const order = tiles.map((tile) => tile.id as string);
  /** The owner's order, then subjects the owner's list does not have, as Koda ships them. */
  const place = (id: string) => {
    const at = order.indexOf(`subject:${id}`);
    return at >= 0 ? at : order.length + SHIPPED_TILES.findIndex((tile) => tile.id === `subject:${id}`);
  };
  /* A subject the owner hid has a name in the catalog and no tile. */
  const hidden = (id: string) => subjects.subjects.some((s) => s.id === id) && !tileById.has(`subject:${id}`) && skills.some((skill) => subjects.assignments[skill.id] === id);
  const shownSubjects = places.subjects.filter((s) => !hidden(s.id)).sort((a, b) => place(a.id) - place(b.id));

  const gradeTitle = grade === null ? t("catalog.allGrades") : gradeName(t, grade);
  const changeGrade = (
    <UIButton variant="secondary" className="!rounded-full" icon={<UIGradeIcon grade={grade} className="-my-2 -ml-1 !size-9" />} onClick={go(() => setChoosing(true))}>
      {t("learnHub.changeGrade")}
    </UIButton>
  );

  if (choosing) {
    return (
      <div ref={top} className="scroll-mt-28 space-y-5 pb-24">
        <DiscoveryBack onClick={go(() => setChoosing(false))} />
        <PlaceTitle title={t("learnHub.whichGrade")} />
        <GradeChooser value={grade} own={own} onChange={(next) => {
          playSound("pop");
          onGradeChange(next);
          setChoosing(false);
        }} />
      </div>
    );
  }

  if (!skills.length) {
    return (
      <div className="space-y-5">
        <PlaceTitle title={gradeTitle} actions={changeGrade} />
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

  /* One category: its lessons. */
  const here = subject === null ? undefined : shownSubjects.find((s) => s.id === subject);
  const categories = here ? here.course.flatMap((skill) => courseCategories(getCourseUnits(viewer), skill.id)) : [];
  const chosen = categories.find((c) => c.id === category);
  if (here && chosen) {
    return (
      <div ref={top} className="scroll-mt-28 space-y-4 pb-24">
        <DiscoveryBack label={tileOf(here.id).label} onClick={go(() => onCategory(null))} />
        <CategoryLessons category={chosen} subject={here.id} completed={completedLevels} viewer={viewer} onPlay={play} onExtras={() => open(chosen.skillId)} />
      </div>
    );
  }

  const back = pickPlace && <DiscoveryBack label={t("nav.game")} onClick={go(() => pickPlace("all"))} />;
  const pictures = (list: typeof skills) => <SkillPictures skills={learnOrder(list)} young={young} completed={completedLevels} showGrade={grade === null} onOpen={open} />;

  /* Every game, on its shelf. "Thinking" is a subject made of games: with no course of its own, it is this page. */
  const gameTiles = tiles.filter((tile) => tile.id.startsWith("game:"));
  if (subject === GAMES || (subject === "thinking" && !here)) {
    return (
      <div ref={top} className="scroll-mt-28 space-y-6 pb-24">
        {back}
        <PlaceTitle title={t("learnHub.games")}>
          <span className="block text-sm font-semibold text-muted">{gradeTitle} · {t("learnHub.gameCount", { count: gameTiles.length + places.games.length })}</span>
        </PlaceTitle>
        {gameShelves(places.games).map(({ kind, games }) => (
          <section key={kind} className="space-y-3">
            <SectionTitle>{t(`learnHub.gameKind.${kind}`)}</SectionTitle>
            {pictures(games)}
          </section>
        ))}
        {pickPlace && gameTiles.length > 0 && (
          <section className="space-y-3">
            <SectionTitle>{t("learnHub.gameKind.words")}</SectionTitle>
            <Doors doors={gameTiles.map((tile) => ({
              id: tile.id,
              label: tile.label,
              picture: !tile.customPicture && GAME_PICTURE[tile.id] ? <Picture name={GAME_PICTURE[tile.id]} className="size-14 object-contain" /> : tilePicture(tile, "size-14"),
              onOpen: go(() => pickPlace(tile.id)),
            }))} />
          </section>
        )}
      </div>
    );
  }

  /* One subject: the grade's own course, then more practice. */
  if (subject !== null) {
    const all = here ? tally(lessonsOf([...here.course, ...here.more]), completedLevels) : null;
    return (
      <div ref={top} className="scroll-mt-28 space-y-5 pb-24">
        {back}
        <PlaceTitle title={tileOf(subject).label}>
          <span className="block text-sm font-semibold text-muted">{gradeTitle}{categories.length > 0 && <> · {t("learnHub.categoryCount", { count: categories.length })}</>}</span>
          {all && <Counts of={all} className="text-muted" />}
        </PlaceTitle>
        {categories.length > 0 && <CategoryCards categories={categories} completed={completedLevels} onOpen={(id) => go(() => onCategory(id))()} />}
        {here && here.more.length > 0 && (
          <section className="space-y-3">
            {categories.length > 0 && <SectionTitle>{t("learnHub.morePractice")}</SectionTitle>}
            {pictures(here.more)}
          </section>
        )}
        {!here && (
          <div className="space-y-3 text-center">
            <p className="text-muted">{t("catalog.empty.grade")}</p>
            {changeGrade}
          </div>
        )}
      </div>
    );
  }

  /* The grade itself. A child who cannot spell yet has no use for a search box. */
  const mayShow = (id: string) => tileById.has(id as LearnTile["id"]);
  const visible = [...lessonsOf(shownSubjects.flatMap((s) => [...s.course, ...s.more])), ...lessonsOf(places.rest), ...lessonsOf(places.games)];
  const searching = searchOpen && !young && query.trim() !== "";
  const found = searching ? filterSkillCatalog([...places.subjects.flatMap((s) => [...s.course, ...s.more]), ...places.rest, ...places.games], query, "all") : [];
  const gameCount = gameTiles.length + places.games.length;
  const doors: Door[] = pickPlace ? [
    ...(mayShow("books") ? [{ id: "books", label: tileById.get("books")!.label, picture: <Picture name="book" className="size-14 object-contain" />, onOpen: go(() => pickPlace("books")) }] : []),
    ...(mayShow("trace") ? [{ id: "trace", label: tileById.get("trace")!.label, picture: <Picture name="flower-big" className="size-14 object-contain" />, onOpen: go(() => pickPlace("trace")) }] : []),
    ...(gameCount ? [{ id: GAMES, label: t("learnHub.games"), note: t("learnHub.gameCount", { count: gameCount }), picture: <Picture name="dice" className="size-14 object-contain" />, onOpen: go(() => pickPlace(`subject:${GAMES}`)) }] : []),
  ] : [];

  return (
    /* `pb-24`: the last row of cards scrolls clear of the floating Ask Koda button. */
    <div ref={top} className="scroll-mt-28 space-y-6 pb-24">
      <PlaceTitle title={gradeTitle} actions={<>
        {!young && (
          <UIButton variant="secondary" size="icon" aria-label={t("catalog.search")} title={t("catalog.search")} aria-expanded={searchOpen} className="!rounded-full"
            onClick={() => {
              setSearchOpen(!searchOpen);
              setQuery("");
            }}>
            <Search />
          </UIButton>
        )}
        {changeGrade}
      </>}>
        <Counts of={tally(visible, completedLevels)} className="text-muted" />
        {viewer.showAllSkills && <UIBadge variant="primary" className="mt-1">{t("catalog.adminBadge")}</UIBadge>}
      </PlaceTitle>
      {onSaveGrade && grade !== null && grade !== own && (
        <UIButton variant="secondary" size="sm" onClick={() => onSaveGrade(grade)}>{t("catalog.saveLearningGrade")}</UIButton>
      )}
      {searchOpen && !young && (
        <UISearchInput
          label={t("catalog.search")}
          placeholder={t("catalog.searchPlaceholder")}
          value={query}
          autoFocus
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      {searching ? (
        <section className="space-y-3">
          <SectionTitle>{t("catalog.searchResults")}</SectionTitle>
          {found.length ? pictures(found) : <p className="text-center text-muted">{t("catalog.noMatch")}</p>}
        </section>
      ) : (
        <>
          {shownSubjects.length > 0
            ? <SubjectCards subjects={shownSubjects} tileOf={tileOf} completed={completedLevels} onOpen={(id) => go(() => pickPlace?.(`subject:${id}`))()} />
            : <p className="text-center text-muted">{t("catalog.empty.grade")}</p>}
          {doors.length > 0 && (
            <section className="space-y-3">
              <SectionTitle>{t("learnHub.moreToDo")}</SectionTitle>
              <Doors doors={doors} />
            </section>
          )}
          {places.rest.length > 0 && (
            <section className="space-y-3">
              <SectionTitle>{t("learnHub.morePractice")}</SectionTitle>
              {pictures(places.rest)}
            </section>
          )}
        </>
      )}
    </div>
  );
};
