import React from "react";
import { tx } from "../internal/i18n";
import { BOXES, type BoxName, type Question } from "../internal/question";
import type { Work } from "../internal/work";

export const boxLabel = (q: Pick<Question, "place">, box: BoxName): string => (box === "left" ? tx("box.left") : box === "fact" ? tx("box.fact") : tx(`box.${box}.${q.place}`));

interface Props { question: Question; work: Work; live: boolean; solved: boolean; goTo(at: number): void }

/** With one box there is no sum to write: the box goes beside Check. */
export const oneBox = (q: Pick<Question, "kind">) => BOXES[q.kind].length === 1;

/** The sum with its boxes. Under each box is what its number counts. */
export const Answer: React.FC<Props> = ({ question: q, work, live, solved, goTo }) => {
  const box = (at: number, captioned = true) => {
    const name = BOXES[q.kind][at], label = boxLabel(q, name), here = work.at === at && !solved;
    return (
      <span className="flex flex-col items-center gap-1">
        <button type="button" data-early={`box-${at}`} onClick={() => work.at !== at && goTo(at)} disabled={!live} aria-label={`${label}: ${work.boxes[at] || tx("empty")}`}
          className={`grid min-h-14 min-w-16 touch-manipulation place-items-center rounded-2xl border-4 bg-surface px-1.5 text-3xl font-extrabold tabular-nums text-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 ${solved ? "border-emerald-500" : here ? "border-violet-600" : "border-line"}`}>
          {work.boxes[at]}
        </button>
        {captioned && <span className="text-sm font-bold leading-tight text-ink">{label}</span>}
      </span>
    );
  };
  const line = "flex flex-wrap items-start justify-center gap-x-2.5 gap-y-2 text-3xl font-extrabold tabular-nums text-ink [&>b]:flex [&>b]:h-14 [&>b]:items-center";
  const divide = <b>{q.n} ÷ {q.size} =</b>;
  switch (q.kind) {
    case "exact": return <div className="flex flex-col items-center gap-2"><p className={line}>{box(0, false)}<b>× {q.size} = {q.n}</b></p><p className={line}>{divide}{box(1, false)}</p></div>;
    case "left": case "fix": return <p className={line}>{divide}{box(0)}{box(1)}</p>;
    case "plan": return <div className="flex flex-col items-center gap-2"><p className={line}>{divide}{box(0)}{box(1)}</p><p className={line}>{box(2)}</p></div>;
    default: return <span className="flex shrink-0 items-center gap-2">{box(0, false)}<span className="max-w-24 text-base font-bold leading-tight text-ink">{boxLabel(q, BOXES[q.kind][0])}</span></span>;
  }
};
