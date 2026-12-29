import { createContext } from "react";
import { getCourseLessons } from "../../curriculum";
import { useT } from "../../lib/i18n";
import { useSubjects } from "../../lib/subjects";
import { useAudienceViewer } from "../../skills/viewer";
import type { SvgAssetId } from "../../assets/svg";
import type { Subject } from "../../lib/subjects";
import type { SubjectTint } from "../../lib/themeSystem";
import { UIArtIcon } from "../ui";
import { useSystem } from "../../lib/sync/useSystem";
import { arrangeTiles, useDiscovery } from "../../lib/discovery";
import { isPhoto } from "../../library/photos";
import { Picture } from "../../library/Picture";
import { subjectArt, subjectTone } from "./ChildLearning";
import type { LearnCategory } from "./LearnHub";

/**
 * Where a learner's Learn page can go: a subject's skills, the books, writing
 * and drawing. `all` is the page of tiles itself.
 */
export type LearnPick = "all" | "books" | "trace" | "game:word" | "game:rebus" | "game:together" | `subject:${string}`;

export interface LearnTile {
  id: Exclude<LearnPick, "all">;
  label: string;
  art: SvgAssetId;
  tone: SubjectTint;
  /** The owner's own picture from Admin → Discovery: an Art id or an uploaded photo. */
  customPicture?: string;
  hidden?: boolean;
}

/** The catalog's filter for skills nobody has filed under a subject. */
export const UNFILED = "__unfiled";

const DISCOVERY_SUBJECT_ART = new Map<string, SvgAssetId>([
  ["math", "discovery-math"],
  ["reading", "discovery-reading"],
  ["writing", "discovery-writing"],
  ["thinking", "discovery-thinking"],
  ["language", "discovery-language"],
  ["science", "discovery-science"],
]);

/**
 * The tiles in order: the three things school is built on first — Math,
 * Reading, Writing & Drawing — then the other subjects as the Subjects page
 * orders them, then games. Skills nobody filed are
 * not a tile; Discovery lists them as "More skills" under the recommendations.
 */
export function learnTiles(
  subjects: readonly Pick<Subject, "id" | "name" | "icon" | "tone">[],
  labels: { reading: string; writing: string },
  games: readonly LearnTile[] = [],
): LearnTile[] {
  const tile = (subject: (typeof subjects)[number], index: number): LearnTile => ({
    id: `subject:${subject.id}`,
    label: subject.name,
    art: subject.icon ? subjectArt(subject) : DISCOVERY_SUBJECT_ART.get(subject.id) ?? "discovery-thinking",
    tone: subjectTone(subject, index),
  });
  const math = subjects.filter((subject) => subject.id === "math");
  const others = subjects.filter((subject) => subject.id !== "math");
  return [
    ...math.map(tile),
    { id: "books", label: labels.reading, art: "discovery-reading", tone: "cyan" },
    { id: "trace", label: labels.writing, art: "discovery-writing", tone: "pink" },
    ...others.map((subject) => tile(subject, subjects.indexOf(subject))),
    ...games,
  ];
}

/** Which tile is open, from the three things App keeps about Learn. */
export function pickOf({ category, subject, game }: { category: LearnCategory; subject: string | null; game?: "word" | "rebus" | "together" | null }): LearnPick {
  if (category === "books" || category === "trace") return category;
  if (game) return `game:${game}`;
  if (subject) return `subject:${subject}`;
  return "all";
}

/** The owner's picture: an uploaded photo fills a rounded square; an Art id draws as art. */
const customPicture = (key: string, size: string) =>
  isPhoto(key) ? (
    <span className={`relative block overflow-hidden rounded-xl ${size}`}>
      <Picture name={key} cover fill />
    </span>
  ) : (
    <UIArtIcon id={key as SvgAssetId} className={size} />
  );

export const tilePicture = (tile: LearnTile, size: string) =>
  tile.customPicture ? customPicture(tile.customPicture, size) : <UIArtIcon id={tile.art} className={size} />;

/** How a page inside Learn opens another place. */
export const LearnPickContext = createContext<((pick: LearnPick) => void) | null>(null);

/**
 * Every tile Discovery could show, in the app's order: each subject, Reading,
 * Writing & Drawing, each game. `visibleOnly` keeps what this learner can open — a subject
 * holding a skill they can see, a game that is switched on — which is what
 * the page draws; the admin list wants them all.
 */
export function useTileSources({ visibleOnly }: { visibleOnly: boolean }): LearnTile[] {
  const { t } = useT();
  const catalog = useSubjects();
  const viewer = useAudienceViewer();
  const system = useSystem();
  const seen = new Set(getCourseLessons(viewer).map((lesson) => lesson.skillId));
  // Skills with no subject are not a tile: they are listed as "More skills" under the recommendations.
  const subjects = visibleOnly
    ? catalog.subjects.filter((subject) => [...seen].some((skillId) => catalog.assignments[skillId] === subject.id))
    : catalog.subjects;
  const games: LearnTile[] = [
    {
      id: "game:word",
      label: t("wordGuess.title"),
      art: "discovery-word-guess",
      tone: "pink",
    },
    ...(!visibleOnly || system.allows("rebus.enabled")
      ? [{ id: "game:rebus", label: t("rebus.entryTitle"), art: "discovery-rebus-rush", tone: "indigo" } satisfies LearnTile]
      : []),
    // Every game friends can play together, in one place.
    ...(!visibleOnly || system.allows("rebus.enabled") || system.allows("group.skills")
      ? [{ id: "game:together", label: t("together.title"), art: "menu-friends", tone: "emerald" } satisfies LearnTile]
      : []),
  ];
  return learnTiles(subjects, { reading: t("learnHub.reading"), writing: t("learnHub.writing") }, games);
}

/** A learner's tiles: the ones they can open, in the owner's order, with the owner's names and pictures. */
export function useLearnTiles(): LearnTile[] {
  const { language } = useT();
  const layout = useDiscovery();
  return arrangeTiles(useTileSources({ visibleOnly: true }), layout, language);
}

/**
 * Every place, named and pictured as Learn shows it, whatever the reader could
 * open: a report on a child must not lose Reading because the owner has since
 * hidden it, or a subject because the parent's own age is not offered it.
 */
export function useAllPlaces(): LearnTile[] {
  const { language } = useT();
  const layout = useDiscovery();
  return arrangeTiles(useTileSources({ visibleOnly: false }), layout, language, { keepHidden: true });
}
