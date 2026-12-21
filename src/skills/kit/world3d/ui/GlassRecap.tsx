import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { GlassButton } from "./GlassButton";

/**
 * A short look back on glass: a tick, a title, a few labelled parts and two
 * choices. Built for "How did it go?" after a lesson (SC9-02), and general
 * enough for any recap in the world (a finished trip, a day's end). It sits
 * inside a GlassPanel or another glass surface; the page brings the words.
 */

export type RecapTone = "violet" | "emerald" | "sky";

const LABEL: Record<RecapTone, string> = {
  violet: "text-violet-800",
  emerald: "text-emerald-800",
  sky: "text-sky-800",
};
const BOX: Record<RecapTone, string> = {
  violet: "bg-violet-50/80",
  emerald: "bg-emerald-50/80",
  sky: "",
};
const TAG: Record<Exclude<RecapTone, "sky">, string> = {
  violet: "bg-violet-600",
  emerald: "bg-emerald-600",
};

export function GlassRecap({ title, subtitle, children, primary, secondary }: {
  title: string;
  subtitle?: string;
  /** GlassRecapSection parts, in reading order. */
  children: ReactNode;
  primary?: { label: string; onClick(): void };
  secondary?: { label: string; onClick(): void };
}) {
  return (
    <div className="space-y-3 text-slate-900">
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_4px_12px_rgba(16,185,129,0.35)]">
          <Check className="size-6" strokeWidth={3} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-black leading-snug">{title}</h2>
          {subtitle && <p className="text-sm font-medium text-slate-600">{subtitle}</p>}
        </div>
      </div>
      {children}
      {(primary || secondary) && (
        <div className="flex gap-2">
          {secondary && <GlassButton quiet className="flex-1" onClick={secondary.onClick}>{secondary.label}</GlassButton>}
          {primary && <GlassButton primary className="flex-[1.4]" onClick={primary.onClick}>{primary.label}</GlassButton>}
        </div>
      )}
    </div>
  );
}

/** One labelled part of a recap: a small coloured label over its lines. */
export function GlassRecapSection({ label, tone = "violet", children }: { label: string; tone?: RecapTone; children: ReactNode }) {
  return (
    <section aria-label={label} className={`space-y-1.5 rounded-[1.25rem] ${BOX[tone]} ${tone === "sky" ? "px-1" : "px-3.5 py-3"}`}>
      <h3 className={`text-[11px] font-black uppercase tracking-wide ${LABEL[tone]}`}>{label}</h3>
      {children}
    </section>
  );
}

/** A line with an optional value at the end ("2 rounds · 6 min"). */
export function GlassRecapLine({ text, value, tag }: {
  text: string;
  value?: string;
  /** A small ticked pill before the text, such as "Fixed". */
  tag?: { label: string; tone: Exclude<RecapTone, "sky"> };
}) {
  return (
    <p className="flex items-center gap-2 text-[15px] leading-snug">
      {tag && (
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold text-white ${TAG[tag.tone]}`}>
          <Check aria-hidden className="size-3.5" strokeWidth={3} />
          {tag.label}
        </span>
      )}
      <span className="min-w-0 flex-1 font-semibold">{text}</span>
      {value && <span className="shrink-0 text-sm font-medium text-slate-600">{value}</span>}
    </p>
  );
}
