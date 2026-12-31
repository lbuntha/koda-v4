import React from "react";
import { Minus, Plus, RotateCw } from "lucide-react";
import { Press, QUIET } from "../../kit/early";
import { Picture } from "../../kit/early/Picture";
import { ArrayArt, Frame, Group } from "../boards/art";
import { Pile, PlaceBlock } from "../boards/art/blocks";
import { Bottle, CupArt, Note } from "../boards/art/measures";
import { GridArt } from "../boards/art/shapes";
import { MOVES } from "../internal/answers";
import { grouped } from "../internal/question";
import { tx } from "../internal/i18n";
import { edge, Say, span, Stepper, TRAY } from "./parts";
import type { ReplyProps } from "./types";

const PLACES = ["hundreds", "tens", "ones"] as const;
const SMALL = `text-sm font-bold leading-tight ${QUIET}`;

/** Hundreds, tens and ones on a mat. Ten of one kind can become one of the next, and back. */
export const BlockMat: React.FC<ReplyProps<"blocks">> = ({ reply: { goal, start, take, n }, made, live, solved, move }) => {
  // A column that is never used is not drawn.
  const first = start[0] || made.list[0] || n >= 100 || (take?.[0] ?? 0) ? 0 : 1;
  const places = ([0, 1, 2] as const).slice(first);
  return (
    <div className="grid w-full gap-1.5" style={{ gridTemplateColumns: places.map((p) => (p === 0 ? "1.25fr" : p === 1 ? "1.1fr" : "1fr")).join(" ") }}>
      {places.map((p) => {
        const count = made.list[p], name = tx(`place.${PLACES[p]}`), taken = made.list[p + 3];
        const pile = <Pile place={p} count={count} unit={p === 0 ? (count > 4 ? 2.9 : 3.6) : count > 12 ? 3.4 : 4.2} />;
        return (
          <div key={p} className={`flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border-4 bg-sky-50 p-1.5 dark:bg-sky-950/40 ${edge(solved)}`} data-place={PLACES[p]} data-count={count}>
            <span className="text-base font-bold text-ink">{name}</span>
            {goal === "take" ? (
              <button type="button" data-early={`take-${p}`} aria-label={tx("takeOne", { place: name })} onClick={() => move(MOVES.take(p))} disabled={!live || !count}
                className="grid min-h-28 w-full touch-manipulation place-items-center rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600">{pile}</button>
            ) : <span className="grid min-h-28 w-full place-items-center">{pile}</span>}
            {goal === "build" && <Stepper upright name={`add-${p}`} label={name} live={live} less={() => move(MOVES.by(p, -1, 12))} more={() => move(MOVES.by(p, 1, 12))} />}
            {goal !== "build" && p > 0 && (goal !== "take") && <Press name={`trade-${p}`} onClick={() => move(MOVES.trade(p))} disabled={!live || count < 10} className={`w-full px-1 ${SMALL}`}>{tx(p === 2 ? "makeTen" : "makeHundred")}</Press>}
            {(goal === "take" || goal === "other") && p < 2 && <Press name={`open-${p}`} onClick={() => move(MOVES.open(p))} disabled={!live || !count} className={`w-full px-1 ${SMALL}`}>{tx(p === 0 ? "openHundred" : "openTen")}</Press>}
            {goal === "take" && (
              <button type="button" data-early={`back-${p}`} aria-label={tx("putBackOne", { place: name, n: taken })} onClick={() => move(MOVES.putBack(p))} disabled={!live || !taken}
                className="mt-auto flex min-h-12 w-full touch-manipulation items-center justify-center gap-1 rounded-xl border-2 border-dashed border-rose-500 text-lg font-extrabold tabular-nums text-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600">
                <Minus size={16} strokeWidth={4} aria-hidden="true" />{taken}<span className="scale-75"><PlaceBlock place={p} unit={p === 2 ? 5 : p === 1 ? 3 : 2.6} /></span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};

/** Deal things out. With no plates named, a new group can always be started. */
export const Share: React.FC<ReplyProps<"share">> = ({ reply: { name, things, plates }, made, live, solved, move }) => {
  const left = things - made.list.reduce((a, b) => a + b, 0);
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex min-h-16 flex-wrap content-center justify-center gap-0.5 rounded-2xl bg-slate-100 p-2 dark:bg-white/10" role="img" aria-label={tx("leftToShare", { n: left })} data-left={left}>
        {span(left).map((i) => <Picture key={i} name={name} className={`${things > 20 ? "size-6" : "size-8"} object-contain`} />)}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {made.list.map((count, i) => (
          <span key={i} className={`flex min-w-[5.2rem] flex-col items-center rounded-2xl border-4 bg-surface ${edge(solved)}`}>
            <button type="button" data-early={`plate-${i}`} aria-label={tx("putOneIn", { n: i + 1, count })} onClick={() => move(MOVES.deal(i, things))} disabled={!live}
              className="grid min-h-16 w-full touch-manipulation place-items-center rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600">
              {count ? <Group name={name} count={count} small /> : <Plus size={24} strokeWidth={3} className="text-violet-600 dark:text-violet-300" aria-hidden="true" />}
            </button>
            <button type="button" data-early={`plate-less-${i}`} aria-label={tx("takeOneFrom", { n: i + 1 })} onClick={() => move(MOVES.by(i, -1, things))} disabled={!live || !count}
              className="grid min-h-8 w-full touch-manipulation place-items-center rounded-b-xl border-t border-line text-ink disabled:opacity-25"><Minus size={16} strokeWidth={3} aria-hidden="true" /></button>
          </span>
        ))}
        {!plates && <Press name="new-group" onClick={() => move(MOVES.newGroup(10))} disabled={!live || !left || !made.list[made.list.length - 1]} className={`flex min-w-20 flex-col items-center justify-center px-2 ${SMALL}`}><Plus size={22} strokeWidth={3} aria-hidden="true" />{tx("newGroup")}</Press>}
      </div>
    </div>
  );
};

/** Rows and columns to make, turn, or make again another way. */
export const MakeArray: React.FC<ReplyProps<"array">> = ({ reply: { name, goal, begin }, made, live, solved, move }) => {
  const [rows, cols] = made.list;
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className={`${TRAY} ${edge(solved)} grid min-h-40 place-items-center overflow-hidden`}>{name ? <ArrayArt name={name} rows={rows} cols={cols} /> : <GridArt cols={cols} rows={rows} />}</div>
      {goal === "turn" ? (
        <Press name="turn" onClick={() => move(MOVES.swap)} disabled={!live} className="flex items-center gap-2 bg-violet-700 px-5 text-base font-bold text-white disabled:opacity-40"><RotateCw size={22} aria-hidden="true" />{tx("turnIt")}</Press>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-base font-bold text-ink">
          <span className="flex items-center gap-2">{tx("rows")}<Stepper name="rows" label={tx("rows")} live={live} less={() => move(MOVES.by(0, -1, 12, 1))} more={() => move(MOVES.by(0, 1, goal === "same" ? 12 : 6, 1))} /></span>
          <span className="flex items-center gap-2">{tx("inRow")}<Stepper name="cols" label={tx("inRow")} live={live} less={() => move(MOVES.by(1, -1, 12, 1))} more={() => move(MOVES.by(1, 1, goal === "same" ? 12 : 10, 1))} /></span>
        </div>
      )}
      {goal === "same" && <span className="sr-only">{begin.join(" × ")}</span>}
    </div>
  );
};

/** Two ten frames. Counters go over to fill the first, or are taken off. */
export const Frames: React.FC<ReplyProps<"frames">> = ({ reply: { a, b, op }, made, live, solved, move }) => {
  const moved = made.list[0], plus = op === "+", left = a - moved;
  const one = plus ? span(10).map((i) => (i < a ? 1 : i < a + moved ? 2 : 0)) : span(10).map((i) => (i < Math.min(10, left) ? 1 : 0));
  const two = plus ? span(10).map((i) => (i < b - moved ? 2 : 0)) : span(10).map((i) => (i < left - 10 ? 1 : 0));
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <p className="text-3xl font-extrabold tabular-nums text-ink">{a} {op} {b}</p>
      <div className={`${TRAY} ${edge(solved)} flex flex-wrap justify-center gap-3`}><Frame dots={one} /><Frame dots={two} /></div>
      <div className="flex gap-2">
        <Press name="one-less" label={tx("putBack")} onClick={() => move(MOVES.by(0, -1, 10))} disabled={!live || !moved} className={`px-4 text-base font-bold ${QUIET}`}>{tx("putBack")}</Press>
        <Press name="one-more" onClick={() => move(MOVES.by(0, 1, plus ? Math.min(b, 10 - a) : a))} disabled={!live} className="bg-violet-700 px-5 text-base font-bold text-white disabled:opacity-40">{tx(plus ? "moveOver" : "takeOff")}</Press>
      </div>
      {!plus && <p className="text-base font-bold text-ink" aria-live="polite">{tx("takenSoFar", { n: moved })}</p>}
    </div>
  );
};

/** Pour cups until the bottle is full, and keep count. */
export const Fill: React.FC<ReplyProps<"fill">> = ({ reply: { cups, litres }, made, live, solved, move }) => (
  <div className="flex w-full flex-col items-center gap-2">
    <div className={`${TRAY} ${edge(solved)} flex items-end justify-center gap-4`}><Bottle share={made.list[0] / cups} litres={litres} /><span className="grid grid-cols-3 gap-1">{span(made.list[0]).map((i) => <CupArt key={i} className="size-7 opacity-60" />)}</span></div>
    <Press name="pour" onClick={() => move(MOVES.by(0, 1, cups))} disabled={!live} className="flex items-center gap-2 bg-violet-700 px-5 text-base font-bold text-white disabled:opacity-40"><CupArt className="size-7" />{tx("pour")}</Press>
  </div>
);

/** Put things in pairs, then say what is left over. */
export const Pairs: React.FC<ReplyProps<"pairs">> = ({ reply: { name, n }, made, live, solved, move }) => {
  const pairs = made.list[0], loose = n - pairs * 2, look = <Picture name={name} className={`${n > 14 ? "size-7" : "size-9"} object-contain`} />;
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className={`${TRAY} ${edge(solved)} flex min-h-32 flex-wrap content-center items-center justify-center gap-2`} data-pairs={pairs}>
        {span(pairs).map((i) => <span key={`p${i}`} className="flex rounded-2xl border-2 border-violet-600 bg-white p-0.5">{look}{look}</span>)}
        {span(loose).map((i) => <span key={i}>{look}</span>)}
      </div>
      <Press name="pair" onClick={() => move(MOVES.by(0, 1, Math.floor(n / 2)))} disabled={!live} className="bg-violet-700 px-5 text-base font-bold text-white disabled:opacity-40">{tx("makePair")}</Press>
      <Say made={made} live={live} solved={solved} move={move} options={[{ value: 0, words: tx("even") }, { value: 1, words: tx("odd") }]} />
    </div>
  );
};

/** Make an amount from notes. */
export const Pay: React.FC<ReplyProps<"pay">> = ({ reply: { from, want }, made, live, solved, move }) => {
  const named = (n: number) => tx("riel", { n: grouped(n) });
  return (
    <div className="flex w-full flex-col gap-3">
      {made.first && <div className="flex flex-wrap items-center justify-center gap-1 rounded-2xl bg-slate-100 p-2 dark:bg-white/10" data-testid="first-way"><span className="text-sm font-bold text-ink">{tx("oneWay")}</span>{made.first.map((v, i) => <span key={i} className="scale-90"><Note value={v} /></span>)}</div>}
      <div className={`${TRAY} ${edge(solved)} flex min-h-24 flex-wrap items-center justify-center gap-2`}>
        {made.list.map((value, i) => <button key={i} type="button" data-early={`paid-${i}`} aria-label={tx("takeBack", { n: named(value) })} onClick={() => move(MOVES.pickUp(i))} disabled={!live} className="touch-manipulation rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600"><Note value={value} /></button>)}
        {solved && <span className="text-2xl font-extrabold tabular-nums text-ink">= {named(want)}</span>}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {from.map((value) => <Press key={value} name={`money-${value}`} label={named(value)} onClick={() => move(MOVES.putDown(value))} disabled={!live} className="grid place-items-center disabled:opacity-60"><Note value={value} /></Press>)}
      </div>
    </div>
  );
};
