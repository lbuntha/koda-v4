import React from "react";
import { useT } from "../../lib/i18n";
import { gradePicture, gradesName } from "../../lib/grades";

/** A grade's own picture, the same everywhere. `null` is every grade. The name beside it is what is read aloud. */
export const UIGradeIcon: React.FC<{ grade: number | null; className?: string }> = ({ grade, className = "size-9" }) => (
  <img src={gradePicture(grade)} alt="" draggable={false} className={`inline-block shrink-0 object-contain ${className}`} />
);

/** Picture and name: "Grade 2", or "Pre-K – Grade 2" for a skill, book or lesson that spans several. */
export const UIGradeBadge: React.FC<{ grades: readonly [number, number]; className?: string }> = ({ grades: [first, last], className = "" }) => {
  const { t } = useT();
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <span className="inline-flex -space-x-1.5">
        <UIGradeIcon grade={first} className="size-6" />
        {last !== first && <UIGradeIcon grade={last} className="size-6" />}
      </span>
      {gradesName(t, first, last)}
    </span>
  );
};
