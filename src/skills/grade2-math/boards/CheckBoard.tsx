import React from "react";
import { Check, X } from "lucide-react";
import { Press } from "../../kit/early";
import { tx } from "../internal/i18n";
import { kt } from "../../kit/board/words";
import { NumberBox, SumLine } from "./parts";
import type { BoardProps } from "./types";

/** Koda's sum, a take-away to test it with, and what the child thinks. */
export const CheckBoard: React.FC<BoardProps> = (props) => {
  const { question, work, live, move } = props;
  const { b, claim } = question;
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-3xl border-4 border-sky-200 bg-sky-50 p-3 dark:border-sky-800 dark:bg-sky-950/40">
        <SumLine question={question}><span>{claim}</span></SumLine>
        <span className="flex items-center justify-center gap-3 text-4xl font-extrabold tabular-nums text-ink">
          <span>{claim}</span><span>−</span><span>{b}</span><span>=</span><NumberBox {...props} box="left" />
        </span>
      </div>
      <div className="flex gap-2" role="group" aria-label={tx("isRight")}>
        {([true, false] as const).map((yes) => {
          const Icon = yes ? Check : X;
          return (
            <Press key={String(yes)} name={yes ? "agree-yes" : "agree-no"} pressed={work.agrees === yes} disabled={!live} onClick={() => move((w) => ({ ...w, agrees: yes }))}
              className={`flex flex-1 items-center justify-center gap-2 border-4 px-2 text-lg font-bold text-ink ${work.agrees === yes ? "border-violet-600 bg-violet-100 dark:bg-violet-950" : "border-line bg-surface"}`}>
              <Icon size={22} strokeWidth={3} aria-hidden="true" />{kt(yes ? "right" : "notRight")}
            </Press>
          );
        })}
      </div>
    </div>
  );
};
