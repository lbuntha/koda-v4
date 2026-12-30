import React from "react";
import { Check } from "lucide-react";
import { useT } from "../../lib/i18n";
import { UIProgressBar } from "./UIProgressBar";

export interface UIUnitSectionProps {
  /** Unique on the page — names the panel the header controls. */
  id: string;
  /** What the unit is about, as a picture (`UIUnitPicture`). */
  picture: React.ReactNode;
  title: string;
  done: number;
  total: number;
  open: boolean;
  onToggle(): void;
  /** The unit's lessons, folded away under its name. Left out where they show beside the list instead. */
  children?: React.ReactNode;
  /** The panel elsewhere on the page that this unit fills, when it has no lessons of its own to unfold. */
  controls?: string;
}

/**
 * One unit of a learning path: its picture, its name and how far along it is.
 *
 * On a phone it unfolds in place, so eighteen units fit and a finished one is a
 * line. With room to spare the lessons sit beside the list and this is the
 * button that picks them; the page decides which by giving it children or not.
 */
export const UIUnitSection: React.FC<UIUnitSectionProps> = ({ id, picture, title, done, total, open, onToggle, children, controls }) => {
  const { t } = useT();
  const complete = total > 0 && done >= total;
  const panelId = controls ?? `${id}-lessons`;
  return (
    <section
      className={`overflow-hidden rounded-3xl border-2 transition-colors ${
        open ? "border-indigo-600 dark:border-indigo-400" : "border-line"
      } ${open && controls ? "bg-indigo-50 dark:bg-indigo-950/60" : "bg-surface"}`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={controls ? undefined : open}
        aria-pressed={controls ? open : undefined}
        aria-controls={panelId}
        className="flex w-full items-center gap-3.5 p-3.5 text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-indigo-400"
      >
        {picture}
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="flex items-baseline justify-between gap-3">
            <span className="line-clamp-2 text-base font-extrabold leading-snug text-ink">{title}</span>
            <span className="flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums text-muted">
              {complete && <Check className="size-4 text-emerald-700 dark:text-emerald-400" strokeWidth={3.5} aria-hidden="true" />}
              {t("skillCard.xOfY", { done, total })}
            </span>
          </span>
          <UIProgressBar value={done} max={total} />
        </span>
      </button>
      {children && open && <div id={panelId} className="px-1.5 pb-2.5">{children}</div>}
    </section>
  );
};
