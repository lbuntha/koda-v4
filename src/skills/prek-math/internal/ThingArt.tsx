import React from "react";
import type { Shape, Thing } from "./questions";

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

/** One half of the open toy box; things stand between the two. */
export const BoxArt: React.FC<{ half: "back" | "front"; className?: string }> = ({ half, className = "" }) => (
  <img src={picture(`box-${half}`)} alt="" draggable={false} decoding="sync" className={`pointer-events-none absolute inset-0 h-full w-full select-none ${className}`} />
);

/** Flat on purpose: in 3D a circle is a ball and a square is a cube, which are other words. */
export const ShapeArt: React.FC<{ shape: Shape; paint: string; size: number }> = ({ shape, paint, size }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="block">
    {shape === "circle"
      ? <circle cx="50" cy="50" r="44" fill={paint} stroke="#334155" strokeWidth="4" />
      : <rect x="8" y="8" width="84" height="84" rx="4" fill={paint} stroke="#334155" strokeWidth="4" />}
  </svg>
);
