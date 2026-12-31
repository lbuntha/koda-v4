import React from "react";

import type { SvgAssetId } from "../../../assets/svg";
import { useT } from "../../../lib/i18n";
import { hourLabel } from "../../../lib/sessionTime";
import { playSound } from "../../../utils/audio";
import { UIArtIcon } from "../../ui";

/** The picture of each message, the same for a parent and for the owner. */
export const GROUP_ART: Record<"reminder" | "report" | "needs" | "news", SvgAssetId> = {
  reminder: "kit-clock",
  report: "kit-report",
  needs: "kit-hand",
  news: "kit-sparkle",
};

/** A weekday's name, Monday is 0 as on the server. Our own words: many phones have no Khmer calendar. */
export const weekday = (t: (key: string) => string, day: number): string => t(`notify.day.${day}`);

const chip = (on: boolean): string =>
  `min-h-12 min-w-0 rounded-2xl border-2 px-2 text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 ${
    on
      ? "border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-100"
      : "border-line bg-surface text-body hover:border-indigo-300"
  }`;

export interface ChipOption<T> {
  id: T;
  label: string;
  /** Said in full where the label is one letter. */
  name?: string;
}

/** Big buttons in a row: pick one, or (`many`) any of them. */
export function Chips<T extends string | number>({ label, options, value, onPick, many = false, disabled = false, className = "" }: {
  label: string;
  options: readonly ChipOption<T>[];
  value: readonly T[];
  onPick(id: T): void;
  many?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div role={many ? "group" : "radiogroup"} aria-label={label} className={`flex gap-1.5 ${className}`}>
      {options.map((option) => {
        const on = value.includes(option.id);
        return (
          <button
            key={option.id}
            type="button"
            aria-label={option.name}
            disabled={disabled}
            {...(many ? { "aria-pressed": on } : { role: "radio", "aria-checked": on })}
            onClick={() => {
              if (on && !many) return;
              playSound("pop");
              onPick(option.id);
            }}
            className={`flex-1 ${chip(on)}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** An hour, one step earlier or later. */
export function HourStepper({ hour, onChange, disabled = false }: { hour: number; onChange(hour: number): void; disabled?: boolean }) {
  const { t } = useT();
  const step = (by: number) => {
    playSound("pop");
    onChange((hour + by + 24) % 24);
  };
  const button = `${chip(false)} w-12 shrink-0 text-2xl leading-none`;
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label={t("notify.earlier")} disabled={disabled} onClick={() => step(-1)} className={button}>−</button>
      <output className="flex-1 text-center text-2xl font-black tabular-nums text-ink">{hourLabel(hour)}</output>
      <button type="button" aria-label={t("notify.later")} disabled={disabled} onClick={() => step(1)} className={button}>+</button>
    </div>
  );
}

/** One message: its picture, its name, when it comes, and what can be changed about it. */
export function MessageCard({ art, title, note, control, children }: {
  art: SvgAssetId;
  title: string;
  note: string;
  control?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="space-y-3 rounded-3xl border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <UIArtIcon id={art} className="h-10 w-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-black leading-snug text-ink">{title}</h3>
          <p className="text-sm leading-snug text-body">{note}</p>
        </div>
        {control}
      </div>
      {children}
    </section>
  );
}

/** Two hours of a day: the quiet time's start and end. */
export function HourSelect({ label, value, onChange, disabled = false }: { label: string; value: number; onChange(hour: number): void; disabled?: boolean }) {
  return (
    <label className="block min-w-0 flex-1 space-y-1 text-sm font-bold text-ink">
      <span>{label}</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(Number(event.target.value))} className="h-12 w-full rounded-2xl border-2 border-line bg-surface px-3 text-base font-bold text-ink focus:border-indigo-500 focus:outline-none">
        {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}
      </select>
    </label>
  );
}
