import React from "react";
import { Picture } from "../../kit/early/Picture";
import { Press } from "../../kit/early";
import type { AddQuestion, Box } from "../internal/add";
import { tx } from "../internal/i18n";
import { kt } from "../../kit/board/words";
import type { BoardProps } from "./types";

/** A place for digits. Tap it to write there. */
export const NumberBox: React.FC<Pick<BoardProps, "work" | "live" | "solved" | "move"> & { box: Box; className?: string }> = ({ box, work, live, solved, move, className = "h-14 w-20 text-4xl" }) => {
  const value = work.boxes[box];
  return (
    <Press name={`box-${box}`} label={tx(`box.${box}`, { value: value || kt("nothing") })} pressed={live && work.box === box} onClick={() => move((w) => ({ ...w, box }))} disabled={!live}
      className={`grid shrink-0 place-items-center border-4 bg-surface font-extrabold tabular-nums text-ink ${solved ? "border-emerald-500" : live && work.box === box ? "border-violet-600" : "border-line"} ${className}`}>
      {value || "\u00a0"}
    </Press>
  );
};

/** "34 + 25 =", big, with a picture over each number when there is a story. */
export const SumLine: React.FC<{ question: AddQuestion; children?: React.ReactNode }> = ({ question: { a, b, story }, children }) => {
  const number = (n: number) => <span className="flex flex-col items-center">{story && <Picture name={story} className="size-14 object-contain" />}{n}</span>;
  return <span className="flex items-end justify-center gap-3 text-4xl font-extrabold leading-[3.5rem] tabular-nums text-ink">{number(a)}<span>+</span>{number(b)}<span>=</span>{children}</span>;
};
