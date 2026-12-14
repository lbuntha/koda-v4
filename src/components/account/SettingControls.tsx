import React from "react";
import { playSound } from "../../utils/audio";
import { themeSystem } from "../../lib/themeSystem";

/** One labelled control in the same shell `DailyGoalField` uses. */
export const Row: React.FC<{
  icon: React.ReactNode;
  tint: string;
  title: string;
  hint: string;
  children: React.ReactNode;
  /** Put the control under the label rather than beside it, when it is wide. */
  stacked?: boolean;
}> = ({ icon, tint, title, hint, children, stacked = false }) => (
  <div
    className={`rounded-2xl border border-line bg-surface-muted p-4 ${
      stacked ? "space-y-3" : "flex items-center justify-between gap-4"
    }`}
  >
    <div className="flex min-w-0 items-center gap-3">
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface ${tint}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <h4 className="font-mono text-sm font-bold text-ink">{title}</h4>
        <p className="text-xs text-muted">{hint}</p>
      </div>
    </div>
    {stacked ? <div>{children}</div> : <div className="shrink-0">{children}</div>}
  </div>
);

/** A row of mutually exclusive choices. Wraps rather than scrolls on a phone. */
export const Choices = <T,>({
  options,
  value,
  onSelect,
  labelOf,
  keyOf,
  ariaLabel,
}: {
  options: T[];
  value: T;
  onSelect(next: T): void;
  labelOf(option: T): string;
  keyOf(option: T): string;
  ariaLabel: string;
}) => (
  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={ariaLabel}>
    {options.map((option) => {
      const selected = keyOf(option) === keyOf(value);
      return (
        <button
          key={keyOf(option)}
          type="button"
          role="radio"
          aria-checked={selected}
          onClick={() => {
            if (selected) return;
            playSound("pop");
            onSelect(option);
          }}
          className={themeSystem.button(selected ? "primary" : "secondary", "sm")}
        >
          {labelOf(option)}
        </button>
      );
    })}
  </div>
);

export function MultiChoice<T extends string>({
  label,
  options,
  selected,
  limit,
  onChange,
  render,
}: {
  label: string;
  options: readonly T[];
  selected: readonly T[];
  limit: number;
  onChange(value: T[]): void;
  render(option: T): React.ReactNode;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="koda-admin-label mb-2 text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((id) => {
          const active = selected.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              disabled={!active && selected.length >= limit}
              className={themeSystem.button(active ? "primary" : "secondary", "sm") + " min-h-11"}
              onClick={() => onChange(active ? selected.filter((item) => item !== id) : [...selected, id])}
            >
              {render(id)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
