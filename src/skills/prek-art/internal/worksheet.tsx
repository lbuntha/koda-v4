import type { WorksheetSource } from "../../types";
import { tapSheetFor } from "../../kit/early/tapSheet";
import { DrawingArt, type PaintQuestion, type TraceQuestion } from "../../kit/early/art";
import { paintQuestion, tapQuestion, traceQuestion } from "./questions";
import { mergedSetup, type ArtParams } from "./setup";
import { AnyArt, isWide } from "./ArtPieces";
import { tArt } from "./i18n";
import { words } from "./say";

export const tapSheet: WorksheetSource<ArtParams> = tapSheetFor((params, index) => tapQuestion(mergedSetup(params), index), { text: words, ring: () => tArt("paper.ring"), Art: AnyArt, isWide });

/** Dots to follow with a pencil. */
export const traceSheet: WorksheetSource<ArtParams> = {
  build: (params, index) => traceQuestion(mergedSetup(params), index),
  prompt: () => tArt("paper.trace"),
  printed: () => ({ text: tArt("paper.trace"), answer: tArt("paper.trace") }),
  figure: (q: TraceQuestion) => (
    <svg viewBox="0 0 300 240" className="block w-72" fill="none" stroke="#334155" strokeLinecap="round" aria-hidden="true">
      <polyline points={q.points.map((p) => p.join(",")).join(" ")} strokeWidth="4" strokeDasharray="1 10" />
      {q.start > 0 && <polyline points={q.points.slice(0, q.start + 1).map((p) => p.join(",")).join(" ")} strokeWidth="5" />}
    </svg>
  ),
};

/** The same picture, white, for crayons. */
export const paintSheet: WorksheetSource<ArtParams> = {
  build: (params, index) => paintQuestion(mergedSetup(params), index),
  prompt: () => tArt("paper.colour"),
  printed: () => ({ text: tArt("paper.colour"), answer: tArt("paper.any") }),
  figure: (q: PaintQuestion) => <DrawingArt parts={q.parts} tall={q.tall} paintOf={(p) => (p.fixed ? p.paint : null)} className="block w-72" />,
};
