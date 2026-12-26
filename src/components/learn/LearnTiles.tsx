import React, { useState, useSyncExternalStore } from "react";
import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import { getCourseLessons } from "../../curriculum";
import { useT } from "../../lib/i18n";
import { useSubjects } from "../../lib/subjects";
import { useAudienceViewer } from "../../skills/viewer";
import { ReadContent } from "../../khmerPath/readContent";
import { KHMER_COURSE } from "../../khmerPath/course";
import { languageName } from "../../khmerPath/languages";
import type { SvgAssetId } from "../../assets/svg";
import type { Subject } from "../../lib/subjects";
import { themeSystem, type SubjectTint } from "../../lib/themeSystem";
import { playSound } from "../../utils/audio";
import { UIArtIcon } from "../ui";
import { useSystem } from "../../lib/sync/useSystem";
import { arrangeTiles, useDiscovery } from "../../lib/discovery";
import { isPhoto } from "../../library/photos";
import { Picture } from "../../library/Picture";
import { subjectArt, subjectTone } from "./ChildLearning";
import type { LearnCategory } from "./LearnHub";

/**
 * Where a learner's Learn page can go: a subject's skills, the books, writing
 * and drawing, or a language course. `all` is the page of tiles itself.
 */
export type LearnPick = "all" | "books" | "trace" | "game:word" | "game:rebus" | "game:together" | `subject:${string}` | `course:${string}`;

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
 * orders them, then language courses, then games. Skills nobody filed are
 * not a tile; Discovery lists them as "More skills" under the recommendations.
 */
export function learnTiles(
  subjects: readonly Pick<Subject, "id" | "name" | "icon" | "tone">[],
  courses: readonly { id: string; label: string }[],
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
    ...courses.map((course): LearnTile => ({ id: `course:${course.id}`, label: course.label, art: "discovery-language", tone: "purple" })),
    ...games,
  ];
}

/** Which tile is open, from the three things App keeps about Learn. */
export function pickOf({ category, subject, course, game }: { category: LearnCategory; subject: string | null; course: string | null; game?: "word" | "rebus" | "together" | null }): LearnPick {
  if (category === "books" || category === "trace") return category;
  if (game) return `game:${game}`;
  if (course) return `course:${course}`;
  if (subject) return `subject:${subject}`;
  return "all";
}

/**
 * One row of chips across the top — All, then one per tile — so a learner can
 * jump between places without going back. It scrolls sideways on a phone
 * rather than wrapping, so the content below starts at the same height.
 */
export const LearnChips: React.FC<{
  tiles: readonly LearnTile[];
  value: LearnPick;
  allLabel: string;
  label: string;
  onPick(pick: LearnPick): void;
}> = ({ tiles, value, allLabel, label, onPick }) => (
  <div role="group" aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
    {[{ id: "all" as const, label: allLabel }, ...tiles].map((chip) => {
      const on = chip.id === value;
      return (
        <button
          key={chip.id}
          type="button"
          aria-pressed={on}
          onClick={() => {
            if (on) return;
            playSound("pop");
            onPick(chip.id);
          }}
          className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
            on
              ? "bg-violet-600 text-white shadow-sm dark:bg-violet-500"
              : "bg-surface-muted text-body hover:bg-violet-50 hover:text-violet-700 dark:hover:bg-violet-500/10 dark:hover:text-violet-200"
          }`}
        >
          {chip.label}
        </button>
      );
    })}
  </div>
);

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

/**
 * The places, as the owner's mockup draws them: small square tiles in a row on
 * a tablet or laptop (three, then five or six across), and on a phone a list —
 * a picture, the name and an arrow — which fits more on one screen than tiles.
 */
/** A phone's list shows this many places; the rest wait behind "More". */
export const PHONE_SHOWN = 5;

export const LearnTileGrid: React.FC<{ tiles: readonly LearnTile[]; onPick(pick: LearnPick): void }> = ({ tiles, onPick }) => {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const listed = open ? tiles : tiles.slice(0, PHONE_SHOWN);
  const waiting = tiles.length - PHONE_SHOWN;
  const pick = (tile: LearnTile) => {
    playSound("pop");
    onPick(tile.id);
  };
  return (
    <>
      <ul className="hidden grid-cols-4 gap-3 sm:grid lg:grid-cols-[repeat(auto-fit,minmax(7rem,1fr))]">
        {tiles.map((tile) => (
          <li key={tile.id}>
            <button
              type="button"
              onClick={() => pick(tile)}
              className={`flex h-full min-h-[6.5rem] w-full flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 motion-reduce:transition-none ${themeSystem.subject.tile(tile.tone)}`}
            >
              <span aria-hidden className="grid h-11 place-items-center">{tilePicture(tile, "size-11")}</span>
              <span className="max-w-full text-sm font-semibold leading-tight">{tile.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className={`${themeSystem.card("default")} overflow-hidden sm:hidden`}>
      <ul id="learn-places" className="divide-y divide-line">
        {listed.map((tile) => (
          <li key={tile.id}>
            <button
              type="button"
              onClick={() => pick(tile)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-400"
            >
              <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-xl ${themeSystem.subject.well(tile.tone)}`}>
                {tilePicture(tile, "size-7")}
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold text-ink">{tile.label}</span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
            </button>
          </li>
        ))}
      </ul>
      {waiting > 0 && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls="learn-places"
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-12 w-full items-center justify-center gap-1 border-t border-line text-sm font-semibold text-violet-700 transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-400 dark:text-violet-300"
        >
          {open ? t("learnHub.fewer") : t("learnHub.morePlaces", { n: String(waiting) })}
          {open ? <ChevronUp aria-hidden className="size-4" /> : <ChevronDown aria-hidden className="size-4" />}
        </button>
      )}
      </div>
    </>
  );
};

/**
 * Every tile Discovery could show, in the app's order: each subject, Reading,
 * Writing & Drawing, each published course and each game. `visibleOnly` keeps what this learner can open — a subject
 * holding a skill they can see, a game that is switched on — which is what
 * the page draws; the admin list wants them all.
 */
export function useTileSources({ visibleOnly }: { visibleOnly: boolean }): LearnTile[] {
  const { t, language } = useT();
  const catalog = useSubjects();
  const viewer = useAudienceViewer();
  const system = useSystem();
  useSyncExternalStore(ReadContent.subscribe, ReadContent.version);
  const seen = new Set(getCourseLessons(viewer).map((lesson) => lesson.skillId));
  // Skills with no subject are not a tile: they are listed as "More skills" under the recommendations.
  const subjects = visibleOnly
    ? catalog.subjects.filter((subject) => [...seen].some((skillId) => catalog.assignments[skillId] === subject.id))
    : catalog.subjects;
  const live = ReadContent.courses();
  const courses = (live.length ? live : [KHMER_COURSE]).map((course) => ({
    id: course.id,
    label: course.title[language] || course.title.en || languageName(course.language),
  }));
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
  return learnTiles(subjects, courses, { reading: t("learnHub.reading"), writing: t("learnHub.writing") }, games);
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
