import { CURRICULA, GOALS, SHIFTS, type ChildSettings } from "../../lib/childSettings";
import { useSubjects } from "../../lib/subjects";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { GRADE_CHIPS } from "../../lib/ages";
import { MultiChoice } from "./SettingControls";

export function LearningPreferences({
  value,
  onChange,
  showGrade = false,
}: {
  value: ChildSettings;
  onChange(patch: Partial<ChildSettings>): void;
  showGrade?: boolean;
}) {
  const { t } = useT();
  const { subjects } = useSubjects();
  const priorities = (value.priorities ?? []).filter((id) => subjects.some((subject) => subject.id === id));
  return (
    <div className={themeSystem.card("default") + " space-y-4 p-4"}>
      <h3 className="koda-admin-card-title text-ink">{t("routine.goals")}</h3>
      <MultiChoice
        label={t("routine.subjects")}
        options={subjects.map((subject) => subject.id)}
        selected={priorities}
        limit={3}
        onChange={(priorities) => onChange({ priorities })}
        render={(id) => subjects.find((subject) => subject.id === id)?.name}
      />
      <MultiChoice
        label={t("routine.practice")}
        options={GOALS}
        selected={value.goals ?? []}
        limit={GOALS.length}
        onChange={(goals) => onChange({ goals })}
        render={(goal) => t(`todayPlan.kind.${goal}`)}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {showGrade && (
          <label className="koda-admin-label text-ink">
            {t("routine.schoolGrade")}
            <select
              className={themeSystem.field("sm", "mt-1 w-full")}
              value={value.schoolGrade ?? ""}
              onChange={(e) => onChange({ schoolGrade: e.target.value ? Number(e.target.value) : undefined })}
            >
              <option value="">{t("common.optional")}</option>
              {GRADE_CHIPS.map(({ grade }) => (
                <option key={grade} value={grade}>
                  {grade || t("ages.preK")}
                </option>
              ))}
            </select>
          </label>
        )}
        {(["schoolShift", "curriculum"] as const).map((field) => (
          <label className="koda-admin-label text-ink" key={field}>
            {t(`routine.${field}`)}
            <select
              className={themeSystem.field("sm", "mt-1 w-full")}
              value={value[field] ?? ""}
              onChange={(e) => onChange({ [field]: e.target.value || undefined })}
            >
              <option value="">{t("common.optional")}</option>
              {(field === "schoolShift" ? SHIFTS : CURRICULA).map((option) => (
                <option key={option} value={option}>
                  {t(`routine.${option}`)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
