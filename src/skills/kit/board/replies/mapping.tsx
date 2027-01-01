import React from "react";
import { MoveRight } from "lucide-react";
import { MOVES } from "../answers";
import { placed, StreetMap, WorldMap } from "../maps";
import { Picture } from "../../early/Picture";
import { kt, useSaid } from "../words";
import type { ReplyProps } from "./types";

const span = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Walk along the streets, one crossing at a time. Tapping a crossing already passed goes back to it. */
export const Route: React.FC<ReplyProps<"route">> = ({ reply, made, live, solved, move }) => {
  const { plan, start, end, via } = reply, { cols, rows } = plan, here = made.list[made.list.length - 1] ?? start;
  const stops = [start, ...(via === undefined ? [] : [via]), end].map((at) => plan.places.find((p) => p.at === at)?.name);
  return (
    <div className="flex w-full flex-col gap-2">
      <p className="flex items-center justify-center gap-2" aria-hidden="true">{stops.map((name, i) => <React.Fragment key={i}>{i > 0 && <MoveRight size={24} strokeWidth={3} className="text-violet-700 dark:text-violet-300" />}{name && <Picture name={name} className="size-11 object-contain" />}</React.Fragment>)}</p>
      <StreetMap plan={plan} path={[start, ...made.list]} done={solved}>
        {span(cols * rows).map((n) => (
          <button key={n} type="button" data-early={`node-${n}`} aria-label={kt("crossing", { row: Math.floor(n / cols) + 1, n: (n % cols) + 1 })} aria-pressed={n === start || made.list.includes(n)} disabled={!live} onClick={() => move(MOVES.walk(reply, n))}
            className="absolute grid touch-manipulation place-items-center rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" style={{ left: `${((n % cols) / cols) * 100}%`, top: `${(Math.floor(n / cols) / rows) * 100}%`, width: `${100 / cols}%`, height: `${100 / rows}%` }}>
            {n === here && !solved && <span className="size-[88%] rounded-full border-[5px] border-violet-600" />}
          </button>
        ))}
      </StreetMap>
      <p className="text-center text-lg font-bold text-ink">{kt("blocksSoFar", { n: made.list.length })}</p>
    </div>
  );
};

/** Tap one of the places on a real map. */
export const Pins: React.FC<ReplyProps<"pin">> = ({ reply: { map, pins, find, halves, labels }, made, live, solved, move }) => {
  const said = useSaid();
  return (
    <div className="flex w-full flex-col gap-2">
      <p className="text-balance text-center text-xl font-bold leading-snug text-ink">{said(find)}</p>
      <WorldMap map={map} halves={halves} labels={labels}>
        {pins.map((spot, i) => {
          const [x, y] = placed(map, spot), on = made.list[0] === i;
          return <button key={i} type="button" data-early={`pin-${i}`} aria-label={"ABCDEF"[i]} aria-pressed={on} disabled={!live} onClick={() => move(MOVES.set(i))} className="absolute grid size-12 -translate-x-1/2 -translate-y-1/2 touch-manipulation place-items-center rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" style={{ left: `${x}%`, top: `${y}%` }}>
            <span className={`grid size-9 place-items-center rounded-full border-[3px] text-lg font-extrabold ${on ? (solved ? "border-emerald-700 bg-emerald-600 text-white" : "border-violet-900 bg-violet-700 text-white") : "border-violet-700 bg-white text-violet-900"}`}>{"ABCDEF"[i]}</span>
          </button>;
        })}
      </WorldMap>
    </div>
  );
};
