import React from "react";
import type { WorksheetSource } from "../../types";
import { Pile } from "../boards/blocks";
import { addQuestion, startOf, type AddQuestion, type Params } from "./add";
import { tx } from "./i18n";
import { kt } from "../../kit/board/words";
import { howTo } from "./lines";

const Blank: React.FC<{ className?: string }> = ({ className = "h-12 w-20" }) => <span className={`inline-block rounded-xl border-2 border-slate-500 ${className}`} />;
const paperKey = ({ mode, fix, story }: AddQuestion) => (story ? "paper.story" : fix ? "paper.fix" : `paper.${mode}`);

function answer({ mode, a, b, claim = 0 }: AddQuestion): string {
  if (mode === "check") return `${claim} − ${b} = ${claim - b}. ${kt(claim === a + b ? "right" : "notRight")}`;
  return String(a + b);
}

/** The same questions with a pencil. */
export const addSheet: WorksheetSource<Params> = {
  build: (params, index) => addQuestion(params, index, 0, true),
  prompt: (q: AddQuestion) => tx(paperKey(q)),
  method: (q: AddQuestion) => [howTo(q)],
  printed: (q: AddQuestion) => ({ text: tx(paperKey(q)), answer: answer(q) }),
  figure: (q: AddQuestion) => {
    const { mode, a, b, claim, fix, look } = q;
    const upright = mode === "record" || mode === "exchange" || mode === "combine";
    return (
      <span className="flex flex-wrap items-center gap-6 text-slate-900">
        {(mode === "exchange" || mode === "combine") && (
          <span className="flex flex-col gap-3">
            {(["a", "b"] as const).map((side) => <span key={side} className="flex items-center gap-3">{startOf({ ...q, fix: false }).pieces.filter((p) => p.side === side).map((p) => <Pile key={p.id} piece={p} look={look} />)}</span>)}
          </span>
        )}
        {upright ? (
          <span className="inline-grid grid-cols-[1.5rem_3rem_3rem] items-center gap-1 text-center text-3xl font-bold tabular-nums">
            {mode !== "combine" && <><span /><Blank className="mx-auto size-8" /><Blank className="mx-auto size-8" /></>}
            <span />{[...String(a)].map((d, i) => <span key={i}>{d}</span>)}
            <span>+</span>{[...String(b)].map((d, i) => <span key={i}>{d}</span>)}
            <span className="col-span-3 h-0.5 bg-slate-900" />
            <span />{fix ? [...String(a + b - 10)].map((d, i) => <span key={i}>{d}</span>) : <><Blank className="h-12 w-11" /><Blank className="h-12 w-11" /></>}
            {fix && <><span /><Blank className="h-12 w-11" /><Blank className="h-12 w-11" /></>}
          </span>
        ) : mode === "check" ? (
          <span className="flex flex-col gap-2 text-3xl font-bold tabular-nums"><span>{a} + {b} = {claim}</span><span className="flex items-center gap-2">{claim} − {b} = <Blank /></span></span>
        ) : <span className="flex items-center gap-2 text-3xl font-bold tabular-nums">{a} + {b} = <Blank /></span>}
      </span>
    );
  },
};
