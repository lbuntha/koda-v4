import React from "react";
import { Check } from "lucide-react";
import { formatDate, useT } from "../../lib/i18n";

/** The last seven days, oldest first, today ringed: a tick on each day with learning. */
export const UIWeekDots: React.FC<{ week: readonly boolean[]; label: string; className?: string }> = ({ week, label, className = "" }) => {
  const { language } = useT();
  const last = week.length - 1;
  const dayName = (index: number) => {
    const day = new Date();
    day.setDate(day.getDate() - (last - index));
    return formatDate(day, { weekday: "narrow" }, language);
  };
  return (
    <ol className={`grid grid-cols-7 gap-1.5 ${className}`} aria-label={label}>
      {week.map((done, i) => (
        <li key={i} className="flex flex-col items-center gap-1">
          <span
            className={`grid h-9 w-9 place-items-center rounded-full border-2 ${
              done ? "border-emerald-500 bg-emerald-500 text-white" : "border-line bg-surface text-muted"
            } ${i === last ? "ring-2 ring-indigo-400 ring-offset-2 ring-offset-surface" : ""}`}
          >
            {done ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
          </span>
          <span className="text-[11px] font-bold text-muted">{dayName(i)}</span>
        </li>
      ))}
    </ol>
  );
};
