import React from "react";
import { Picture } from "../../kit/early/Picture";
import { tx } from "../internal/i18n";
import { Pile } from "./blocks";
import { NumberBox } from "./parts";
import type { BoardProps } from "./types";

/** The sum written in columns, with a small box on top of each for a new ten. */
export const ColumnBoard: React.FC<BoardProps> = (props) => {
  const { question: { a, b, look, story }, work } = props;
  const digits = (n: number) => [...String(n)].map((digit, i) => <span key={i} className="grid h-12 place-items-center">{digit}</span>);
  return (
    <div className="mx-auto flex w-full max-w-md items-center justify-center gap-6">
      {story && <Picture name={story} className="size-24 object-contain" />}
      <div className="grid grid-cols-[2rem_4rem_4rem] items-center gap-x-2 rounded-3xl border-4 border-sky-200 bg-sky-50 px-4 py-3 text-center text-4xl font-extrabold tabular-nums text-ink dark:border-sky-800 dark:bg-sky-950/40">
        <span /><b className="text-sm text-body">{tx("column.tens")}</b><b className="text-sm text-body">{tx("column.ones")}</b>
        <span /><NumberBox {...props} box="carry-tens" className="mx-auto size-12 text-2xl" /><NumberBox {...props} box="carry-ones" className="mx-auto size-12 text-2xl" />
        <span />{digits(a)}
        <span>+</span>{digits(b)}
        <span className="col-span-3 my-1.5 h-1 rounded-full bg-ink" />
        <span /><NumberBox {...props} box="sum-tens" className="mx-auto h-14 w-14" /><NumberBox {...props} box="sum-ones" className="mx-auto h-14 w-14" />
      </div>
      {work.pieces.length > 0 && (
        <div className="flex flex-col items-start gap-3" role="img" aria-label={tx("picture")}>
          {(["a", "b"] as const).map((side) => (
            <span key={side} className="flex flex-wrap items-center gap-2">{work.pieces.filter((p) => p.side === side).map((p) => <Pile key={p.id} piece={p} look={look} />)}</span>
          ))}
        </div>
      )}
    </div>
  );
};
