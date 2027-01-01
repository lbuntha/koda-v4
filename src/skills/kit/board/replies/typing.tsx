import React from "react";
import { Press, QUIET } from "../../early";
import { Dial } from "../art/measures";
import { NumberLine } from "../art/lines";
import { cellsOf, MOVES } from "../answers";
import { kt, useSaid } from "../words";
import { Fraction, Maths, piecesIn } from "../maths";
import { Box, Say, span, TRAY, edge } from "./parts";
import type { ReplyProps } from "./types";

/** Lines of maths with boxes in them. */
export const Write: React.FC<ReplyProps<"write">> = ({ reply, made, live, solved, move }) => {
  let at = -1;
  const said = useSaid(), next = () => { at += 1; return <Box at={at} made={made} live={live} solved={solved} move={move} small={small} khmer={reply.khmer} comma={comma && !reply.single} />; };
  const comma = reply.comma ?? /\d,\d/.test(reply.lines.join(" "));
  const longest = Math.max(...reply.lines.map((l) => l.length + (l.split("□").length - 1) * 3));
  const small = longest > 14 || reply.lines.some((l) => l.includes("⁄")) || reply.lines.length > 3, size = longest > 20 ? "text-xl" : longest > 14 ? "text-2xl" : "text-3xl";
  return (
    <div className="flex w-full flex-col items-center gap-3">
      {reply.lines.map((line, i) => (
        <p key={i} className={`flex flex-wrap items-center justify-center gap-y-1 whitespace-pre font-extrabold tabular-nums text-ink ${size}`} data-line="">
          {reply.labels?.[i] && <span className="pr-2 text-lg"><Maths text={said(reply.labels[i])} /></span>}
          {piecesIn(line).map((p, j) => <React.Fragment key={j}>{"box" in p ? next() : "top" in p ? <Fraction top={p.top === "□" ? next() : p.top} under={p.under === "□" ? next() : p.under} /> : p.text}</React.Fragment>)}
          {reply.unit && i === reply.lines.length - 1 && <span className="pl-2">{reply.unit}</span>}
        </p>
      ))}
      {reply.verdict !== undefined && <Say made={made} live={live} solved={solved} move={move} options={[{ value: 1, words: kt("right") }, { value: 0, words: kt("notRight") }]} />}
    </div>
  );
};

const NAMES = ["ones", "tens", "hundreds", "thousands"];
/** A sum in columns, with a little box over each column. */
export const Column: React.FC<ReplyProps<"column">> = ({ reply, made, live, solved, move }) => {
  const { a, b, op } = reply, cells = cellsOf(reply), tops = cells.some((c) => c.top);
  const width = Math.max(...cells.map((c) => c.place + 1), String(a).length, String(b).length), places = span(width).reverse();
  const digit = (n: number, p: number) => String(n)[String(n).length - 1 - p] ?? "";
  const box = (top: boolean, p: number) => {
    const at = cells.findIndex((c) => c.top === top && c.place === p);
    return at < 0 ? <span key={p} className="min-w-14" /> : <span key={p} className="grid min-w-14 place-items-center"><Box at={at} made={made} live={live} solved={solved} move={move} small={top} label={kt(top ? "topBox" : "digitBox", { place: kt(`place.${NAMES[p]}`) })} /></span>;
  };
  const row = (n: number) => places.map((p) => <span key={p} className="grid min-w-14 place-items-center">{digit(n, p)}</span>);
  return (
    <div className="mx-auto flex w-fit items-stretch gap-2 rounded-3xl border-4 border-sky-200 bg-sky-50 px-4 py-2 dark:border-sky-800 dark:bg-sky-950/40">
      <span className="flex flex-col justify-end pb-[5.6rem] text-4xl font-extrabold text-ink">{op}</span>
      <div className="flex flex-col gap-1 text-4xl font-extrabold tabular-nums text-ink">
        {tops && <span className="flex">{places.map((p) => box(true, p))}</span>}
        <span className="flex">{row(a)}</span>
        <span className="flex border-b-4 border-ink pb-1">{row(b)}</span>
        <span className="flex pt-1">{places.map((p) => box(false, p))}</span>
      </div>
    </div>
  );
};

/** Guess first; the pointer moves only then. A guess is never wrong. */
export const Guess: React.FC<ReplyProps<"guess">> = ({ reply, made, live, solved, move }) => (
  <div className="flex w-full flex-col items-center gap-2">
    <Dial kg={made.held >= 0 ? reply.kg : undefined} max={reply.max} />
    {made.held < 0 ? (
      <div className="grid w-full grid-cols-3 gap-2">
        {reply.options.map((kg, i) => <Press key={kg} name={`guess-${i}`} onClick={() => move(MOVES.say(i))} disabled={!live} className={`text-xl font-bold tabular-nums ${QUIET}`}>{kg} kg</Press>)}
      </div>
    ) : (
      <p className="flex items-center gap-3 text-xl font-bold text-ink"><span>{kt("myGuess", { n: reply.options[made.held] })}</span><Box at={0} made={made} live={live} solved={solved} move={move} small /> kg</p>
    )}
  </div>
);

/** Jump along the line, as many times as it helps, then write the number. */
export const Hop: React.FC<ReplyProps<"hop">> = ({ reply, made, live, solved, move }) => {
  const { start, from, to, hop, line } = reply, [before, after] = line.split("□"), here = start + made.list[0] * hop;
  const room = Math.floor((hop > 0 ? to - start : start - from) / Math.abs(hop));
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className={`${TRAY} ${edge(solved)}`}><NumberLine from={from} to={to} by={Math.abs(hop)} named={[start]} flag={here} hops={{ start, hop, count: made.list[0] }} /></div>
      <div className="flex gap-2">
        <Press name="hop-less" label={kt("hopBack")} onClick={() => move(MOVES.by(0, -1, room))} disabled={!live || !made.list[0]} className={`px-4 text-base font-bold ${QUIET}`}>{kt("hopBack")}</Press>
        <Press name="hop" label={kt("hop", { n: Math.abs(hop) })} onClick={() => move(MOVES.by(0, 1, room))} disabled={!live} className="bg-violet-700 px-5 text-base font-bold text-white disabled:opacity-40">{kt("hop", { n: Math.abs(hop) })}</Press>
      </div>
      <p className="flex items-center whitespace-pre text-3xl font-extrabold tabular-nums text-ink">{before}<Box at={0} made={made} live={live} solved={solved} move={move} />{after}</p>
    </div>
  );
};
