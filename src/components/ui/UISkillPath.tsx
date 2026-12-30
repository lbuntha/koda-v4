import React from "react";
import { Check, Lock, Play, Star } from "lucide-react";
import type { PathNodeState } from "../../lib/themeSystem";
import { useT } from "../../lib/i18n";

export interface UISkillPathItem {
  id: string;
  title: string;
  state: PathNodeState;
  /** Drawn in place of the lesson's number, for a round that is not a step in the order: practice. */
  mark?: React.ReactNode;
  /** Star count on a completed lesson. */
  stars?: number;
  /** The course tier is separate from whether this account can open it. Only "premium" is shown: free is the rule, not news. */
  tier?: "free" | "premium";
  /**
   * A line under the lesson: what practice is, or what opens a lesson that the
   * one above it does not. The caller decides which lesson owes it; a reason
   * under every one is a wall of text.
   */
  note?: string;
}

export interface UISkillPathProps {
  items: UISkillPathItem[];
  onSelect(id: string): void;
  className?: string;
}

const NODE: Record<PathNodeState, string> = {
  completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  current: "bg-indigo-600 text-white",
  available: "border-2 border-indigo-300 text-indigo-700 dark:border-indigo-700 dark:text-indigo-300",
  locked: "border-2 border-line text-muted",
  premium: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
};

/**
 * One unit's lessons, in order. Three looks and no more: done is a tick and its
 * stars, the next one is the only bright row on the page and says Play, and the
 * rest are plain numbers. A lesson that is not open yet is a quiet number, not a
 * padlock: a column of padlocks told a new child what they could not do.
 */
export const UISkillPath: React.FC<UISkillPathProps> = ({ items, onSelect, className = "" }) => {
  const { t } = useT();
  return (
    <ol className={`flex flex-col gap-1 ${className}`} aria-label={t("path.label")}>
      {items.map((item, index) => {
        const locked = item.state === "locked";
        /* Locked by a plan rather than by the path. It still presses — the tap
           is what explains it — so only the prerequisite lock is `disabled`. */
        const premium = item.state === "premium";
        const current = item.state === "current";
        const completed = item.state === "completed";
        const stars = Math.min(3, item.stars ?? 0);
        const label = [
          item.title,
          completed && `(${t("skillCard.done")})`,
          item.tier === "premium" && `(${t("path.premium")})`,
          locked ? `(${t("path.locked")})` : premium && `(${t("path.subscriptionRequired")})`,
          item.note && `(${item.note})`,
        ].filter(Boolean).join(" ");
        return (
          <li key={item.id}>
            <button
              type="button"
              disabled={locked}
              onClick={() => onSelect(item.id)}
              aria-label={label}
              className={`flex w-full items-center gap-3.5 rounded-2xl px-3 py-2 text-left transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-400 ${
                current ? "min-h-19 bg-indigo-50 dark:bg-indigo-950/60" : locked ? "min-h-15" : "min-h-15 hover:bg-surface-muted"
              }`}
            >
              <span className={`grid size-11 shrink-0 place-items-center rounded-full text-base font-extrabold tabular-nums ${NODE[item.state]}`}>
                {completed ? <Check className="size-5.5" strokeWidth={3.5} aria-hidden="true" />
                  : premium ? <Lock className="size-5" strokeWidth={2.5} aria-hidden="true" />
                    : item.mark ?? index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`line-clamp-2 leading-snug ${current ? "text-lg font-extrabold text-ink" : `text-base font-bold ${locked ? "text-muted" : "text-ink"}`}`}>
                  {item.title}
                </span>
                {item.note && <span className="block text-sm font-semibold text-muted">{item.note}</span>}
              </span>
              {item.tier === "premium" && (
                <span className="shrink-0 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200">
                  {t("path.premium")}
                </span>
              )}
              {completed && stars > 0 && (
                <span aria-hidden="true" className="flex shrink-0 gap-0.5" data-stars={stars}>
                  {[1, 2, 3].map((n) => (
                    <Star key={n} className={`size-4 fill-current ${n <= stars ? "text-indigo-600 dark:text-indigo-400" : "text-slate-200 dark:text-slate-700"}`} />
                  ))}
                </span>
              )}
              {/* The row is the control; this is its mark, on the one lesson the learner is meant to press. */}
              {current && (
                <span aria-hidden="true" className="flex min-h-11 shrink-0 items-center gap-2 rounded-2xl bg-indigo-600 px-4 text-base font-extrabold text-white">
                  <Play className="size-4 fill-current" />
                  <span className="hidden sm:inline">{t("skillCard.open")}</span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
};
