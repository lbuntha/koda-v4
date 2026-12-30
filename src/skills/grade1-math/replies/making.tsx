import React from "react";
import { Delete, Minus, Plus } from "lucide-react";
import { MatchedRow, GraphRow } from "../boards/art";
import { ClockArt, Note } from "../boards/art/measures";
import { CheckButton, Press, QUIET } from "../boards/buttons";
import { KodaFace } from "../../../components/KodaFace";
import { useKodaAvatar } from "../../../lib/useKodaAvatar";
import { PatternRow } from "../../kit/early/PatternRow";
import { Picture } from "../../kit/early/Picture";
import { MOVES, ready, startOf } from "../internal/answers";
import { tx } from "../internal/i18n";
import type { ReplyProps } from "./types";

const span = (n: number) => Array.from({ length: n }, (_, i) => i);
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
const edge = (solved: boolean) => (solved ? "border-emerald-500" : "border-sky-200 dark:border-sky-800");
const TRAY = "rounded-3xl border-4 bg-sky-50 p-3 dark:bg-sky-950/40";

/** An equation with a box to type in. */
export const TypeIt: React.FC<ReplyProps<"type">> = ({ reply, made, live, shaking, solved, move, check }) => {
  const [before, after] = reply.sum.split("□");
  const size = reply.sum.length > 14 ? "text-2xl" : reply.sum.length > 8 ? "text-3xl" : "text-4xl";
  const key = (digit: string) => <Press key={digit} name={`key-${digit}`} onClick={() => move(MOVES.digit(digit))} disabled={!live} className={`text-2xl font-bold tabular-nums ${QUIET}`}>{digit}</Press>;
  return (
    <div className="flex flex-col gap-3">
      <p className={`flex items-center justify-center whitespace-pre font-extrabold tabular-nums text-ink ${size}`} data-testid="sum">
        {before}<span aria-label={made.text || tx("nothing")} className={`grid h-14 min-w-16 place-items-center rounded-2xl border-4 bg-surface px-2 ${solved ? "border-emerald-500" : "border-violet-600"}`}>{made.text}</span>{after}
      </p>
      <div className="grid grid-cols-6 gap-2">
        {DIGITS.slice(0, 5).map(key)}
        <Press name="key-back" label={tx("rubOut")} onClick={() => move(MOVES.rubOut)} disabled={!live} className={`grid place-items-center ${QUIET}`}><Delete size={24} aria-hidden="true" /></Press>
        {DIGITS.slice(5).map(key)}
      </div>
      <div className="flex"><CheckButton onClick={check} disabled={!live || !ready(reply, made)} shaking={shaking} /></div>
    </div>
  );
};

/** Put things in the tray, or take them out. */
export const Build: React.FC<ReplyProps<"build">> = ({ reply, made, live, shaking, solved, move, check }) => {
  const { name, beside = [], sum, take } = reply;
  return (
    <div className="flex flex-col gap-3">
      {beside.map((row, i) => (
        <React.Fragment key={i}>
          {i > 0 && <Plus className="mx-auto -my-2 text-ink" size={24} strokeWidth={4} aria-hidden="true" />}
          <div className="rounded-3xl bg-slate-100 px-4 py-2 dark:bg-white/10"><MatchedRow {...row} /></div>
        </React.Fragment>
      ))}
      {beside.length > 1 && <span className="-my-2 text-center text-4xl font-extrabold text-ink">=</span>}
      <div className={`${TRAY} ${edge(solved)} grid min-h-20 grid-cols-10 content-start gap-1`} data-count={made.count}>
        {span(made.count).map((i) => (
          <button key={i} type="button" data-early={`thing-${i}`} aria-label={tx("takeOut")} onClick={() => move(MOVES.count(-1))} disabled={!live}
            className={`${beside.length ? "" : "col-span-2 min-h-12"} touch-manipulation rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600`}>
            <Picture name={name} className={`object-contain ${beside.length ? "aspect-square w-full" : "mx-auto size-12"}`} />
          </button>
        ))}
      </div>
      <p className="min-h-9 text-center text-3xl font-extrabold tabular-nums text-ink">{solved ? sum : ""}</p>
      <div className="flex gap-2">
        {!take && beside.length > 0 && <Press name="less" label={tx("takeOut")} onClick={() => move(MOVES.count(-1))} disabled={!live} className={`grid w-12 shrink-0 place-items-center ${QUIET}`}><Minus size={26} strokeWidth={3} aria-hidden="true" /></Press>}
        <Press name="add" label={tx(take ? "putBack" : "addOne")} onClick={() => move(MOVES.count(1))} disabled={!live} className={`flex shrink-0 items-center justify-center gap-1 whitespace-nowrap px-3 text-base font-bold ${QUIET}`}>
          <Plus size={24} strokeWidth={3} aria-hidden="true" />{tx(take ? "putBack" : "addOne")}
        </Press>
        <CheckButton onClick={check} disabled={!live} shaking={shaking} />
      </div>
    </div>
  );
};

