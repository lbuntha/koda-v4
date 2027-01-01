import type { ReactNode } from "react";
import { glassTile } from "./glass";

/**
 * What comes next, on glass: a picture, its name and how far along it is. With
 * `onClick` it is one big button that starts it (a place's door); without, a
 * line to read (a recap). General on purpose: a lesson, a book or a drawing.
 */
export function GlassNextCard({ picture, label, title, children, disabled, onClick }: {
  picture?: ReactNode;
  /** A small line over the title: "Next". */
  label?: string;
  title: string;
  /** How far along: level steps, pages, minutes. */
  children?: ReactNode;
  disabled?: boolean;
  onClick?(): void;
}) {
  const inner = <>
    {picture}
    <span className="min-w-0 flex-1 text-slate-900">
      {label && <span className="block text-sm font-semibold text-slate-700">{label}</span>}
      <span className="block text-base font-black leading-snug">{title}</span>
      {children}
    </span>
  </>;
  return onClick ? (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`${glassTile()} mt-2 flex min-h-14 w-full items-center gap-3 p-2.5 text-left disabled:opacity-50`}>
      {inner}
    </button>
  ) : <div className="flex items-center gap-3">{inner}</div>;
}
