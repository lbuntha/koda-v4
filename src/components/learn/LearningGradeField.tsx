import { isLearningGrade, LEARNING_GRADES, type LearningGrade } from "../../curriculum";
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
          const next = Number(event.target.value);
          onChange(isLearningGrade(next) ? next : null);
        }}
      >
        <option value="">
          {suggestedGrade === null ? t("catalog.noPreferredGrade") : t("catalog.useSuggestedGrade", { grade: suggestedGrade })}
        </option>
        {LEARNING_GRADES.map((value) => (
          <option key={value} value={value}>{t("ages.grade", { grade: value })}</option>
        ))}
      </UISelect>
    </label>
  );
}
