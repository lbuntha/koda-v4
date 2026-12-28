/**
 * The writing sets that come with Koda: lines and curves, numbers, capital and
 * small letters. They are ordinary collections — same page, steps, progress and
 * coins — but live in the app, so they work offline from the first day and need
 * no publishing. The order is easy to hard, not A to Z: straight lines first,
 * then slants, then curves (docs/ENGLISH_TRACE_PLAN.md).
 *
 * Khmer letters are not here: their stroke order comes from the school book,
 * through the Studio.
 */

import type { AgeRange } from "../../lib/ages";
import { translate } from "../../lib/i18n";
import { makeStroke } from "../fixtures/items";
import type { CollectionBundle } from "../data/api";
import type { AgeBand, Stroke, TraceItem } from "../geometry/types";
import { defaultPlan } from "../progress/ladder";
import { itemFor } from "../studio/batch";
import { englishStrokes } from "../studio/englishSet";
import { applyPreset } from "../studio/presets";

type P = [number, number];

/** The strokes under every letter, big enough for a first pencil. */
const LINES: { id: string; pts: P[]; smooth?: boolean; closed?: boolean }[] = [
  { id: "down", pts: [[500, 200], [500, 800]] },
  { id: "across", pts: [[200, 500], [800, 500]] },
  { id: "slantLeft", pts: [[700, 200], [300, 800]] },
  { id: "slantRight", pts: [[300, 200], [700, 800]] },
  { id: "cup", pts: [[260, 260], [280, 560], [380, 710], [500, 750], [620, 710], [720, 560], [740, 260]], smooth: true },
  { id: "hill", pts: [[260, 740], [280, 440], [380, 290], [500, 250], [620, 290], [720, 440], [740, 740]], smooth: true },
  { id: "round", pts: [[660, 260], [500, 200], [330, 255], [215, 400], [205, 560], [290, 710], [440, 790], [600, 780], [735, 690], [800, 540], [775, 380]], smooth: true, closed: true },
  { id: "wave", pts: [[160, 500], [260, 380], [370, 380], [500, 500], [630, 620], [740, 620], [840, 500]], smooth: true },
  { id: "zigzag", pts: [[180, 650], [340, 330], [500, 650], [660, 330], [820, 650]] },
];

const SETS: { id: string; ages: AgeRange; entries: string[] }[] = [
  { id: "lines", ages: [4, 6], entries: LINES.map((l) => l.id) },
  { id: "numbers", ages: [4, 7], entries: [..."1740698352"] },
  { id: "capitals", ages: [5, 8], entries: [..."LITHEFVWXYZAKMNCOQGSUJDPBR"] },
  { id: "small", ages: [5, 8], entries: [..."coadgqeiltjuyhbnmrpkvwxzfs"] },
];

function strokesFor(set: string, entry: string): Stroke[] {
  let n = 0;
  const newId = () => `s${++n}`;
  const drawn = set === "lines" ? LINES.find((l) => l.id === entry) : undefined;
  if (drawn)
    return [
      makeStroke(newId(), 1, drawn.pts, {
        smooth: drawn.smooth,
        closed: drawn.closed,
        shape: drawn.closed ? "loop" : drawn.smooth ? "curve" : "line",
      }),
    ];
  return englishStrokes(entry, newId)!;
}

function make(band: AgeBand, lang: string): CollectionBundle[] {
  return SETS.map(({ id, ages, entries }) => {
    const title = translate(`trace.sets.${id}`, undefined, lang);
    return {
      id: `koda-${id}`,
      rev: 1,
      title,
      description: "",
      language: "en",
      ages,
      topics: null,
      publishedAt: "2026-12-28T00:00:00Z",
      items: entries.map((entry) => {
        const base = itemFor(entry, `koda-${id}-${entry}`, { grid: "baseline-4-lines", sensitivity: "balanced" });
        const made: TraceItem =
          id === "lines"
            ? { ...base, title: translate(`trace.lines.${entry}`, undefined, lang), kind: "line", grid: "none", guide: undefined }
            : base;
        const styled = applyPreset({ ...made, strokes: strokesFor(id, entry) }, band === "A" ? "young" : "middle");
        // A slim line to look at, but a fair margin: the middle preset's own is about 5 px on a phone,
        // which turns away a careful O.
        const item: TraceItem = band === "A" ? styled : { ...styled, sensitivity: "relaxed", strokes: styled.strokes.map((s) => ({ ...s, width: 44 })) };
        return { item, plan: defaultPlan(item) };
      }),
    };
  });
}

const made = new Map<string, CollectionBundle[]>();

/** The built-in sets for an age band, named in `lang`. Made once and kept. */
export function writingSets(band: AgeBand, lang: string): CollectionBundle[] {
  const key = `${band}:${lang}`;
  let sets = made.get(key);
  if (!sets) made.set(key, (sets = make(band, lang)));
  return sets;
}
