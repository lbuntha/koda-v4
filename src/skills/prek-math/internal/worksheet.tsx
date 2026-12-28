import type { WorksheetSource } from "../../types";
import { sameQuestion, sortQuestion, type EarlySetup, type SameQuestion, type SortQuestion } from "./questions";
import { ShapeArt, ThingArt } from "./ThingArt";
import { tPre } from "./i18n";

type Params = EarlySetup & { question?: EarlySetup };
const own = (params: Params): EarlySetup => ({ ...params, ...params.question });

/** Pencil versions: ring the one that is the same; colour one shape. */
export const sameSheet: WorksheetSource<Params> = {
  build: (params, index) => sameQuestion(own(params), index),
  prompt: () => tPre("paper.same"),
  printed: (q: SameQuestion) => ({ text: tPre("paper.same"), answer: tPre(`things.${q.target}`) }),
  figure: (q: SameQuestion) => (
    <span className="inline-flex items-center gap-4">
      <span className="rounded border-2 border-slate-500 p-2"><ThingArt id={q.target} size={56} /></span>
      {q.choices.map((id) => <span key={id} className="p-2"><ThingArt id={id} size={56} /></span>)}
    </span>
  ),
};

export const sortSheet: WorksheetSource<Params> = {
  build: (params, index) => sortQuestion(own(params), index + 1),
  prompt: () => tPre("paper.sort"),
  printed: (q: SortQuestion) => ({ text: tPre("paper.sort"), answer: String(q.pieces.filter((p) => p.shape === "circle").length) }),
  figure: (q: SortQuestion) => (
    <span className="inline-flex items-center gap-4">
      {q.pieces.map((p, i) => <ShapeArt key={i} shape={p.shape} paint="#ffffff" size={p.size * 0.65} />)}
    </span>
  ),
};
