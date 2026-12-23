import type { ReactNode } from "react";

/**
 * How far something has grown, as a ring with the percent in the middle.
 * `label` is what a screen reader hears; the ring is for the eye.
 */
export function GlassRing({ percent, label, size = 56, tone = "emerald", children }: {
  percent: number; label: string; size?: number;
  /** Shown in the middle instead of the percent (a clock); the ring then gets a track that shows on light glass. */
  children?: ReactNode;
  tone?: "emerald" | "violet" | "pink" | "sky" | "slate";
}) {
  const share = Math.min(100, Math.max(0, Math.round(percent)));
  const r = size / 2 - 5;
  const around = 2 * Math.PI * r;
  const stroke = {
    emerald: "stroke-emerald-500", violet: "stroke-violet-500", pink: "stroke-pink-500",
    sky: "stroke-sky-500", slate: "stroke-slate-400",
  }[tone];
  return (
    <span role="img" aria-label={label} className="relative inline-grid shrink-0 place-items-center"
      style={{ width: size, height: size }}>
      <svg aria-hidden width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={6} className={children ? "stroke-violet-900/10" : "stroke-white/70"} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={6} strokeLinecap="round"
          className={stroke + " transition-[stroke-dashoffset] duration-700 motion-reduce:transition-none"}
          strokeDasharray={around} strokeDashoffset={around * (1 - share / 100)} />
      </svg>
      <span aria-hidden className="relative text-sm font-extrabold text-ink">{children ?? `${share}%`}</span>
    </span>
  );
}