const Card: React.FC<{ value: number }> = ({ value }) => <span className="grid h-14 w-12 place-items-center rounded-xl border-2 border-violet-600 bg-white text-3xl font-extrabold text-slate-900">{value}</span>;
/** Make an amount from notes, or a number from two cards. */
export const Pay: React.FC<ReplyProps<"pay">> = ({ reply, made, live, shaking, solved, move, check }) => {
  const { from, look, count, want } = reply, Piece = look === "notes" ? Note : Card;
  const total = made.list.reduce((a, b) => a + b, 0);
  const named = (n: number) => (look === "notes" ? tx("riel", { n: n.toLocaleString("en-US") }) : String(n));
  return (
    <div className="flex flex-col gap-3">
      {made.first && (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-slate-100 p-2 dark:bg-white/10" data-testid="first-way">
          <span className="text-sm font-bold text-ink">{tx("oneWay")}</span>{made.first.map((v, i) => <Piece key={i} value={v} />)}
        </div>
      )}
      <div className={`${TRAY} ${edge(solved)} flex min-h-24 flex-wrap items-center justify-center gap-2`}>
        {made.list.map((value, i) => (
          <React.Fragment key={i}>
            {i > 0 && look === "cards" && <Plus size={22} strokeWidth={4} className="text-ink" aria-hidden="true" />}
            <button type="button" data-early={`paid-${i}`} aria-label={tx("takeBack", { n: named(value) })} onClick={() => move(MOVES.pickUp(i))} disabled={!live} className="touch-manipulation rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600"><Piece value={value} /></button>
          </React.Fragment>
        ))}
        {/* The total is the child's to work out until it is done. */}
        {solved && <span className="text-2xl font-extrabold tabular-nums text-ink">= {look === "notes" ? named(want) : total}</span>}
      </div>
      <div className={look === "notes" ? "flex flex-wrap justify-center gap-3" : "grid grid-cols-5 gap-2"}>
        {from.map((value) => (
          <Press key={value} name={`money-${value}`} label={named(value)} onClick={() => move(MOVES.putDown(value, count ?? 10))} disabled={!live} className="grid place-items-center disabled:opacity-60"><Piece value={value} /></Press>
        ))}
      </div>
      <div className="flex"><CheckButton onClick={check} disabled={!live || !ready(reply, made)} shaking={shaking} /></div>
    </div>
  );
};

/** Move the hands: they turn together, as on a real clock. */
export const SetClock: React.FC<ReplyProps<"clock">> = ({ made, live, shaking, solved, move, check }) => {
  const button = (name: string, minutes: number) => (
    <Press name={name} label={tx(name)} onClick={() => move(MOVES.minutes(minutes))} disabled={!live} className={`px-2 text-base font-bold ${QUIET}`}>{tx(name)}</Press>
  );
  return (
    <div className="flex flex-col gap-3">
      <div className={`mx-auto rounded-full border-4 p-1 ${solved ? "border-emerald-500" : "border-transparent"}`}><ClockArt minutes={made.count} className="size-52" /></div>
      <div className="grid grid-cols-3 gap-2">{button("hourBack", -60)}{button("hour", 60)}{button("half", 30)}</div>
      <div className="flex"><CheckButton onClick={check} disabled={!live} shaking={shaking} /></div>
    </div>
  );
};

