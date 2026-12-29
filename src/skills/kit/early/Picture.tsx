import React from "react";

/*
 * The Pre-K pictures: 3D models rendered once to small files
 * (`scripts/prek-pictures`), so a cheap phone moves an image, not a scene.
 * Shared by every skill for little ones. Import this file directly, not
 * through the kit, so other skills never load the list.
 */
const files = import.meta.glob<string>("./pictures/*.webp", { query: "?url", import: "default", eager: true });

export const PICTURES: ReadonlySet<string> = new Set(Object.keys(files).map((path) => path.replace(/^.*\/prek-|\.webp$/g, "")));

/** One picture. The button or box around it carries the name. */
export const Picture: React.FC<{ name: string; className?: string; style?: React.CSSProperties }> = ({ name, className = "", style }) => (
  <img src={files[`./pictures/prek-${name}.webp`]} alt="" draggable={false} decoding="sync" className={`pointer-events-none select-none ${className}`} style={style} data-picture={name} />
);

/** A picture in a square of the given size. */
export const SquarePicture: React.FC<{ name: string; size?: number | string }> = ({ name, size = 96 }) => (
  <Picture name={name} className="block object-contain" style={{ width: size, height: size }} />
);
