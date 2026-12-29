import React from "react";
import { motion } from "motion/react";
import { SPRING } from "../../kit";
import { PaintDrop } from "../../kit/early/art";
import { SquarePicture } from "../../kit/early/Picture";
import type { Art, Look } from "./questions";

export const isWide = (art: Art): boolean => art.kind === "mix";
export const WideArt: React.FC<{ art: Art; answer?: Art }> = ({ art, answer }) => art.kind !== "mix" ? null : (
  <span className="flex items-center justify-center gap-2 text-3xl font-black text-violet-600">
    <PaintDrop paint={art.paints[0]} size={76} /><span aria-hidden="true">+</span><PaintDrop paint={art.paints[1]} size={76} /><span aria-hidden="true">=</span>
    {answer ? <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={SPRING.settle}><AnyArt art={answer} size={76} /></motion.span> : <span className="grid h-[68px] w-[68px] place-items-center rounded-3xl border-4 border-dashed border-violet-500" />}
  </span>
);
export const AnyArt: React.FC<{ art: Art; size: number | string }> = ({ art, size }) =>
  art.kind === "paint" ? <PaintDrop paint={art.paint} size={size} /> : art.kind === "picture" ? <SquarePicture name={art.name} size={size} /> : <WideArt art={art} />;
export const BinArt: React.FC<{ look: Look }> = ({ look }) => (
  <span className="absolute inset-0 flex justify-center rounded-3xl border-4 border-line bg-surface pt-[6%]"><SquarePicture name={look.name} size="52%" /></span>
);
