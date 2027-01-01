import React from "react";
import { Picture } from "../../kit/early/Picture";
import { tx } from "../internal/i18n";
import { needed, PLACES, type Question } from "../internal/question";

const Fact: React.FC<{ picture: string; within?: string; words: string; value: number | null }> = ({ picture, within, words, value }) => (
  <span className="flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5 px-1 text-center" data-fact={value ?? "?"}>
    <span className="flex items-center justify-center gap-1.5">
      <span className="flex h-8 items-end"><Picture name={picture} className="h-8 w-10 object-contain" />{within && <Picture name={within} className="-ml-3.5 size-5 object-contain" />}</span>
      <span className={`text-3xl font-extrabold leading-none tabular-nums ${value === null ? "text-violet-700 dark:text-violet-300" : "text-ink"}`}>{value ?? "?"}</span>
    </span>
    <span className="text-sm font-semibold leading-tight text-ink">{words}</span>
  </span>
);

/** What is known, in pictures: how many things, how many holders, how many in each. The ? is what to find. */
export const Facts: React.FC<{ question: Pick<Question, "kind" | "place" | "n" | "size"> }> = ({ question: q }) => {
  const { holder, things } = PLACES[q.place], all = { picture: things[0], words: tx(`thing.${q.place}`), value: q.n };
  const holders = { picture: holder, words: tx(`holder.${q.place}`) }, each = { picture: holder, within: things[0], words: tx(`inOne.${q.place}`) };
  return (
    <div className="flex w-full items-stretch divide-x-2 divide-sky-200 rounded-3xl border-2 border-sky-200 bg-white px-1 py-1.5 dark:divide-sky-800 dark:border-sky-800 dark:bg-slate-900" data-early="facts">
      <Fact {...all} />
      {q.kind === "each" ? <><Fact {...holders} value={needed(q)} /><Fact {...each} value={null} /></> : <><Fact {...each} value={q.size} /><Fact {...holders} value={null} /></>}
    </div>
  );
};
