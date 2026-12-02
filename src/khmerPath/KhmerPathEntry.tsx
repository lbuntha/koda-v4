import React, { useSyncExternalStore } from "react";
import { Play } from "lucide-react";
import { useT } from "../lib/i18n";
import { themeSystem } from "../lib/themeSystem";
import { UIProgressBar } from "../components/ui";
import { glyph, PATH_LETTERS } from "./letters";
import { KhmerPathProgress } from "./progress";
import { doneCount, firstNotDone, lettersOf, stopsFromUnits, withPublished } from "./path";
import { hasRead, ReadContent } from "./readContent";

/** The Khmer Path card on the Learn shelf: the next letter, how far, one Play. */
export const KhmerPathEntry: React.FC<{ onOpen(): void }> = ({ onOpen }) => {
  const { t } = useT();
  useSyncExternalStore(KhmerPathProgress.subscribe, KhmerPathProgress.version);
  useSyncExternalStore(ReadContent.subscribe, ReadContent.version);
  const record = KhmerPathProgress.all();
  // Stored content only: the card never fetches, the path refreshes it when opened.
  // The same stops as the path: the course's units, with vowels … once published.
  const contentOf = (id: string) => ReadContent.get(id);
  const stops = stopsFromUnits(ReadContent.units("km"), withPublished(PATH_LETTERS, contentOf), contentOf, (id) => ReadContent.get(id)?.steps);
  const letters = lettersOf(stops);
  const needsRead = (id: string) => hasRead(ReadContent.get(id));
  const done = doneCount(record, letters); // never goes down when reading is published later
  const next = firstNotDone(stops.filter((s) => s.kind === "letter"), record, needsRead);
  const total = letters.length;
  const label = (
    <>
      <Play className="fill-current" aria-hidden="true" />
      {done ? t("khmerPath.continueShort") : t("common.play")}
    </>
  );
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${t("khmerPath.title")}. ${t("khmerPath.entryText")}`}
      className={themeSystem.card("interactive", "group w-full p-4 text-left")}
    >
      <span className="flex items-center gap-4">
        <span
          lang="km"
          aria-hidden
          className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-indigo-100 text-4xl font-bold text-indigo-700 transition-transform group-hover:-rotate-3 dark:bg-indigo-950 dark:text-indigo-300"
        >
          {next?.kind === "letter" ? glyph(next.letter.letter) : (letters[0]?.letter ?? "ក")}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-black text-ink">{t("khmerPath.title")}</span>
          <span className="mt-0.5 block text-sm text-body">{t("khmerPath.entryText")}</span>
          <span className="mt-2 flex items-center gap-2">
            <span className="min-w-0 flex-1">
              <UIProgressBar value={done} max={total} label={t("khmerPath.title")} />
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
  );
};
