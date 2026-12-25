import React from "react";
import { themeSystem } from "../../../../lib/themeSystem";

/** The answers to choose from: a row of numbers, or one sentence to a line. */
export function Answers<T extends string | number>({ values, onPick, disabled, label }: {
  values: readonly T[];
  onPick(value: T): void;
  disabled?: boolean;
  /** The words on the button, where they differ from the value. */
  label?(value: T): string;
}) {
  const words = typeof values[0] === "string";
  return (
    <div className={words ? "flex flex-col gap-2" : "flex flex-wrap justify-center gap-3"}>
      {values.map((value) => (
        <button key={value} type="button" onClick={() => onPick(value)} disabled={disabled}
          className={themeSystem.button("secondary", words ? "lg" : "choice", words ? "min-h-12" : "min-w-14 px-3")}>
          {label ? label(value) : value}
        </button>
      ))}
    </div>
  );
}

/** The words a story question is asked in, above its board. */
export const Story: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="border-l-4 border-indigo-400/60 px-4 py-1 text-left text-lg leading-relaxed text-ink">{children}</p>
);

/** A box a number is typed into; the chosen one is outlined. */
export const Slot: React.FC<{ value: string; label: string; active: boolean; lit?: boolean; onPick(): void; disabled?: boolean }> =
  ({ value, label, active, lit, onPick, disabled }) => (
    <button type="button" onClick={onPick} disabled={disabled} aria-label={label} aria-pressed={active}
      className={`min-h-12 min-w-16 rounded-xl border-2 bg-surface px-3 py-1 text-xl font-bold tabular-nums text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
        active ? "border-indigo-500" : "border-line"}${lit ? " ring-4 ring-indigo-500/60" : ""}`}>
      {value || "?"}
    </button>
  );
