import React from "react";
import type { WorksheetSource } from "../../types";
import { boxLabel } from "../board/Answer";
import { Facts } from "../board/Facts";
import { Holder } from "../board/Holders";
import { tx } from "./i18n";
import { askKey, BOXES, lessonOf, questionFor, type Params, type Question } from "./question";

const Blank: React.FC<{ className?: string }> = ({ className = "h-11 w-14" }) => <span className={`inline-block rounded-xl border-2 border-slate-500 ${className}`} />;
const Line: React.FC<{ children: React.ReactNode }> = ({ children }) => <span className="flex items-center gap-2 text-2xl font-bold">{children}</span>;

/** The same questions with a pencil: one empty holder to copy, and room to draw the rest. */
export const fitSheet: WorksheetSource<Params> = {
  build: (params, index) => questionFor(params, index),
  prompt: (q: Question) => tx(askKey(q)),
  method: (q: Question) => [tx(`how.${lessonOf(q.mode)}`)],
  printed: (q: Question) => ({ text: `${tx(askKey(q))} ${tx("paper")}`, answer: BOXES[q.kind].map((box, i) => (q.kind === "exact" ? q.want[i] : `${boxLabel(q, box)}: ${q.want[i]}`)).join(", ") }),
  figure: (q: Question) => (
    <span className="flex w-96 max-w-full flex-col gap-3 text-slate-900 [&_.text-ink]:!text-slate-900">
      <Facts question={q} />
      {q.kind === "fix" && <Line>{tx("kodaWrote")} {q.n} ÷ {q.size} = {q.begin}, {boxLabel(q, "left")} {q.n - q.begin * q.size}</Line>}
      {q.kind === "exact" ? <><Line><Blank /> × {q.size} = {q.n}</Line><Line>{q.n} ÷ {q.size} = <Blank /></Line></> : (
        <>
          <span className="flex items-start gap-3">{q.kind !== "each" && <Holder place={q.place} size={q.size} inside={0} still />}<Blank className="h-28 flex-1" /></span>
          {BOXES[q.kind].map((box) => <Line key={box}>{boxLabel(q, box)} <Blank /></Line>)}
        </>
      )}
    </span>
  ),
};
