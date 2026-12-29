import React from "react";
import { Undo2 } from "lucide-react";
import { addOne, addTen, model, openTen, packTen, takeOne, takeTen, valueOf } from "../internal/tens";
import { tx } from "../internal/i18n";
import { CheckButton, Press, QUIET } from "./buttons";
import { BigNumber, FullTen, Model, One, Sum } from "./models";
import type { BoardProps } from "./types";

const TOOL = `flex flex-1 items-center justify-center gap-2 px-2 py-2 text-base font-bold ${QUIET}`;

/** Build a number: add tens and ones, trade ten loose ones for a full ten, or open one again. */
export const PackBoard: React.FC<BoardProps> = ({ question, work, live, shaking, solved, move, undo, check }) => {
  const { mode, n, look, id } = question;
  const { first } = work;
  const filling = mode === "fill";
  // Trading, or finding the second way: the amount stays the same, so nothing is added.
  const trading = mode === "trade" || Boolean(first);
  const inTray = filling ? work.loose.slice(0, 10) : [];
  const outside = filling ? { ...work, loose: work.loose.slice(10) } : work;
  const empty = valueOf(work) === 0 && !filling;
  const tool = { disabled: !live, shaking };
  const ten = <span className="block w-14 shrink-0"><FullTen look={look} ids={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]} /></span>;
  const sum = mode === "fill" ? `${question.start} + ${10 - (question.start ?? 0)} = 10` : first ? `${first[0] * 10} + ${first[1]} = ${work.tens.length * 10} + ${work.loose.length}` : undefined;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      {!filling && mode !== "trade" && (
        <div className="flex min-h-14 items-center justify-center gap-5">
          <BigNumber n={n} />
          {first && (
            <span className="block w-28 rounded-2xl border-2 border-emerald-600 p-1.5" role="img" aria-label={tx("firstWay", { tens: tx("tens", { count: first[0] }), ones: tx("ones", { count: first[1] }) })}>
              <Model look={look} work={model(...first)} />
            </span>
          )}
        </div>
      )}
      <div data-early="board" role="group" aria-label={tx("board")}
        className={`relative flex min-h-44 flex-col justify-center gap-3 rounded-3xl border-4 bg-sky-50 p-3 dark:bg-sky-950/40 ${solved ? "border-emerald-500" : "border-sky-200 dark:border-sky-800"}`}>
        {filling && <span className="mx-auto block w-full max-w-xs"><FullTen ids={inTray} look={look} flight={id} /></span>}
        {empty && <p className="text-center text-base font-semibold text-body">{tx("empty")}</p>}
        <Model work={outside} look={look} flight={id}
          onTen={(at) => move((w) => (trading ? openTen(w, at) : takeTen(w, at)))}
          tenLabel={tx(trading ? "openTen" : "takeTen")}
          onLoose={live && !trading ? (piece) => move((w) => takeOne(w, piece)) : undefined} />
        <Sum n={n} text={sum} shown={solved} />
      </div>
      <div className="flex gap-2">
        {!trading && !filling && <Press name="ten" onClick={() => move(addTen)} {...tool} className={TOOL}>{ten}{tx("addTen")}</Press>}
        {!trading && (
          <Press name="one" onClick={() => move(addOne)} {...tool} className={TOOL}>
            <One look={look} className={look === "plants" ? "size-10 shrink-0" : "h-10 w-2.5 shrink-0"} />{tx("addOne")}
          </Press>
        )}
        {(trading || (!filling && work.loose.length >= 10)) && (
          <Press name="pack" onClick={() => move(packTen, "notTen")} {...tool} className={TOOL}>{ten}{tx("packTen")}</Press>
        )}
      </div>
      <div className="flex gap-2">
        <Press name="undo" label={tx("undo")} onClick={() => undo?.()} {...tool} disabled={!live || !undo} className={`grid w-14 place-items-center ${QUIET}`}><Undo2 size={24} aria-hidden="true" /></Press>
        <CheckButton onClick={check} disabled={!live || empty} shaking={shaking} />
      </div>
    </div>
  );
};
