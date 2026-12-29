import type { WorksheetSource } from "../../types";
import { tapSheetFor } from "../../kit/early/tapSheet";
import { isWide, Tile } from "../boards";
import { PencilRuler, PriceTag } from "../boards/everyday";
import { Frames, Numeral, Row, times } from "../boards/parts";
import type { Art } from "./draft";
import { buildQuestion, type BuildQuestion } from "./buildQuestions";
import { hopQuestion, STONES, type HopQuestion } from "./hopQuestions";
import { textOf, words } from "./say";
import type { Params } from "./setup";
import { tapQuestion } from "./tapQuestions";

export const tapSheet = tapSheetFor<Params, Art>((params, index) => tapQuestion(params, index), { text: textOf, ring: () => words.ring, Art: Tile, isWide });

/** The same crate, and an empty box to draw in. */
export const buildSheet: WorksheetSource<Params> = {
  build: (params, index) => buildQuestion(params, index),
  prompt: (q: BuildQuestion) => textOf(q.line),
  printed: (q: BuildQuestion) => ({ text: `${textOf(q.line)} ${words.draw}`, answer: String(q.n) }),
  figure: ({ n, begin, crate, target, thing, toy, ruler }: BuildQuestion) => (
    <span className="inline-flex items-center gap-4">
      {ruler && <span className="block w-72"><PencilRuler n={n} laid={0} /></span>}
      {begin > 0 && <span className="block w-48"><Row name={thing} count={begin} columns={5} /></span>}
      {toy && <PriceTag toy={toy} price={n} />}
      {target !== undefined && !toy && <Numeral value={String(target)} size={56} />}
      {crate && <span className="block w-56"><Frames capacity={crate.capacity} picture={(i) => (i < crate.start ? thing : null)} /></span>}
      <span className="block h-28 w-44 rounded-xl border-4 border-slate-500" />
    </span>
  ),
};

export const hopSheet: WorksheetSource<Params> = {
  build: (_, index) => hopQuestion(index),
  prompt: () => words.hop,
  printed: (q: HopQuestion) => ({ text: `${words.hop} ${words.hopOnPaper}`, answer: String(q.target) }),
  figure: (q: HopQuestion) => (
    <span className="inline-flex items-center gap-3">
      <Numeral value={String(q.target)} size={56} />
      {times(STONES, (i) => <span key={i} className="grid size-12 place-items-center rounded-full border-2 border-slate-500 text-lg font-bold">{i === 0 || i === STONES - 1 ? q.start + i : ""}</span>)}
    </span>
  ),
};
