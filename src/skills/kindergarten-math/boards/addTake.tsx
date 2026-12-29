import React from "react";
import { motion } from "motion/react";
import { useMotionOK } from "../../kit";
import { Picture } from "../../kit/early/Picture";
import { Meadow, Numeral, times } from "./parts";
import { valueOf, type Scene } from "./types";

const Sum: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="text-2xl font-bold tabular-nums">{children}</p>;

/** Things in rows of five. From `gone` on they are pale: they left, and can still be seen. */
const Group: React.FC<{ thing: string; count: number; gone?: number }> = ({ thing, count, gone = count }) => (
  <span className="grid grid-cols-5 gap-1">
    {times(count, (i) => <Picture key={i} name={thing} className={`size-11 object-contain ${i >= gone ? "opacity-25 grayscale" : ""}`} />)}
  </span>
);

/** Two groups swim into one pond, and can still be told apart. */
const twoGroups = (first: string, second: string): Scene => ({ art: { n, m }, answer }) => {
  const motionOK = useMotionOK();
  const close = Boolean(answer) && motionOK;
  const side = (thing: string, count: number, from: number) => (
    <motion.span className="flex w-[46%] flex-wrap justify-center" initial={false} animate={{ x: close ? from : 0 }}>
      {times(count, (i) => <Picture key={i} name={thing} className="size-11 object-contain" />)}
    </motion.span>
  );
  return (
    <Meadow>
      <div className="flex w-full items-center justify-between">{side(first, n, 10)}{side(second, m, -10)}</div>
      {answer && <Sum>{n} + {m} = {n + m}</Sum>}
    </Meadow>
  );
};
export const DuckPond = twoGroups("duck", "duck");
export const TwoFruits = twoGroups("apple", "orange");

/** The first group is only a number, so the child has to start from it. */
export const CountOn: Scene = ({ art: { n, m }, answer }) => (
  <Meadow>
    <div className="flex items-center gap-3">
      <span className="rounded-2xl bg-white p-1 shadow"><Numeral value={String(n)} size={72} /></span>
      {times(m, (i) => (
        <span key={i} className="grid justify-items-center">
          <Picture name="star" className="size-11" />
          <span className={`text-lg font-bold tabular-nums ${answer ? "" : "invisible"}`}>{n + i + 1}</span>
        </span>
      ))}
    </div>
  </Meadow>
);

export const EmptyPlate: Scene = ({ art: { n }, answer }) => (
  <Meadow>
    <div className="flex w-full items-center justify-around">
      {[n, 0].map((count, i) => (
        <span key={i} className="relative grid size-32 place-items-center">
          <Picture name="plate" className="absolute inset-0 size-full" />
          <span className="relative flex w-24 flex-wrap justify-center">{times(count, (k) => <Picture key={k} name="apple" className="size-8" />)}</span>
        </span>
      ))}
    </div>
    {answer && <Sum>{n} + 0 = {n}</Sum>}
  </Meadow>
);

/** The same balls and blocks, seen from the other side. */
export const TurnAround: Scene = ({ art: { n, m }, answer }) => (
  <Meadow>
    <Sum>{n} + {m}</Sum>
    <motion.span className="flex" initial={false} animate={{ rotate: answer ? 180 : 0 }} transition={{ duration: 0.5 }}>
      {times(n + m, (i) => <Picture key={i} name={i < n ? "sphere-red" : "sphere-blue"} className="size-8" />)}
    </motion.span>
    <Sum>{valueOf(answer, "? + ?")}</Sum>
  </Meadow>
);

export const StoryPicture: Scene = ({ art: { n, m, items: [thing, kind] }, answer }) => (
  <Meadow>
    <Group thing={thing} count={kind === "join" && answer ? n + m : n} gone={kind === "take" && answer ? n - m : undefined} />
    {answer && <Sum>{n} {kind === "join" ? "+" : "−"} {m} = {kind === "join" ? n + m : n - m}</Sum>}
  </Meadow>
);

/** The ones that left stay as pale shapes, so what went and what is left are both there. */
const takenFrom = (thing: string): Scene => ({ art: { n, m }, answer }) => (
  <Meadow>
    <Group thing={thing} count={n} gone={n - m} />
    {answer && <Sum>{n} − {m} = {n - m}</Sum>}
  </Meadow>
);
export const ApplesTaken = takenFrom("apple");
export const DucksGone = takenFrom("duck");

/** Six stones ending at the first number; the frog hops back along them. */
export const HopBack: Scene = ({ art: { n, m }, answer }) => {
  const animate = useMotionOK();
  return (
    <Meadow>
      <Sum>{n} − {m} = {valueOf(answer)}</Sum>
      <div className="grid w-full grid-cols-6">
        <motion.span className="col-start-6" initial={false} animate={{ x: answer ? `${-100 * m}%` : "0%" }} transition={{ duration: animate ? 0.2 * m : 0 }}>
          <Picture name="frog" className="w-full" />
        </motion.span>
      </div>
      <div className="grid w-full grid-cols-6 gap-1">
        {times(6, (i) => <span key={i} className={`grid aspect-square place-items-center rounded-full text-xl font-bold ${answer && i === 5 - m ? "bg-emerald-600 text-white" : "bg-white"}`}>{n - 5 + i}</span>)}
      </div>
    </Meadow>
  );
};

export const HowManyWent: Scene = ({ art: { n, m }, answer }) => (
  <Meadow>
    <div className="flex w-full items-center justify-around gap-2">
      <span className="rounded-2xl bg-white p-1 shadow"><Numeral value={String(n)} size={64} /></span>
      <Group thing="duck" count={answer ? n : n - m} gone={n - m} />
    </div>
    {answer && <Sum>{n} − {m} = {n - m}</Sum>}
  </Meadow>
);

export const BeforeAfter: Scene = ({ art: { n, m, items: [sign] }, answer }) => (
  <Meadow>
    <div className="flex w-full items-center justify-between gap-1">
      {[n, sign === "+" ? n + m : n - m].map((count, i) => (
        <span key={i} className="contents">
          {i === 1 && <span className="text-3xl font-bold" aria-hidden="true">→</span>}
          <span className="flex min-h-24 w-[42%] flex-wrap content-center justify-center rounded-2xl bg-white/80 p-1">
            {times(count, (k) => <Picture key={k} name="frog" className="size-9 object-contain" />)}
          </span>
        </span>
      ))}
    </div>
    {answer && <Sum>{n} {sign} {m} = {sign === "+" ? n + m : n - m}</Sum>}
  </Meadow>
);
