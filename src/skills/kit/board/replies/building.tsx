import React from "react";
import { Minus, Plus, RotateCw } from "lucide-react";
import { Press, QUIET } from "../../early";
import { Picture } from "../../early/Picture";
import { ArrayArt, Frame, Group } from "../art";
import { Pile, PlaceBlock, type Power } from "../art/blocks";
import { Bottle, CupArt, Note } from "../art/measures";
import { GridArt } from "../art/shapes";
import { MOVES } from "../answers";
import { grouped } from "../question";
import { kt } from "../words";
import { Box, edge, Say, span, Stepper, TRAY } from "./parts";
import type { ReplyProps } from "./types";

/** By how many zeros each is worth. */
const PLACES = ["ones", "tens", "hundreds", "thousands"] as const;
const MAKE = ["", "makeTen", "makeHundred", "makeThousand"] as const, OPEN = ["", "openTen", "openHundred", "openThousand"] as const;
const SMALL = `text-sm font-bold leading-tight ${QUIET}`, SMALLER = SMALL.replace("text-sm", "text-xs tracking-tight");

/** Thousands, hundreds, tens and ones on a mat. Ten of one kind can become one of the next, and back. */
export const BlockMat: React.FC<ReplyProps<"blocks">> = ({ reply: { goal, start, take, n }, made, live, solved, move }) => {
  // A column that is never used is not drawn.
  const width = start.length, four = width === 4, first = start[0] || made.list[0] || n >= 10 ** (width - 1) || (take?.[0] ?? 0) ? 0 : 1;
  const places = span(width).slice(first), powerOf = (p: number) => (width - 1 - p) as Power;
  return (
    <div className="grid w-full gap-1.5" style={{ gridTemplateColumns: places.map((p) => (four ? "1fr" : p === 0 ? "1.25fr" : p === 1 ? "1.1fr" : "1fr")).join(" ") }}>
      {places.map((p) => {
        const power = powerOf(p), count = made.list[p], name = kt(`place.${PLACES[power]}`), taken = made.list[p + width];
        const pile = <Pile power={power} count={count} narrow={four} unit={four ? (power === 3 ? 2.3 : power === 2 ? 2.9 : 3.3) : power === 2 ? (count > 4 ? 2.9 : 3.6) : count > 12 ? 3.4 : 4.2} />;
        return (
          <div key={p} className={`flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border-4 bg-sky-50 p-1.5 dark:bg-sky-950/40 ${edge(solved)}`} data-place={PLACES[power]} data-count={count}>
            <span className={`font-bold text-ink ${four ? "text-sm tracking-tight" : "text-base"}`}>{name}</span>
            {goal === "take" ? (
              <button type="button" data-early={`take-${p}`} aria-label={kt("takeOne", { place: name })} onClick={() => move(MOVES.take(p))} disabled={!live || !count}
                className="grid min-h-28 w-full touch-manipulation place-items-center rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600">{pile}</button>
            ) : <span className="grid min-h-28 w-full place-items-center">{pile}</span>}
            {goal === "build" && <Stepper upright name={`add-${p}`} label={name} live={live} less={() => move(MOVES.by(p, -1, 12))} more={() => move(MOVES.by(p, 1, 12))} />}
            {goal !== "build" && p > 0 && (goal !== "take") && <Press name={`trade-${p}`} onClick={() => move(MOVES.trade(p))} disabled={!live || count < 10} className={`w-full px-0.5 ${four ? SMALLER : SMALL}`}>{kt(MAKE[power + 1])}</Press>}
            {(goal === "take" || goal === "other") && p < width - 1 && <Press name={`open-${p}`} onClick={() => move(MOVES.open(p))} disabled={!live || !count} className={`w-full px-0.5 ${four ? SMALLER : SMALL}`}>{kt(OPEN[power])}</Press>}
            {goal === "take" && (
              <button type="button" data-early={`back-${p}`} aria-label={kt("putBackOne", { place: name, n: taken })} onClick={() => move(MOVES.putBack(p))} disabled={!live || !taken}
                className="mt-auto flex min-h-12 w-full touch-manipulation items-center justify-center gap-1 rounded-xl border-2 border-dashed border-rose-500 text-lg font-extrabold tabular-nums text-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600">
                <Minus size={16} strokeWidth={4} aria-hidden="true" />{taken}<span className="scale-75"><PlaceBlock power={power} unit={[5, 3, 2.6, 2][power]} /></span>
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
      <div className="flex min-h-16 flex-wrap content-center justify-center gap-0.5 rounded-2xl bg-slate-100 p-2 dark:bg-white/10" role="img" aria-label={kt("leftToShare", { n: left })} data-left={left}>
        {span(left).map((i) => <Picture key={i} name={name} className={`${things > 20 ? "size-6" : "size-8"} object-contain`} />)}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {made.list.map((count, i) => (
          <span key={i} className={`flex min-w-[5.2rem] flex-col items-center rounded-2xl border-4 bg-surface ${edge(solved)}`}>
            <button type="button" data-early={`plate-${i}`} aria-label={kt("putOneIn", { n: i + 1, count })} onClick={() => move(MOVES.deal(i, things))} disabled={!live}
              className="grid min-h-16 w-full touch-manipulation place-items-center rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600">
              {count ? <Group name={name} count={count} small /> : <Plus size={24} strokeWidth={3} className="text-violet-600 dark:text-violet-300" aria-hidden="true" />}
            </button>
            <button type="button" data-early={`plate-less-${i}`} aria-label={kt("takeOneFrom", { n: i + 1 })} onClick={() => move(MOVES.by(i, -1, things))} disabled={!live || !count}
              className="grid min-h-8 w-full touch-manipulation place-items-center rounded-b-xl border-t border-line text-ink disabled:opacity-25"><Minus size={16} strokeWidth={3} aria-hidden="true" /></button>
          </span>
        ))}
        {!plates && <Press name="new-group" onClick={() => move(MOVES.newGroup(10))} disabled={!live || !left || !made.list[made.list.length - 1]} className={`flex min-w-20 flex-col items-center justify-center px-2 ${SMALL}`}><Plus size={22} strokeWidth={3} aria-hidden="true" />{kt("newGroup")}</Press>}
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
        <Press name="turn" onClick={() => move(MOVES.swap)} disabled={!live} className="flex items-center gap-2 bg-violet-700 px-5 text-base font-bold text-white disabled:opacity-40"><RotateCw size={22} aria-hidden="true" />{kt("turnIt")}</Press>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-base font-bold text-ink">
          <span className="flex items-center gap-2">{kt("rows")}<Stepper name="rows" label={kt("rows")} live={live} less={() => move(MOVES.by(0, -1, 12, 1))} more={() => move(MOVES.by(0, 1, goal === "same" ? 12 : 6, 1))} /></span>
          <span className="flex items-center gap-2">{kt("inRow")}<Stepper name="cols" label={kt("inRow")} live={live} less={() => move(MOVES.by(1, -1, 12, 1))} more={() => move(MOVES.by(1, 1, goal === "same" ? 12 : 10, 1))} /></span>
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
        <Press name="one-less" label={kt("putBack")} onClick={() => move(MOVES.by(0, -1, 10))} disabled={!live || !moved} className={`px-4 text-base font-bold ${QUIET}`}>{kt("putBack")}</Press>
        <Press name="one-more" onClick={() => move(MOVES.by(0, 1, plus ? Math.min(b, 10 - a) : a))} disabled={!live} className="bg-violet-700 px-5 text-base font-bold text-white disabled:opacity-40">{kt(plus ? "moveOver" : "takeOff")}</Press>
      </div>
      {!plus && <p className="text-base font-bold text-ink" aria-live="polite">{kt("takenSoFar", { n: moved })}</p>}
    </div>
  );
};

/** Pour cups until the bottle is full, and keep count. */
export const Fill: React.FC<ReplyProps<"fill">> = ({ reply: { cups, litres }, made, live, solved, move }) => (
  <div className="flex w-full flex-col items-center gap-2">
    <div className={`${TRAY} ${edge(solved)} flex items-end justify-center gap-4`}><Bottle share={made.list[0] / cups} litres={litres} /><span className="grid grid-cols-3 gap-1">{span(made.list[0]).map((i) => <CupArt key={i} className="size-7 opacity-60" />)}</span></div>
    <Press name="pour" onClick={() => move(MOVES.by(0, 1, cups))} disabled={!live} className="flex items-center gap-2 bg-violet-700 px-5 text-base font-bold text-white disabled:opacity-40"><CupArt className="size-7" />{kt("pour")}</Press>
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
      <Press name="pair" onClick={() => move(MOVES.by(0, 1, Math.floor(n / 2)))} disabled={!live} className="bg-violet-700 px-5 text-base font-bold text-white disabled:opacity-40">{kt("makePair")}</Press>
      <Say made={made} live={live} solved={solved} move={move} options={[{ value: 0, words: kt("even") }, { value: 1, words: kt("odd") }]} />
    </div>
  );
};

/** Make an amount from notes. */
export const Pay: React.FC<ReplyProps<"pay">> = ({ reply: { from, want, ways }, made, live, solved, move }) => {
  const named = (n: number) => kt("riel", { n: grouped(n) });
  return (
    <div className="flex w-full flex-col gap-3">
      {made.found?.map((way, at) => <div key={at} className="flex flex-wrap items-center justify-center gap-1 rounded-2xl bg-slate-100 p-2 dark:bg-white/10" data-testid="first-way"><span className="text-sm font-bold text-ink">{kt("oneWay")}</span>{ways > 2 ? <span className="text-lg font-bold tabular-nums text-ink">{way.map(grouped).join(" + ")}</span> : way.map((v, i) => <span key={i} className="scale-90"><Note value={v} /></span>)}</div>)}
      <div className={`${TRAY} ${edge(solved)} flex min-h-24 flex-wrap items-center justify-center gap-2`}>
        {made.list.map((value, i) => <button key={i} type="button" data-early={`paid-${i}`} aria-label={kt("takeBack", { n: named(value) })} onClick={() => move(MOVES.pickUp(i))} disabled={!live} className="touch-manipulation rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600"><Note value={value} /></button>)}
        {solved && <span className="text-2xl font-extrabold tabular-nums text-ink">= {named(want)}</span>}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {from.map((value) => <Press key={value} name={`money-${value}`} label={named(value)} onClick={() => move(MOVES.putDown(value))} disabled={!live} className="grid place-items-center disabled:opacity-60"><Note value={value} /></Press>)}
      </div>
    </div>
  );
};

/** Deal the blocks out evenly, the biggest first. What will not share is opened. */
export const Deal: React.FC<ReplyProps<"deal">> = ({ reply: { start, by, rest }, made, live, solved, move }) => {
  const width = start.length, first = start.findIndex(Boolean), places = span(width).slice(first), powerOf = (p: number) => (width - 1 - p) as Power;
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="grid w-full gap-1.5" style={{ gridTemplateColumns: `repeat(${places.length}, minmax(0, 1fr))` }}>
        {places.map((p) => {
          const power = powerOf(p), count = made.list[p], name = kt(`place.${PLACES[power]}`);
          return (
            <div key={p} className={`flex min-w-0 flex-col items-center gap-1 rounded-2xl border-4 bg-sky-50 p-1 dark:bg-sky-950/40 ${edge(solved)}`} data-place={PLACES[power]} data-count={count}>
              <span className="text-base font-bold text-ink">{name}</span>
              <span className="grid min-h-20 w-full place-items-center"><Pile power={power} count={count} unit={power === 2 ? (count > 4 ? 2.4 : 3) : count > 15 ? 2.6 : 3.4} /></span>
              <Press name={`deal-${p}`} label={`${name}: ${kt("toEach")}`} onClick={() => move(MOVES.dealOut(p, by))} disabled={!live || count < by} className="mt-auto w-full bg-violet-700 px-1 text-sm font-bold leading-tight text-white disabled:opacity-35">{kt("toEach")}</Press>
              {p < width - 1 && <Press name={`open-${p}`} onClick={() => move(MOVES.open(p))} disabled={!live || !count} className={`w-full px-1 ${SMALL}`}>{kt(OPEN[power])}</Press>}
            </div>
          );
        })}
      </div>
      <div className="grid w-full gap-1.5" style={{ gridTemplateColumns: `repeat(${by > 4 ? 3 : by}, minmax(0, 1fr))` }}>
        {span(by).map((i) => <span key={i} className="flex min-h-12 items-end justify-center gap-1.5 rounded-xl border-2 border-dashed border-violet-500 bg-surface p-1" data-tray="">{places.map((p) => made.list[p + width] > 0 && <Pile key={p} power={powerOf(p)} count={made.list[p + width]} unit={1.7} />)}</span>)}
      </div>
      <p className="flex flex-wrap items-center justify-center gap-2 text-2xl font-extrabold tabular-nums text-ink">{grouped(start.reduce((sum, v) => sum * 10 + v, 0))} ÷ {by} =<Box at={0} made={made} live={live} solved={solved} move={move} small />{rest && <><span className="text-lg">{kt("leftOver")}</span><Box at={1} made={made} live={live} solved={solved} move={move} small /></>}</p>
    </div>
  );
};