/** A picture graph to fill, one row at a time. */
export const MakeGraph: React.FC<ReplyProps<"graph">> = ({ reply: { names }, made, live, shaking, solved, move, check }) => (
  <div className="flex flex-col gap-3">
    <div className={`${TRAY} ${edge(solved)} flex flex-col gap-2`}>
      {names.map((name, i) => (
        <div key={name} className="flex items-center gap-1.5">
          <Picture name={name} className="size-10 shrink-0 object-contain" />
          <div className="min-w-0 flex-1 [&_img]:size-6 sm:[&_img]:size-8">{made.list[i] > 0
            ? <GraphRow row={{ name, count: made.list[i] }} />
            : <span className="flex min-h-10 items-center border-l-4 border-slate-500 pl-2" data-bar={0}><span className="h-9 flex-1 rounded-lg border-2 border-dashed border-violet-600 dark:border-violet-400" /></span>}</div>
          <Press name={`less-${i}`} label={tx("takeOut")} onClick={() => move(MOVES.bar(i, -1))} disabled={!live} className={`grid w-12 shrink-0 place-items-center ${QUIET}`}><Minus size={22} strokeWidth={3} aria-hidden="true" /></Press>
          <Press name={`more-${i}`} label={tx("addOne")} onClick={() => move(MOVES.bar(i, 1))} disabled={!live} className={`grid w-12 shrink-0 place-items-center ${QUIET}`}><Plus size={22} strokeWidth={3} aria-hidden="true" /></Press>
        </div>
      ))}
    </div>
    <div className="flex"><CheckButton onClick={check} disabled={!live} shaking={shaking} /></div>
  </div>
);

/** Keep a pattern going: each tap puts a picture in the next empty place. */
export const KeepGoing: React.FC<ReplyProps<"pattern">> = ({ reply: { row, beat, from, want }, reply, made, live, shaking, solved, move, check }) => (
  <div className="flex flex-col gap-3">
    <div className={`${TRAY} ${edge(solved)}`} data-made={made.list.length}>
      <PatternRow places={[...row, ...want.map((_, i) => from[made.list[i]] ?? null)]} beat={beat} mine={row.length} />
    </div>
    <div className="flex justify-center gap-2">
      {from.map((name, i) => (
        <Press key={name} name={`put-${i}`} label={tx("addOne")} onClick={() => move(MOVES.putDown(i, want.length))} disabled={!live || made.list.length === want.length} className={`grid min-w-20 place-items-center p-1 ${QUIET}`}>
          <Picture name={name} className="size-14 object-contain" />
        </Press>
      ))}
      <Press name="put-back" label={tx("rubOut")} onClick={() => move(MOVES.pickUp(made.list.length - 1))} disabled={!live || made.list.length === 0} className={`grid w-14 place-items-center ${QUIET}`}><Delete size={26} aria-hidden="true" /></Press>
    </div>
    <div className="flex"><CheckButton onClick={check} disabled={!live || !ready(reply, made)} shaking={shaking} /></div>
  </div>
);

/** Koda got one wrong. The child picks it out, then puts the right one there. */
export const FixIt: React.FC<ReplyProps<"fix">> = ({ reply: { beat, from }, reply, made, live, shaking, solved, move, check }) => {
  const avatar = useKodaAvatar();
  return (
  <div className="flex flex-col gap-3">
    <div className={`${TRAY} ${edge(solved)} relative mt-6 pt-7`} data-picked={made.held}>
      {/* Whose work this is. */}
      <span className="absolute -top-7 left-4 grid size-14 place-items-center rounded-full border-4 border-sky-200 bg-surface dark:border-sky-800"><KodaFace avatar={avatar} size={42} /></span>
      <PatternRow places={made.list.map((i) => from[i])} beat={beat}
        pick={{ picked: made.held, onPick: (at) => move(MOVES.single(at, startOf(reply).list)), disabled: !live, label: (n) => tx("spot", { n }) }} />
    </div>
    {/* They wake up once a place is picked out, so the order of the two steps is plain. */}
    <div className="flex justify-center gap-2">
      {from.map((name, i) => (
        <Press key={name} name={`put-${i}`} label={tx("addOne")} onClick={() => move(MOVES.swap(i))} disabled={!live || made.held < 0} className={`grid min-w-20 place-items-center p-1 ${QUIET}`}>
          <Picture name={name} className="size-14 object-contain" />
        </Press>
      ))}
    </div>
    <div className="flex"><CheckButton onClick={check} disabled={!live || !ready(reply, made)} shaking={shaking} /></div>
  </div>
  );
};
