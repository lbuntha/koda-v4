import React, { useSyncExternalStore } from "react";
import { Play } from "lucide-react";
import { useT } from "../lib/i18n";
import { themeSystem } from "../lib/themeSystem";
import { UIProgressBar } from "../components/ui";
import { glyph, PATH_LETTERS } from "./letters";
import { KhmerPathProgress } from "./progress";
import { doneCount, firstNotDone, lettersOf, stopsFromUnits, withPublished } from "./path";
import { hasRead, ReadContent } from "./readContent";
import { helpLangFor, type CourseInfo } from "./course";
import { LastCourse } from "./lastCourse";
import { languageName } from "./languages";

/** A course's name for the learner: its title in the app's language, else in English, else its language's name. */
const courseName = (c: CourseInfo, ui: string) => c.title[ui] || c.title.en || languageName(c.language);

/**
 * The language card on the Learn shelf: the next letter, how far, one Play.
 * While Khmer is the only course it is "Learn Khmer", as it always was; with
 * two or more live courses it is "Learn", Play continues the last course, and
 * a button for each other course opens that one.
 */
export const KhmerPathEntry: React.FC<{ onOpen(course: string): void }> = ({ onOpen }) => {
  const { t, language } = useT();
  useSyncExternalStore(KhmerPathProgress.subscribe, KhmerPathProgress.version);
  useSyncExternalStore(ReadContent.subscribe, ReadContent.version);
  const live = ReadContent.courses();
  const many = live.length > 1;
  const last = LastCourse.get();
  const current = many ? (live.find((c) => c.id === last) ?? live[0]) : null;
  const courseId = current?.id ?? "km";
  const help = current ? helpLangFor(current, language) : "en";
  const record = KhmerPathProgress.forCourse(courseId).all();
  // Stored content only: the card never fetches, the path refreshes it when opened.
  // The same stops as the path: the course's units, the built-in Khmer letters for Khmer.
  const contentOf = (id: string) => ReadContent.get(id, courseId);
  const builtIn = courseId === "km" ? withPublished(PATH_LETTERS, contentOf, help) : [];
  const stops = stopsFromUnits(ReadContent.units(courseId), builtIn, contentOf, (id) => contentOf(id)?.steps, help);
  const letters = lettersOf(stops);
  const needsRead = (id: string) => hasRead(contentOf(id));
  const done = doneCount(record, letters); // never goes down when reading is published later
  const next = firstNotDone(stops.filter((s) => s.kind === "letter"), record, needsRead);
  const total = letters.length;
  const title = many ? t("languagePath.title") : t("khmerPath.title");
  const text = many ? `${courseName(current!, language)} · ${t("languagePath.entryText")}` : t("khmerPath.entryText");
  const open = (id: string) => {
    LastCourse.set(id);
    onOpen(id);
  };
  const label = (
    <>
      <Play className="fill-current" aria-hidden="true" />
      {done ? t("khmerPath.continueShort") : t("common.play")}
    </>
  );
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => open(courseId)}
        aria-label={`${title}. ${text}`}
        className={themeSystem.card("interactive", "group w-full p-4 text-left")}
      >
        <span className="flex items-center gap-4">
          <span
            lang={current?.language ?? "km"}
            aria-hidden
            className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-indigo-100 text-4xl font-bold text-indigo-700 transition-transform group-hover:-rotate-3 dark:bg-indigo-950 dark:text-indigo-300"
          >
            {next?.kind === "letter" ? glyph(next.letter.letter) : (letters[0]?.letter ?? (courseId === "km" ? "ក" : ""))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-black text-ink">{title}</span>
            <span className="mt-0.5 block text-sm text-body">{text}</span>
            <span className="mt-2 flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <UIProgressBar value={done} max={total} label={title} />
              </span>
              <span className="shrink-0 font-mono text-xs font-black text-muted tabular-nums">
                {done}/{total}
              </span>
            </span>
          </span>
          <span className="hidden shrink-0 sm:block">
            <span className={`${themeSystem.button("primary", "md")} pointer-events-none`}>{label}</span>
          </span>
        </span>
        <span className="mt-3 block sm:hidden">
          <span className={`${themeSystem.button("primary", "md")} pointer-events-none w-full`}>{label}</span>
        </span>
      </button>
      {many ? (
        <div role="group" aria-label={t("languagePath.choose")} className="flex flex-wrap gap-2">
          {live
            .filter((c) => c.id !== courseId)
            .map((c) => (
              <button key={c.id} type="button" onClick={() => open(c.id)} className={themeSystem.button("secondary", "sm")}>
                {courseName(c, language)}
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
};
