import React from "react";
import { tx } from "../internal/i18n";
import { Press, QUIET } from "./buttons";
import { BigNumber, ChoiceArt, choiceName, Model, Sum } from "./models";
import type { BoardProps } from "./types";

/** Read a picture and find its number, or read a digit and find what it is worth. */
export const ChoiceBoard: React.FC<BoardProps> = ({ question, work, live, explaining, shaking, solved, choose }) => {
  const { mode, n, mark, look, choices = [] } = question;
  const about = mode === "digit";
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      {about ? (
        <div className="relative flex flex-col items-center gap-1 pb-3">
          <BigNumber n={n} mark={mark} className="text-7xl" />
          {explaining && (
            <span className="grid grid-cols-2 gap-2 text-center text-base font-bold text-violet-800 dark:text-violet-200">
              <span>{tx("tensPlace")}</span><span>{tx("onesPlace")}</span>
            </span>
          )}
          <Sum n={n} shown={solved} />
        </div>
      ) : (
        <div data-early="board" role="img" aria-label={tx("picture")}
          className={`relative rounded-3xl border-4 bg-sky-50 p-3 dark:bg-sky-950/40 ${solved ? "border-emerald-500" : "border-sky-200 dark:border-sky-800"}`}>
          <Model work={work} look={look} />
          <Sum n={n} shown={solved} />
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {choices.map((choice, i) => (
          <Press key={i} name={`choice-${i}`} label={choiceName(choice)} onClick={() => choose(i)} disabled={!live} shaking={shaking}
            className={`grid place-items-center p-2 ${about ? "min-h-32" : "min-h-20"} ${QUIET} ${solved && choice.right ? "!border-emerald-500 !opacity-100" : ""}`}>
            <ChoiceArt choice={choice} look={look} />
          </Press>
        ))}
      </div>
    </div>
  );
};
