import React, { useId } from "react";
import { Check, Undo2 } from "lucide-react";
import { TOGETHER_RING } from "../../round/TogetherCue";
import { PAINT, type Paint, type Part, type ShapeName } from "./shapes";

const PATHS: Record<ShapeName, string> = {
  circle: "M-50 0a50 50 0 1 0 100 0a50 50 0 1 0-100 0Z", oval: "M-50 0a50 50 0 1 0 100 0a50 50 0 1 0-100 0Z",
  square: "M-42-50H42a8 8 0 0 1 8 8V42a8 8 0 0 1-8 8H-42a8 8 0 0 1-8-8V-42a8 8 0 0 1 8-8Z", rectangle: "M-44-50H44a6 6 0 0 1 6 6V44a6 6 0 0 1-6 6H-44a6 6 0 0 1-6-6V-44a6 6 0 0 1 6-6Z",
  triangle: "M-5-46Q0-54 5-46L48 42Q52 50 43 50H-43Q-52 50-48 42Z", half: "M-50 44Q-50-50 0-50T50 44Q50 50 44 50H-44Q-50 50-50 44Z",
  star: "M0-50 14-18 49-14 23 10 30 45 0 28-30 45-23 10-49-14-14-18Z", heart: "M0 48C-60 8-54-44-24-46-10-47-2-38 0-28 2-38 10-47 24-46 54-44 60 8 0 48Z",
};
const place = ({ x, y, w, h, turn = 0 }: Part) => `translate(${x} ${y}) rotate(${turn}) scale(${w / 100} ${h / 100})`;

/** As wide as leaves room for the paints below it on a small phone. */
export const BOARD = "w-[min(100%,clamp(13rem,40dvh,24rem))]";

/** A thick, shiny shape: its edge below, its face, and light from the top left. */
export const ShapeArt: React.FC<{ part: Part; paint?: Paint | null; outline?: boolean; /** Where it will go later: only a hint. */ faint?: boolean; shine: string }> = ({ part, paint = part.paint, outline, faint, shine }) => {
  const at = place(part), d = PATHS[part.shape];
  const line = { vectorEffect: "non-scaling-stroke" as const, strokeLinejoin: "round" as const };
  if (faint) return <path d={d} transform={at} fill="none" stroke="#b6c2d6" strokeWidth={2} {...line} />;
  if (outline) return <path d={d} transform={at} fill="#ffffff" fillOpacity={0.55} stroke="#8b5cf6" strokeWidth={3} strokeDasharray="7 7" {...line} />;
  if (!paint) return <path d={d} transform={at} fill="#ffffff" stroke="#94a3b8" strokeWidth={3} {...line} />;
  const colour = PAINT[paint];
  return (
    <>
      <g transform="translate(0 5)"><path d={d} transform={at} fill={colour} style={{ filter: "brightness(0.72)" }} /></g>
      <path d={d} transform={at} fill={colour} stroke={paint === "white" ? "#cbd5e1" : "none"} strokeWidth={2} {...line} />
      {!part.turn && <path d={d} transform={at} fill={`url(#${shine})`} />}
    </>
  );
};
export const useShine = () => `shine${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
export const Shine: React.FC<{ id: string }> = ({ id }) => (
  <defs><radialGradient id={id} cx="0.32" cy="0.25" r="0.85"><stop offset="0" stopColor="#ffffff" stopOpacity="0.55" /><stop offset="0.5" stopColor="#ffffff" stopOpacity="0" /><stop offset="1" stopColor="#000000" stopOpacity="0.12" /></radialGradient></defs>
);
/** A whole picture. `paintOf` null leaves a part white. */
export const DrawingArt: React.FC<{ parts: readonly Part[]; tall?: number; paintOf?(p: Part): Paint | null; className?: string; label?: string }> = ({ parts, tall = 240, paintOf = (p) => p.paint, className = "", label }) => {
  const shine = useShine();
  return (
    <svg viewBox={`0 0 300 ${tall}`} className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <Shine id={shine} />
      {parts.map((p) => <ShapeArt key={p.id} part={p} paint={paintOf(p)} shine={shine} />)}
    </svg>
  );
};

/** A drop of wet paint. */
export const PaintDrop: React.FC<{ paint: Paint; size: number | string }> = ({ paint, size }) => (
  <svg viewBox="0 0 100 100" style={{ width: size, height: size }} aria-hidden="true">
    <path d="M50 12c18-4 30 8 34 24 5 18 6 38-8 48-14 9-38 8-52 1C10 77 8 60 13 42 18 24 32 16 50 12Z" fill={PAINT[paint]} style={{ filter: "brightness(0.74)" }} transform="translate(0 5)" />
    <path d="M50 12c18-4 30 8 34 24 5 18 6 38-8 48-14 9-38 8-52 1C10 77 8 60 13 42 18 24 32 16 50 12Z" fill={PAINT[paint]} stroke={paint === "white" ? "#cbd5e1" : "none"} strokeWidth="2" />
    <path d="M26 42c3-10 9-15 18-18" fill="none" stroke="#ffffff" strokeOpacity="0.8" strokeWidth="7" strokeLinecap="round" />
  </svg>
);

/** The skill's own words. The boards ask for `paints.*`, `shapes.*`, `things.*`, `undo`, `done`, `ready` and `part`. */
export type Words = (key: string, vars?: Record<string, string | number>) => string;

/** The paints to dip into. A finger can also pull the paint onto the picture: `onDrag` gets where it let go. */
export const Pots: React.FC<{ t: Words; paints: readonly Paint[]; chosen: Paint | null; disabled?: boolean; glowing?: Paint; onChoose(p: Paint): void; onDrag?(x: number, y: number): void }> = ({ t, paints, chosen, disabled, glowing, onChoose, onDrag }) => (
  <div className={paints.length > 5 ? "grid w-full max-w-md auto-cols-fr grid-flow-col gap-1" : "flex justify-center gap-1.5"}>
    {paints.map((p) => (
      <button key={p} type="button" data-early={`pot-${p}`} aria-label={t(`paints.${p}`)} aria-pressed={chosen === p} disabled={disabled}
        onPointerDown={() => onChoose(p)} onClick={() => onChoose(p)} onPointerUp={(e) => onDrag?.(e.clientX, e.clientY)}
        className={`touch-none select-none rounded-2xl border-4 bg-surface transition-transform focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 ${paints.length > 5 ? "" : "w-16"} ${chosen === p ? "-translate-y-1.5 border-violet-600" : "border-line"} ${glowing === p ? TOGETHER_RING : ""}`}>
        <PaintDrop paint={p} size="100%" />
      </button>
    ))}
  </div>
);

/** The end of something the child made: one step back, or "Done". */
export const DoneBar: React.FC<{ t: Words; canUndo: boolean; canFinish: boolean; onUndo(): void; onDone(): void }> = ({ t, canUndo, canFinish, onUndo, onDone }) => (
  <div className="flex justify-center gap-3">
    <button type="button" aria-label={t("undo")} disabled={!canUndo} onClick={onUndo} className="grid h-14 w-14 place-items-center rounded-2xl border-2 border-line bg-surface text-ink disabled:opacity-40"><Undo2 className="h-7 w-7" aria-hidden /></button>
    <button type="button" data-early="done" disabled={!canFinish} onClick={onDone} className="flex h-14 items-center gap-2 rounded-2xl bg-emerald-600 px-7 text-xl font-bold text-white disabled:opacity-40"><Check className="h-7 w-7" aria-hidden />{t("done")}</button>
  </div>
);
