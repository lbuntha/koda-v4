import React from "react";
import letters from "./letters.json";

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

const WIDTHS = letters as unknown as Record<string, [middle: number, width: number]>;
/** The letters' pictures: 160 × 192, showing 3.5 units from top to bottom. */
const UNITS = 3.64;

/**
 * A word set in the 3D letters that Trace teaches, so reading and writing show
 * the same shapes. `height` is the room for a line: tall letters fill about
 * two thirds of it. `_` is a gap. One `paint` dyes the whole word.
 */
export const LetterWord: React.FC<{ text: string; height: number; paint?: string }> = ({ text, height, paint }) => {
  const unit = height / 3;
  return (
    <span className="inline-flex items-center" style={{ height, gap: unit * 0.26 }} data-word={text}>
      {[...text].map((c, i) => {
        if (c === "_") return <span key={i} className="rounded-lg border-2 border-dashed border-violet-500" style={{ width: unit * 1.3, height: unit * 1.5 }} />;
        const [middle, width] = WIDTHS[c];
        const h = unit * UNITS, w = (h * 160) / 192;
        return (
          <span key={i} className="relative block h-full" style={{ width: width * unit }}>
            <Picture name={`letter-${c === c.toUpperCase() ? "big" : "small"}-${c.toLowerCase()}${paint ? `-${paint}` : ""}`} className="absolute max-w-none"
              style={{ width: w, height: h, left: (width / 2 - middle) * unit - w / 2, top: height * 0.51 - h / 2 }} />
          </span>
        );
      })}
    </span>
  );
};
