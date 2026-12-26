import React from "react";
import { Star } from "lucide-react";
import { useT } from "../../lib/i18n";
import { UIBurst } from "./UIBurst";

export interface UIStarRewardProps {
  stars: 1 | 2 | 3;
  title: string;
  message?: string;
}

/**
 * The stars a game earned: a quiet card with the title, the three stars that
 * pop in one after the other, and one small burst. Lessons and books draw their
 * own finish; this is for the games that end on a score of their own.
 */
export const UIStarReward: React.FC<UIStarRewardProps> = ({ stars, title, message }) => {
  const { t } = useT();
  return (
    <div className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-3xl border-2 border-indigo-200 bg-surface p-4 dark:border-indigo-800">
      <UIBurst className="right-20 top-8" />
      <div role="status" className="min-w-0">
        <p className="text-lg font-black text-ink">{title}</p>
        {message && <p className="text-sm font-bold text-body">{message}</p>}
      </div>
      <div className="flex shrink-0 gap-1" role="img" aria-label={t("round.starsOutOfThree", { count: stars })}>
        {[1, 2, 3].map((n) => (
          <Star
            key={n}
            aria-hidden="true"
            style={{ animationDelay: `${n * 120}ms` }}
            className={`ui-pop-in h-9 w-9 ${n <= stars ? "fill-indigo-500 text-indigo-500" : "text-line"}`}
          />
        ))}
      </div>
    </div>
  );
};
