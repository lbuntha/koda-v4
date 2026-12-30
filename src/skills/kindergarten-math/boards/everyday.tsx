import React from "react";
import { Picture } from "../../kit/early/Picture";
import { FRUIT } from "../internal/tapEveryday";
import { Meadow, Numeral, times } from "./parts";
import { words } from "../internal/say";
import { valueOf, type Scene } from "./types";

/** One picture, one square, so a taller column is always more. */
export const FruitGraph: Scene = ({ art: { items } }) => (
  <Meadow>
    <div className="flex items-end gap-3 border-b-4 border-indigo-950 px-3">
      {FRUIT.map((fruit, i) => (
        <span key={fruit} className="flex flex-col gap-0.5">{times(Number(items[i]), (k) => <span key={k} className="grid size-9 place-items-center rounded-md bg-white"><Picture name={fruit} className="size-8 object-contain" /></span>)}</span>
      ))}
    </div>
    {/* Small and in its own frame: a name for the column, not one more to count. */}
    <div className="mt-2 flex gap-3 px-3">{FRUIT.map((fruit) => <span key={fruit} className="grid w-9 place-items-center rounded-full bg-indigo-950 py-1"><Picture name={fruit} className="size-5 object-contain" /></span>)}</div>
  </Meadow>
);

/** A pencil `n` blocks long, and the blocks laid under it so far. */
export const PencilRuler: React.FC<{ n: number; laid: number }> = ({ n, laid }) => (
  <div className="grid w-full grid-cols-10 gap-y-1">
    <span className="flex h-8 items-stretch" style={{ gridColumn: `1 / span ${n}` }} aria-hidden="true">
      <span className="w-3 rounded-l-md bg-pink-400" />
      <span className="flex-1 bg-violet-600" />
      <span className="w-6 bg-orange-200 [clip-path:polygon(0_0,100%_50%,0_100%)]" />
    </span>
    <span className="col-start-1 row-start-2 grid grid-cols-10" style={{ gridColumn: "1 / -1" }}>
      {times(10, (i) => <span key={i} className="aspect-square">{i < laid && <span className="block size-full rounded border-2 border-white bg-sky-600" />}</span>)}
    </span>
  </div>
);
export const PencilAndBlocks: Scene = ({ art }) => <Meadow><PencilRuler n={art.n} laid={art.n} /></Meadow>;

/** The heavy side goes down. */
export const Seesaw: Scene = ({ art: { items: [left, right, down] } }) => (
  <Meadow className="h-44">
    <div className="relative h-full w-full">
      <div className="absolute inset-x-4 bottom-10 flex h-3 items-end justify-between rounded-full bg-[#a4562c]" style={{ rotate: down === "left" ? "-13deg" : "13deg" }}>
        {[left, right].map((name) => <Picture key={name} name={name} className="mb-3 size-16 object-contain" />)}
      </div>
      <span className="absolute bottom-0 left-1/2 h-11 w-14 -translate-x-1/2 bg-violet-600 [clip-path:polygon(50%_0,100%_100%,0_100%)]" />
    </div>
  </Meadow>
);

/** Each one, and the cups of water that fill it. */
export const CupsThatFill: Scene = ({ art: { items } }) => (
  <Meadow>
    {[0, 2].map((i) => (
      <div key={i} className="flex w-full items-center gap-2">
        <Picture name={items[i]} className="size-14 object-contain" />
        <span className="text-2xl font-bold" aria-hidden="true">=</span>
        {times(Number(items[i + 1]), (k) => <Picture key={k} name="cup" className="size-8 object-contain" />)}
      </div>
    ))}
  </Meadow>
);

export const HourClock: Scene = ({ art: { n }, answer }) => (
  <Meadow>
    <svg viewBox="0 0 200 200" className="size-44" aria-hidden="true">
      <circle cx="100" cy="100" r="94" fill="#fff" stroke="#6d28d9" strokeWidth="9" />
      {times(12, (i) => {
        const a = ((i + 1) * Math.PI) / 6, here = Boolean(answer) && i + 1 === n;
        return <text key={i} x={100 + 72 * Math.sin(a)} y={100 - 72 * Math.cos(a)} dy="0.36em" textAnchor="middle" fontSize={here ? 28 : 21} fontWeight="700" fill={here ? "#059669" : "#1e1b4b"}>{i + 1}</text>;
      })}
      <path d="M100 100V44" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" />
      <path d="M100 100V60" stroke="#e11d48" strokeWidth="11" strokeLinecap="round" transform={`rotate(${n * 30} 100 100)`} />
      <circle cx="100" cy="100" r="8" fill="#1e1b4b" />
    </svg>
    {answer && <p className="text-2xl font-bold">{words.oclock.replace("{n}", valueOf(answer))}</p>}
  </Meadow>
);

export const PriceTag: React.FC<{ toy: string; price: number }> = ({ toy, price }) => (
  <span className="flex items-center gap-4">
    <Picture name={toy} className="size-24 object-contain" />
    <span className="flex items-center rounded-2xl bg-white p-2 shadow"><Picture name="counter" className="size-8" /><Numeral value={String(price)} size={56} /></span>
  </span>
);
export const ToyForSale: Scene = ({ art }) => <Meadow><PriceTag toy={art.items[0]} price={art.n} /></Meadow>;
