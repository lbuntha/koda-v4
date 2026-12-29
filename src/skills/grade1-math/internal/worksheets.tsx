import React from "react";
import type { WorksheetSource } from "../../types";
import { BigNumber, ChoiceArt, choiceName, Model } from "../boards/models";
import { tx } from "./i18n";
import { askFor } from "./lines";
import { model, onesOf, startOf, tensOf, tensQuestion, type Params, type TensQuestion } from "./tens";

const Box: React.FC<{ className?: string }> = ({ className = "h-24 w-48" }) => <span className={`block rounded-xl border-2 border-slate-500 ${className}`} />;
const said = (tens: number, ones: number) => `${tx("tens", { count: tens })}, ${tx("ones", { count: ones })}`;

function answer({ mode, n, start = 0, choices }: TensQuestion): string {
  if (mode === "fill") return String(10 - start);
  if (choices) return choiceName(choices.find((c) => c.right)!);
  if (mode === "split") return `${tensOf(n) * 10} + ${onesOf(n)}`;
  // Two of the ways; any other that makes the number is right too.
  if (mode === "ways") return `${said(tensOf(n), onesOf(n))} / ${said(tensOf(n) - 1, onesOf(n) + 10)}`;
  return said(tensOf(n), onesOf(n));
}

/** The same questions with a pencil: draw it, ring it or write it. */
export const tensSheet: WorksheetSource<Params> = {
  build: (params, index) => tensQuestion(params, index),
  prompt: (q: TensQuestion) => askFor(q),
  printed: (q: TensQuestion) => ({ text: `${askFor(q)} ${tx(`paper.${q.mode}`)}`, answer: answer(q) }),
  figure: (q: TensQuestion) => {
    const { mode, n, look, mark, choices, start = 0 } = q;
    return (
      <span className="inline-flex flex-wrap items-center gap-4 text-slate-900">
        {mode === "fill" && <span className="block w-56"><Model look={look} work={{ ...model(0, 0), tens: [Array.from({ length: start }, (_, i) => i)] }} /></span>}
        {(mode === "trade" || mode === "read" || (mode === "split" && q.drawn)) && <span className="block w-64"><Model look={look} work={startOf(q)} /></span>}
        {mode !== "fill" && mode !== "trade" && mode !== "read" && <BigNumber n={n} mark={mark} className="text-5xl !text-slate-900" />}
        {mode === "split" && <span className="inline-flex items-center gap-2 text-3xl font-bold">=<Box className="h-12 w-16" />+<Box className="h-12 w-16" /></span>}
        {(mode === "pack" || mode === "tens" || mode === "ways") && <Box />}
        {mode === "ways" && <Box />}
        {choices?.map((choice, i) => <span key={i} className="grid min-h-16 w-24 place-items-center rounded-xl border border-slate-400 p-2"><ChoiceArt choice={choice} look={look} /></span>)}
      </span>
    );
  },
};
