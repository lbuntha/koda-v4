import React from "react";
import { ALIKE, type Art, type Bin, type Paint, type Shape, type Spot, type Thing } from "./questions";

/*
 * 3D models rendered once to small pictures (`scripts/prek-pictures`), so a
 * cheap phone moves an image, not a scene.
 */
const files = import.meta.glob<string>("../pictures/*.webp", { query: "?url", import: "default", eager: true });
const picture = (name: string): string => files[`../pictures/prek-${name}.webp`];

/** One of this skill's things. The button around it carries the name. */
export const ThingArt: React.FC<{ id: Thing; size?: number | string }> = ({ id, size = 96 }) => (
  <img src={picture(id)} alt="" draggable={false} decoding="sync" className="pointer-events-none block select-none object-contain" style={{ width: size, height: size }} data-picture={id} />
);

const Img: React.FC<{ name: string; className?: string; style?: React.CSSProperties }> = ({ name, className = "", style }) => (
  <img src={picture(name)} alt="" draggable={false} decoding="sync" className={`pointer-events-none select-none ${className}`} style={style} data-picture={name} />
);

/** One half of the open toy box; things stand between the two. */
export const BoxArt: React.FC<{ half: "back" | "front"; className?: string }> = ({ half, className = "" }) => (
  <Img name={`box-${half}`} className={`absolute inset-0 h-full w-full ${className}`} />
);

/** A piece of furniture, filling its frame. */
export const FurnitureArt: React.FC<{ name: "table" | "shelf"; className?: string }> = ({ name, className = "" }) => (
  <Img name={name} className={`absolute object-contain ${className}`} />
);

/** The box a sorted piece goes into: a hole of its shape, its colour, or the thing itself. */
export const BinArt: React.FC<{ look: Bin["look"] }> = ({ look }) =>
  look.kind === "thing" ? (
    <span className="absolute inset-0 rounded-3xl border-4 border-line bg-surface">
      <Img name={look.thing} className="absolute inset-x-0 top-[6%] mx-auto h-[58%] w-[80%] object-contain" />
    </span>
  ) : <Img name={look.kind === "hole" ? `hole-${look.shape}` : `bin-${look.paint}`} className="absolute inset-0 h-full w-full" />;

/** Where the thing is in each little scene, in percent of a square. */
const SCENES: Record<Spot, { set: "table" | "box"; left: number; bottom: number }> = {
  "table-on": { set: "table", left: 20, bottom: 42.5 },
  "table-under": { set: "table", left: 20, bottom: 8 },
  "table-next": { set: "table", left: 69, bottom: 8 },
  "box-in": { set: "box", left: 17, bottom: 14 },
  "box-next": { set: "box", left: 67, bottom: 8 },
};
/** Its size: big enough to name, small enough to fit under the table. */
const IN_SCENE = 31;

const SceneArt: React.FC<{ spot: Spot; thing: Thing }> = ({ spot, thing }) => {
  const { set, left, bottom } = SCENES[spot];
  const inside = { left: `${left}%`, bottom: `${bottom}%`, width: `${IN_SCENE}%`, height: `${IN_SCENE}%` };
  const box = { left: "2%", bottom: "8%", width: "63%", height: "34%" };
  return (
    <span className="relative block h-full w-full -translate-y-[9%]" data-scene={spot}>
      {set === "table"
        ? <Img name="table" className="absolute" style={{ left: "2%", bottom: "6%", width: "67%" }} />
        : <Img name="box-back" className="absolute" style={box} />}
      <Img name={thing} className="absolute object-contain object-bottom" style={inside} />
      {set === "box" && <Img name="box-front" className="absolute" style={{ ...box, zIndex: 1 }} />}
    </span>
  );
};

/** A thick wooden tile, seen from the front so a circle stays a circle, not a ball. */
export const ShapeArt: React.FC<{ shape: Shape; paint: Paint; size: number | string }> = ({ shape, paint, size }) => (
  <Img name={`${shape}-${paint}`} className="block object-contain" style={{ width: size, height: size }} />
);

/** Any picture a question can show, at a given size. */
export const AnyArt: React.FC<{ art: Art; size: number | string }> = ({ art, size }) => {
  if (art.kind === "tile") return <ShapeArt shape={art.shape} paint={art.paint} size={size} />;
  if (art.kind === "thing") return <ThingArt id={art.thing} size={size} />;
  if (art.kind === "alike") return <Img name={ALIKE[art.shape]} className="block object-contain" style={{ width: size, height: size }} />;
  return <SceneArt spot={art.spot} thing={art.thing} />;
};

/** Only the outline, for paper: the child colours it in. */
export const OutlineArt: React.FC<{ shape: Shape; size: number }> = ({ shape, size }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="block" fill="#ffffff" stroke="#334155" strokeWidth="4" strokeLinejoin="round">
    {shape === "circle" ? <circle cx="50" cy="50" r="44" />
      : shape === "triangle" ? <path d="M50 8 94 90H6Z" />
        : shape === "rectangle" ? <rect x="4" y="24" width="92" height="52" />
          : <rect x="8" y="8" width="84" height="84" />}
  </svg>
);
