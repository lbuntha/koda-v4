import type { WorksheetSource } from "../../types";
import { giveQuestion, tapQuestion, sortQuestion, type GiveQuestion, type SortQuestion, type TapQuestion } from "./questions";
import { mergedSetup, type EarlyParams } from "./setup";
import { AnyArt, OutlineArt, isWide } from "./ThingArt";
import { tPre } from "./i18n";
import { words } from "./say";

/** Pencil versions: ring the right picture; colour in one shape. */
export const tapSheet: WorksheetSource<EarlyParams> = {
  build: (params, index) => tapQuestion(mergedSetup(params), index),
  prompt: (q: TapQuestion) => words(q.line),
  printed: (q: TapQuestion) => ({ text: `${words(q.line)} ${tPre("paper.ring")}`, answer: words(q.choices.find((c) => c.right)!.label) }),
  figure: (q: TapQuestion) => (
    <span className="inline-flex items-center gap-4">
      {q.model && <span className={`block rounded border-2 border-slate-500 p-2 ${isWide(q.model.art) ? "w-72" : "h-20 w-20"}`}><AnyArt art={q.model.art} size={56} /></span>}
      {q.choices.map((c) => <span key={c.id} className="block h-20 w-20 p-2"><AnyArt art={c.art} size={60} /></span>)}
    </span>
  ),
};

/** An empty plate: the child draws the food. */
export const giveSheet: WorksheetSource<EarlyParams> = {
  build: (params, index) => giveQuestion(mergedSetup(params), index),
  prompt: (q: GiveQuestion) => words(q.line),
  printed: (q: GiveQuestion) => ({ text: words({ ...q.line, key: "paper.draw" }), answer: String(q.n) }),
  figure: () => <span className="block h-40 w-40 rounded-full border-4 border-slate-500" />,
};

export const sortSheet: WorksheetSource<EarlyParams> = {
  // More shapes than on screen: a pencil is quicker than a drag.
  build: (params, index) => sortQuestion(mergedSetup(params), index + 1),
  prompt: () => tPre("paper.sort"),
  // Matching colours or things needs hands, not a pencil.
  printed: (q: SortQuestion) => (q.bins[0].look.kind === "hole" ? { text: tPre("paper.sort"), answer: String(q.pieces.filter((p) => p.bin === "circle").length) } : null),
  figure: (q: SortQuestion) => (
    <span className="inline-flex items-center gap-4">
      {q.pieces.map((p, i) => p.art.kind === "tile" && <OutlineArt key={i} shape={p.art.shape} size={p.size * 0.6} />)}
    </span>
  ),
};
