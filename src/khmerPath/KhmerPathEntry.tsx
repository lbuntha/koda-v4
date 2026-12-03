import React, { useState, useSyncExternalStore } from "react";
import { Play, Plus } from "lucide-react";
import { useT } from "../lib/i18n";
import { themeSystem } from "../lib/themeSystem";
import { UIProgressBar } from "../components/ui";
import { glyph, PATH_LETTERS } from "./letters";
import { KhmerPathProgress } from "./progress";
import { doneCount, lettersOf, planPath, stopsFromUnits, withPublished } from "./path";
import { useCourseRegistrations } from "./courseRegistration";
import { hasRead, ReadContent } from "./readContent";
import { helpLangFor, type CourseInfo } from "./course";
import { LastCourse } from "./lastCourse";
import { languageName } from "./languages";

/** A course's name for the learner: its title in the app's language, else in English, else its language's name. */
const courseName = (c: CourseInfo, ui: string) => c.title[ui] || c.title.en || languageName(c.language);

/**
 * The language cards on the Learn shelf, one per live course, the registered
 * ones first. A registered course shows its next letter (in order, by the
 * learner's age, as skills open), how far, and Play; one not registered yet
 * shows Register, which registers it and opens it. Khmer alone is "Learn Khmer".
 */
export const KhmerPathEntry: React.FC<{ onOpen(course: string): void }> = ({ onOpen }) => {
  useSyncExternalStore(KhmerPathProgress.subscribe, KhmerPathProgress.version);
  useSyncExternalStore(ReadContent.subscribe, ReadContent.version);
  const registration = useCourseRegistrations();
  const live = ReadContent.courses();
  const courses: readonly (CourseInfo | null)[] = live.length ? live : [null]; // before the index arrives: Khmer, as always
  const mine = courses.filter((c) => registration.isRegistered(c?.id ?? "km"));
  const rest = courses.filter((c) => !registration.isRegistered(c?.id ?? "km"));
  const open = (id: string) => {
    LastCourse.set(id);
    onOpen(id);
  };
  return (
    <div className="space-y-2">
      {[...mine, ...rest].map((c) => (
        <CourseCard key={c?.id ?? "km"} course={c} many={courses.length > 1} onOpen={open} />
      ))}
    </div>
  );
};

const CourseCard: React.FC<{ course: CourseInfo | null; many: boolean; onOpen(course: string): void }> = ({ course, many, onOpen }) => {
  const { t, language } = useT();
  const registration = useCourseRegistrations();
  const [registering, setRegistering] = useState(false);
  const courseId = course?.id ?? "km";
  const registered = registration.isRegistered(courseId);
  const help = course ? helpLangFor(course, language) : "en";
  const record = KhmerPathProgress.forCourse(courseId).all();
  // Stored content only: the card never fetches, the path refreshes it when opened.
  // The same stops as the path: the course's units, the built-in Khmer letters for Khmer.
  const contentOf = (id: string) => ReadContent.get(id, courseId);
  const builtIn = courseId === "km" ? withPublished(PATH_LETTERS, contentOf, help) : [];
  const units = ReadContent.units(courseId);
  const stops = stopsFromUnits(units, builtIn, contentOf, (id) => contentOf(id)?.steps, help);
  const letters = lettersOf(stops);
  const needsRead = (id: string) => hasRead(contentOf(id));
  const done = doneCount(record, letters); // never goes down when reading is published later
  const plan = planPath(stops, units ?? [], record, { age: registration.age, all: registration.showAll, needsRead });
  const next = plan.next;
  const total = letters.length;
  const title = many && course ? courseName(course, language) : t("khmerPath.title");
  const text = registered ? (many ? t("languagePath.entryText") : t("khmerPath.entryText")) : t("khmerPath.registerHint");
  const go = async () => {
    if (!registered) {
      setRegistering(true);
      try {
        await registration.register(courseId);
      } finally {
        setRegistering(false);
      }
    }
    onOpen(courseId);
  };
  const label = !registered ? (
    <>
      <Plus aria-hidden="true" />
      {t("khmerPath.register")}
    </>
  ) : (
    <>
      <Play className="fill-current" aria-hidden="true" />
      {done ? t("khmerPath.continueShort") : t("common.play")}
    </>
  );
  return (
    <button
      type="button"
      disabled={registering}
      onClick={() => void go()}
      aria-label={`${title}. ${text}`}
      className={themeSystem.card("interactive", "group w-full p-4 text-left")}
    >
      <span className="flex items-center gap-4">
        <span
          lang={course?.language ?? "km"}
          aria-hidden
          className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-indigo-100 text-4xl font-bold text-indigo-700 transition-transform group-hover:-rotate-3 dark:bg-indigo-950 dark:text-indigo-300"
        >
          {next?.kind === "letter" ? glyph(next.letter.letter) : (letters[0]?.letter ?? (courseId === "km" ? "ក" : ""))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-black text-ink">{title}</span>
          <span className="mt-0.5 block text-sm text-body">{text}</span>
          {registered ? (
            <span className="mt-2 flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <UIProgressBar value={done} max={total} label={title} />
              </span>
              <span className="shrink-0 font-mono text-xs font-black text-muted tabular-nums">
                {done}/{total}
              </span>
            </span>
          ) : null}
        </span>
        <span className="hidden shrink-0 sm:block">
          <span className={`${themeSystem.button(registered ? "primary" : "secondary", "md")} pointer-events-none`}>{label}</span>
        </span>
      </span>
      <span className="mt-3 block sm:hidden">
        <span className={`${themeSystem.button(registered ? "primary" : "secondary", "md")} pointer-events-none w-full`}>{label}</span>
      </span>
    </button>
  );
};
