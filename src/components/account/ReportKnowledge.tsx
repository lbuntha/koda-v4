import { Star } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import {
  KNOW_GROUPS, OTHER_PLACE, hasRead, knowledgeByPlace, levelOf, readingLevel, readingScore,
  type KnowCounts, type KnowGroup, type KnowLevel, type PlaceKnowledge,
} from "../../lib/childKnowledge";
import { nextStep, type ChildReport } from "../../lib/childReport";
import { useT } from "../../lib/i18n";
import type { ConceptMastery } from "../../lib/learning/mastery";
import { placeOfRound } from "../../lib/learning/talent";
import { useSubjects } from "../../lib/subjects";
import { themeSystem } from "../../lib/themeSystem";
import type { ChildTraceItem } from "../../trace/data/api";
import { TraceReport, traceCounts } from "../../trace/report/TraceReport";
import { tilePicture, useAllPlaces } from "../learn/LearnTiles";
import { UIArtIcon, UIDisclosure } from "../ui";
import { ReadingReport } from "./ReadingReport";
import { ReportSection } from "./ReportCard";

const FILL: Record<KnowGroup, string> = { knows: "bg-emerald-500", learning: "bg-indigo-500", help: "bg-rose-500" };
const STARS: Record<KnowLevel, number> = { well: 3, growing: 2, help: 1, started: 0 };

/** Lesson names a group lists before "Show all": a year of known lessons is a wall of names. */
const SHOWN = 8;

/** How many lessons are known, being learned and in need of help: each colour named beside its count. */
function KnowKey({ counts }: { counts: KnowCounts }) {
  const { t } = useT();
  return (
    <>
      {KNOW_GROUPS.filter((group) => counts[group] > 0).map((group) => (
        <span key={group} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={`h-2 w-2 rounded-full ${FILL[group]}`} />
          {t(`report.knows.${group}`)} <b className="tabular-nums text-ink">{counts[group]}</b>
        </span>
      ))}
    </>
  );
}

/** A subject's mark, as stars and in words, so neither has to be decoded. */
function Mark({ level }: { level: KnowLevel }) {
  const { t } = useT();
  return (
    <span className="flex shrink-0 flex-col items-end gap-0.5">
      <span aria-hidden className="flex gap-0.5">
        {[1, 2, 3].map((n) => (
          <Star key={n} className={`h-5 w-5 ${n <= STARS[level] ? "fill-violet-600 text-violet-600 dark:fill-violet-400 dark:text-violet-400" : "text-slate-300 dark:text-slate-600"}`} />
        ))}
      </span>
      <span className="text-xs font-bold text-body">{t(`report.knows.level.${level}`)}</span>
    </span>
  );
}

function PlaceRow({ picture, label, level, summary, children }: {
  picture: ReactNode;
  label: string;
  level: KnowLevel;
  summary: ReactNode;
  children: ReactNode;
}) {
  return (
    <li>
      <UIDisclosure
        lazy
        heading={
          <span className="flex items-center gap-3">
            <span aria-hidden className="shrink-0">{picture}</span>
            <span className="min-w-0 flex-1">
              <span className="block break-words font-bold text-ink">{label}</span>
              <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-body">{summary}</span>
            </span>
            <Mark level={level} />
          </span>
        }
      >
        <div className="space-y-4 border-t border-line p-3 sm:p-4">{children}</div>
      </UIDisclosure>
    </li>
  );
}

