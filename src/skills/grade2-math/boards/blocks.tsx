import React from "react";
import { motion } from "motion/react";
import { SPRING, useMotionOK } from "../../kit";
import type { Look, Piece } from "../internal/add";

/** The first number is one colour and the second another, so a new ten shows it was made from both. */
const PAINT: Record<Look, { a: string; b: string }> = {
  blocks: { a: "from-sky-300 via-sky-500 to-sky-700 border-sky-800", b: "from-violet-300 via-violet-500 to-violet-700 border-violet-800" },
  beads: { a: "from-rose-300 via-rose-500 to-rose-700 border-rose-800", b: "from-cyan-300 via-cyan-500 to-cyan-700 border-cyan-800" },
};

/** One block or bead. With a `flight` it glides when it joins a ten. */
const Unit: React.FC<{ look: Look; side: "a" | "b"; flight?: string; className?: string }> = ({ look, side, flight, className = "" }) => {
  const motionOK = useMotionOK();
  return (
    <motion.span layoutId={motionOK ? flight : undefined} transition={SPRING.settle}
      className={`relative block aspect-square border bg-gradient-to-br ${look === "beads" ? "rounded-full" : "rounded-[22%]"} ${PAINT[look][side]} ${className}`}>
      <span className="absolute left-[18%] top-[14%] block h-[26%] w-[34%] rounded-full bg-white/70" />
    </motion.span>
  );
};

/** Ten in a row, joined: a rod of blocks or a string of beads. `sides` says which number each came from. */
const Ten: React.FC<{ look: Look; sides: ("a" | "b")[]; flights?: string[]; lying?: boolean }> = ({ look, sides, flights, lying }) => (
  <span data-ten className={`relative flex ${lying ? "flex-row" : "flex-col"} ${look === "beads" ? "" : "rounded-[3px] outline outline-1 outline-slate-900/30"}`}>
    {look === "beads" && <span className={`absolute rounded-full bg-slate-500 ${lying ? "inset-x-[-4px] top-1/2 h-0.5 -translate-y-1/2" : "inset-y-[-4px] left-1/2 w-0.5 -translate-x-1/2"}`} />}
    {sides.map((side, i) => <Unit key={i} look={look} side={side} flight={flights?.[i]} className={lying ? "w-5" : "w-[9px]"} />)}
  </span>
);

/** One pile: the tens of a number, its loose ones, or the new ten. */
export const Pile: React.FC<{ piece: Piece; look: Look; flight?: string; lying?: boolean; narrow?: boolean }> = ({ piece, look, flight, lying, narrow }) => {
  const { side, kind, count, units } = piece;
  const flights = flight ? units.map((id) => `${flight}-${id}`) : undefined;
  if (side === "new") return <Ten look={look} sides={units.map((id) => (id.startsWith("a") ? "a" : "b"))} flights={flights} lying={lying} />;
  if (kind === "tens") return <span className="flex gap-[3px]">{Array.from({ length: count }, (_, i) => <Ten key={i} look={look} sides={Array(10).fill(side)} />)}</span>;
  return (
    <span className="grid w-max gap-[3px]" style={{ gridTemplateColumns: `repeat(${Math.min(count, narrow ? 3 : 5)}, auto)` }}>
      {units.map((id, i) => <Unit key={id} look={look} side={side} flight={flights?.[i]} className="w-5" />)}
    </span>
  );
};
