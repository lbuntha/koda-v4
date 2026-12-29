import { CURRICULA, GOALS, SHIFTS, type ChildSettings } from "../../lib/childSettings";
import { useSubjects } from "../../lib/subjects";
import { getSkill } from "../../skills/registry";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { MultiChoice } from "./SettingControls";

export function LearningPreferences({
  value,
  onChange,
}: {
  value: ChildSettings;
  onChange(patch: Partial<ChildSettings>): void;
}) {
  const { t } = useT();
  const { subjects } = useSubjects();
  /* A skill put first when the child was added stands beside the subjects, so it can be taken off. */
  const nameOf = (id: string) => subjects.find((subject) => subject.id === id)?.name ?? getSkill(id)?.manifest.name;
  const priorities = (value.priorities ?? []).filter((id) => nameOf(id));
  return (
    <div className={themeSystem.card("default") + " space-y-4 p-4"}>
      <h3 className="koda-admin-card-title text-ink">{t("routine.goals")}</h3>
      <MultiChoice
        label={t("routine.subjects")}
        options={[...new Set([...subjects.map((subject) => subject.id), ...priorities])]}
        selected={priorities}
        limit={3}
        onChange={(priorities) => onChange({ priorities })}
        render={nameOf}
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
