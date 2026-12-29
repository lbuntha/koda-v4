import { isLearningGrade, LEARNING_GRADES, type LearningGrade } from "../../curriculum";
import { gradeName } from "../../lib/grades";
import { useT } from "../../lib/i18n";
import { UISelect } from "../ui";

export function LearningGradeField({
  grade,
  suggestedGrade,
  onChange,
  labelClassName = "text-sm font-semibold text-ink",
}: {
  grade: LearningGrade | null;
  suggestedGrade: LearningGrade | null;
  onChange(grade: LearningGrade | null): void;
  labelClassName?: string;
}) {
  const { t } = useT();
  return (
    <label className="block max-w-xs space-y-1.5">
      <span className={labelClassName}>{t("catalog.learningGrade")}</span>
      <UISelect
        value={grade ?? ""}
        onChange={(event) => {
          // "" is "no choice"; as a number it would be 0, which is Kindergarten.
          const next = event.target.value === "" ? null : Number(event.target.value);
          onChange(isLearningGrade(next) ? next : null);
        }}
      >
        <option value="">
          {suggestedGrade === null ? t("catalog.noPreferredGrade") : t("catalog.useSuggestedGrade", { grade: gradeName(t, suggestedGrade) })}
        </option>
        {LEARNING_GRADES.map((value) => (
          <option key={value} value={value}>{gradeName(t, value)}</option>
        ))}
      </UISelect>
    </label>
  );
}