/** The lessons behind one place's bar: what to help with first, then what is on its way, then what is known. */
function PlaceLessons({ place, lessonOf }: { place: PlaceKnowledge; lessonOf(key: string): string }) {
  const { t } = useT();
  const [all, setAll] = useState(false);
  const group = (id: KnowGroup, lessons: ConceptMastery[]) => {
    if (lessons.length === 0) return null;
    const shown = all ? lessons : lessons.slice(0, SHOWN);
    return (
      <div key={id} className="space-y-1.5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
          <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${FILL[id]}`} />
          {t(`report.knows.${id}`)}
        </h3>
        {id === "help" ? (
          <ul className="space-y-1.5">
            {shown.map((lesson) => (
              <li key={lesson.conceptKey} className="rounded-xl bg-surface-muted px-3 py-2">
                <p className="text-sm font-semibold text-ink">{lessonOf(lesson.conceptKey)}</p>
                <p className="text-xs text-body">{nextStep(lesson)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {shown.map((lesson) => (
              <li key={lesson.conceptKey} className="rounded-xl bg-surface-muted px-3 py-1.5 text-sm text-ink">{lessonOf(lesson.conceptKey)}</li>
            ))}
          </ul>
        )}
      </div>
    );
  };
  const total = KNOW_GROUPS.reduce((sum, id) => sum + place.counts[id], 0);
  const folded = KNOW_GROUPS.some((id) => place.groups[id].length > SHOWN);
  return (
    <>
      {(["help", "learning", "knows"] as const).map((id) => group(id, place.groups[id]))}
      {folded && (
        <button type="button" onClick={() => setAll((open) => !open)}
          className={`min-h-10 cursor-pointer rounded-full px-3 text-sm font-bold hover:bg-surface-muted ${themeSystem.statTile.tone("primary")}`}>
          {all ? t("common.showLess") : t("report.glance.showAllLessons", { count: total })}
        </button>
      )}
    </>
  );
}

/**
 * What the child knows, one row per place in Learn, in the order the learner
 * sees them. The row alone answers "how is she at math?"; opening it names the
 * lessons.
 */
export function ReportKnowledge({ report, trace, learnerName, lessonOf }: {
  report: ChildReport;
  /** What the child has written and drawn. */
  trace: readonly ChildTraceItem[];
  learnerName: string;
  lessonOf(key: string): string;
}) {
  const { t } = useT();
  const tiles = useAllPlaces();
  const { assignments } = useSubjects();
  const places = useMemo(
    () => new Map(knowledgeByPlace(report, tiles.map((tile) => tile.id), (skillId) => placeOfRound(skillId, "", assignments)).map((place) => [place.id, place])),
    [report, tiles, assignments],
  );
  const { reading } = report;
  const picture = (id: string) => {
    const tile = tiles.find((item) => item.id === id);
    return tile ? tilePicture(tile, "h-11 w-11") : <UIArtIcon id="kit-sparkle" className="h-11 w-11" />;
  };

  const rows = [...tiles.map(({ id, label }) => ({ id, label })), { id: OTHER_PLACE, label: t("report.knows.other") }].flatMap(({ id, label }) => {
    if (id === "books" && hasRead(reading)) {
      const score = readingScore(reading);
      return [
        <PlaceRow key={id} picture={picture(id)} label={label} level={readingLevel(reading)}
          summary={
            <>
              <span>{t("report.knows.books", { count: reading.booksFinished })}</span>
              {score.answered > 0 && <span>{t("report.knows.answers", { right: score.right, total: score.answered })}</span>}
            </>
          }>
          <ReadingReport reading={reading} />
        </PlaceRow>,
      ];
    }
    if (id === "trace" && trace.length > 0) {
      const counts = traceCounts(trace);
      return [
        <PlaceRow key={id} picture={picture(id)} label={label} level={levelOf(counts)} summary={<KnowKey counts={counts} />}>
          <TraceReport items={trace} learnerName={learnerName} />
        </PlaceRow>,
      ];
    }
    const place = places.get(id);
    return place
      ? [
          <PlaceRow key={id} picture={picture(id)} label={label} level={place.level} summary={<KnowKey counts={place.counts} />}>
            <PlaceLessons place={place} lessonOf={lessonOf} />
          </PlaceRow>,
        ]
      : [];
  });
  if (rows.length === 0) return null;

  return (
    <ReportSection id="report-knows" title={t("report.knows.title", { name: learnerName })} note={t("report.knows.note")}>
      <ul className="grid items-start gap-2 lg:grid-cols-2">{rows}</ul>
    </ReportSection>
  );
}
