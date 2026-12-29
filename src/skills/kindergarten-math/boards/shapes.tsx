import React from "react";
import { Picture } from "../../kit/early/Picture";
import type { Art, CutShape, Whole } from "../internal/draft";
import { Meadow } from "./parts";
import type { Scene } from "./types";

const RED = "#f43f5e", BLUE = "#3b82f6", EDGE = "#1e1b4b";
const line = { stroke: EDGE, strokeWidth: 2.5, strokeLinejoin: "round" as const };

/** The two pieces of each shape, drawn where they belong in a 100 × 100 square. */
const PIECES: Record<Whole, [React.ReactNode, React.ReactNode]> = {
  square: [<path key="a" d="M15 15H85L15 85Z" />, <path key="b" d="M85 15V85H15Z" />],
  rectangle: [<path key="a" d="M5 28H50V73H5Z" />, <path key="b" d="M50 28H95V73H50Z" />],
  circle: [<path key="a" d="M50 12A38 38 0 0 0 50 88Z" />, <path key="b" d="M50 12A38 38 0 0 1 50 88Z" />],
  house: [<path key="a" d="M50 8L88 44H12Z" />, <path key="b" d="M22 44H78V92H22Z" />],
};
/** Which way the pieces move apart. */
const APART: Record<Whole, [number, number]> = { square: [7, 7], rectangle: [6, 0], circle: [9, 0], house: [0, 6] };

const Shape: React.FC<{ of: Whole; apart?: boolean; plain?: boolean; size: number | string }> = ({ of, apart, plain, size }) => {
  const [x, y] = apart ? APART[of] : [0, 0];
  return (
    <svg viewBox="-10 -10 120 120" style={{ width: size, height: size }} aria-hidden="true" {...line}>
      <g fill={plain ? "#8b5cf6" : RED} stroke={plain ? "#8b5cf6" : EDGE} style={{ transform: `translate(${-x}px, ${-y}px)`, transition: "transform .4s" }}>{PIECES[of][0]}</g>
      <g fill={plain ? "#8b5cf6" : BLUE} stroke={plain ? "#8b5cf6" : EDGE} style={{ transform: `translate(${x}px, ${y}px)`, transition: "transform .4s" }}>{PIECES[of][1]}</g>
    </svg>
  );
};
export const PiecesArt: React.FC<{ art: Extract<Art, { kind: "pieces" }>; size: number | string }> = ({ art, size }) => <Shape of={art.of} apart size={size} />;

/** A plain shape; found, it shows the two pieces it is made of. */
export const WholeShape: Scene = ({ art, answer }) => <Meadow><Shape of={art.items[0] as Whole} plain={!answer} size={130} /></Meadow>;

const OUTLINE: Record<CutShape, { left: number; width: number; path: string }> = {
  square: { left: 12, width: 76, path: "M12 12H88V88H12Z" },
  rectangle: { left: 4, width: 92, path: "M4 26H96V74H4Z" },
  circle: { left: 10, width: 80, path: "M50 10A40 40 0 1 1 50 90A40 40 0 1 1 50 10Z" },
};
/** One shape in two colours, cut `at` a share of its width. */
export const CutArt: React.FC<{ art: Extract<Art, { kind: "cut" }>; size: number | string }> = ({ art: { shape, at }, size }) => {
  const { left, width, path } = OUTLINE[shape];
  const x = left + width * at, id = React.useId();
  return (
    <svg viewBox="0 0 100 100" style={{ width: size, height: size }} aria-hidden="true">
      <clipPath id={id}><path d={path} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width={x} height="100" fill={RED} /><rect x={x} width={100 - x} height="100" fill={BLUE} />
        <path d={`M${x} 0V100`} {...line} strokeWidth={3} />
      </g>
      <path d={path} fill="none" {...line} strokeWidth={3} />
    </svg>
  );
};

export const PatternRow: Scene = ({ art, answer }) => (
  <Meadow>
    <div className="grid w-full grid-cols-7 gap-0.5">
      {art.items.map((name, i) => (
        <span key={i} className={`grid aspect-square place-items-center rounded-lg text-2xl font-bold ${name === "?" ? "bg-violet-600 text-white" : "bg-white/80"}`}>
          {name !== "?" ? <Picture name={name} className="size-[88%] object-contain" /> : answer?.kind === "picture" ? <Picture name={answer.name} className="size-[88%] object-contain" /> : "?"}
        </span>
      ))}
    </div>
  </Meadow>
);
