import React from "react";
import { Delete } from "lucide-react";
import { rubOut, typeDigit } from "../internal/tens";
import { tx } from "../internal/i18n";
import { CheckButton, Press, QUIET } from "./buttons";
import { BigNumber, Model } from "./models";
import type { BoardProps } from "./types";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

/** 25 = 20 + 5, typed one part at a time. */
export const SplitBoard: React.FC<BoardProps> = ({ question, work, live, explaining, shaking, solved, move, check }) => {
  const { n, look, drawn } = question;
  const box = (at: 0 | 1) => (
    <Press name={`box-${at}`} label={tx(at === 0 ? "tensBox" : "onesBox", { value: work.parts[at] || tx("nothing") })} onClick={() => move((w) => ({ ...w, at }))} disabled={!live}
      className={`grid h-16 w-20 place-items-center border-4 bg-surface text-4xl font-extrabold tabular-nums text-ink ${solved ? "border-emerald-500" : live && work.at === at ? "border-violet-600" : "border-line"}`}>
      {work.parts[at] || "\u00a0"}
    </Press>
  );
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      {(drawn || explaining) && (
        <div data-early="board" role="img" aria-label={tx("picture")} className="mx-auto w-full max-w-xs rounded-3xl border-4 border-sky-200 bg-sky-50 p-3 dark:border-sky-800 dark:bg-sky-950/40">
          <Model work={work} look={look} />
        </div>
      )}
      <div className="flex items-center justify-center gap-2 text-4xl font-extrabold text-ink">
        <BigNumber n={n} className="text-5xl" /><span>=</span>{box(0)}<span>+</span>{box(1)}
      </div>
      <div className="grid grid-cols-6 gap-2">
        {DIGITS.slice(0, 5).map(key)}
        <Press name="key-back" label={tx("rubOut")} onClick={() => move(rubOut)} disabled={!live} className={`grid place-items-center ${QUIET}`}><Delete size={24} aria-hidden="true" /></Press>
        {DIGITS.slice(5).map(key)}
      </div>
      <CheckButton onClick={check} disabled={!live || !work.parts[0] || !work.parts[1]} shaking={shaking} />
    </div>
  );

  function key(digit: string) {
    return <Press key={digit} name={`key-${digit}`} onClick={() => move((w) => typeDigit(w, digit))} disabled={!live} className={`text-2xl font-bold tabular-nums ${QUIET}`}>{digit}</Press>;
  }
};
