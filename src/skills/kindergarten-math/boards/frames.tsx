import React from "react";
import { Picture } from "../../kit/early/Picture";
import type { Art } from "../internal/draft";
import { Frames, Meadow, times } from "./parts";
import { valueOf, type Scene } from "./types";

/** The market stall: a striped roof over the crates. */
export const Stall: React.FC<{ narrow?: boolean; children: React.ReactNode }> = ({ narrow, children }) => (
  <div className="w-full overflow-hidden rounded-2xl bg-sky-100 pb-2 text-indigo-950">
    <div className="mb-2 flex">
      {times(11, (i) => <span key={i} className={`h-5 flex-1 rounded-b-xl border-b-4 ${i % 2 ? "border-rose-200 bg-white" : "border-rose-600 bg-rose-400"}`} />)}
    </div>
    <div className={`relative mx-auto ${narrow ? "w-3/5" : "w-11/12"}`}>{children}</div>
  </div>
);

const Sum: React.FC<{ children: React.ReactNode }> = ({ children }) => <div className="mt-1 text-center text-2xl font-bold tabular-nums">{children}</div>;

/** A crate with gaps. Found, the missing ones drop in and the sum is written under them. */
const crateOf = (name: string): Scene => ({ art: { n, m }, answer }) => (
  <Stall>
    <Frames capacity={m} picture={(i) => (i < n || answer ? name : null)} newFrom={n} />
    {answer && <Sum>{n} + {m - n} = {m}</Sum>}
  </Stall>
);
export const AppleCrate = crateOf("apple");
export const MangoCrate = crateOf("mango");
export const StarCrates = crateOf("star");

/** One more drops in, or one goes. */
const changeBy = (d: 1 | -1): Scene => ({ art: { n }, answer }) => (
  <Stall narrow>
    <Frames capacity={10} picture={(i) => (i < n + (answer ? d : 0) ? "apple" : null)} newFrom={n} />
    {answer && <Sum>{n} {d > 0 ? "+" : "−"} 1 = {n + d}</Sum>}
  </Stall>
);
export const OneMore = changeBy(1);
export const OneLess = changeBy(-1);

export const HiddenMangoes: Scene = ({ art: { n }, answer }) => (
  <Stall>
    <div className="relative">
      <Frames capacity={10} picture={(i) => (i < n || answer ? "mango" : null)} newFrom={n} />
      {!answer && (
        <div className="absolute bottom-3 right-2 grid place-items-center rounded-lg bg-violet-700 text-2xl font-bold text-white"
          style={{ width: `calc(${(10 - n) * 20}% - ${(10 - n) * 2.4 + 4}px)`, height: "39%" }}>?</div>
      )}
    </div>
    <Sum>{n} + {valueOf(answer)} = 10</Sum>
  </Stall>
);

/** Two colours in one box: the parts and the whole in one look. */
export const TwoColours: Scene = ({ art: { n, m }, answer }) => (
  <Stall>
    <Frames capacity={m} picture={(i) => (i < n ? "sphere-red" : "cube-blue")} />
    {answer && <Sum>{n} + {m - n} = {m}</Sum>}
  </Stall>
);

/** Two frames, the first one full: a teen number is ten and some more. */
export const TenAndMore: Scene = ({ art: { n }, answer }) => (
  <Stall>
    <Frames capacity={20} picture={(i) => (i < n ? "star" : null)} />
    {answer && <Sum>10 + {n - 10} = {n}</Sum>}
  </Stall>
);

export const TwoParts: Scene = ({ answer }) => (
  <Meadow>
    <div className="flex items-center gap-2 text-3xl font-bold"><Picture name="sphere-red" className="size-10" />+<Picture name="cube-blue" className="size-10" /></div>
    <div className="text-3xl font-bold">{valueOf(answer, "? + ?")} = 10</div>
  </Meadow>
);

export const GroupBox: React.FC<{ art: Extract<Art, { kind: "group" }> }> = ({ art }) => (
  <div className="w-[94%]"><Frames capacity={art.capacity} picture={(i) => (i < art.count ? art.name : null)} small /></div>
);
