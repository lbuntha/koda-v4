import React from "react";
import { DragPiece, Press, QUIET } from "../../kit/early";
import { bundle, pick, place, type Piece, type Place } from "../internal/add";
import { tx } from "../internal/i18n";
import { Pile } from "./blocks";
import type { BoardProps } from "./types";

const PLACES: Place[] = ["tens", "ones"];
const nameOf = ({ side, kind, count }: Piece) => (side === "new" ? tx("newTen") : tx(kind, { count }));

/** Two numbers in blocks on a mat with a column for tens and one for ones. Ten loose ones can become a new ten. */
export const MatBoard: React.FC<BoardProps> = ({ question, work, live, solved, move, shaking }) => {
  const { a, b, look, id, mode } = question;
  const { pieces, picked } = work;
  const exchanging = mode === "exchange";
  const waiting = pieces.filter((p) => p.at === "waiting");

  const draw = (piece: Piece) => {
    const lying = piece.side === "new" && piece.at === "waiting";
    const pile = <Pile piece={piece} look={look} flight={exchanging ? id : undefined} lying={lying} narrow={piece.at === "waiting"} />;
    // In the exchange only the new ten moves: the rest is already where it belongs.
    if (exchanging && piece.side !== "new") return <span key={piece.id} role="img" aria-label={nameOf(piece)} className="block p-1">{pile}</span>;
    return (
      <DragPiece key={`${piece.id}-${piece.at}`} name={piece.id} flight={`${id}-${piece.id}`} label={nameOf(piece)} disabled={!live} picked={picked === piece.id}
        onPick={() => move((w) => pick(w, piece.id))} onDrop={(to) => move((w) => place(w, piece.id, to as Place))}
        className="grid min-h-12 min-w-12 place-items-center !rounded-xl p-1.5">
        {pile}
      </DragPiece>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <div className="flex items-stretch gap-2">
        <span className="flex shrink-0 flex-col justify-around text-3xl font-extrabold tabular-nums text-ink"><span>{a}</span><span>+{b}</span></span>
        <div className={`grid min-w-0 flex-1 grid-cols-2 overflow-hidden rounded-3xl border-4 bg-sky-50 dark:bg-sky-950/40 ${solved ? "border-emerald-500" : "border-sky-200 dark:border-sky-800"}`}>
          {PLACES.map((column) => (
            <div key={column} data-drop={column} data-early={`column-${column}`} className={`relative flex min-h-44 flex-col gap-1 ${column === "ones" ? "border-l-2 border-dashed border-sky-300 dark:border-sky-700" : ""}`}>
              {/* The whole column can be tapped, under whatever is in it. */}
              <button type="button" aria-label={tx("putIn", { place: tx(`column.${column}`) })} disabled={!live || !picked} onClick={() => move((w) => place(w, w.picked, column))}
                className={`absolute inset-0 touch-manipulation focus:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-violet-600 ${live && picked ? "bg-violet-500/15" : ""}`} />
              <b className="relative py-1 text-center text-base text-body pointer-events-none">{tx(`column.${column}`)}</b>
              <span className="pointer-events-none relative flex flex-1 flex-wrap content-center items-center justify-center gap-1 px-1 pb-2 [&>button]:pointer-events-auto">
                {pieces.filter((p) => p.at === column).map(draw)}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line px-2 py-1" role="group" aria-label={tx("tray")}>
        {waiting.length > 0 ? waiting.map(draw) : exchanging && !pieces.some((p) => p.side === "new") ? (
          <Press name="bundle" onClick={() => move(bundle, "tooFew")} disabled={!live} shaking={shaking} className={`w-full px-4 py-2 text-lg font-bold ${QUIET}`}>{tx("bundle")}</Press>
        ) : null}
      </div>
    </div>
  );
};
