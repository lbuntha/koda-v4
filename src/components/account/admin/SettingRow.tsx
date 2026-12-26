import { useId, useState } from "react";

import { CITY_SOUNDS_SETTING } from "../../../lib/citySounds";
import { useT } from "../../../lib/i18n";
import { themeSystem } from "../../../lib/themeSystem";
import { CitySoundsAdmin } from "../../citySounds/CitySoundsAdmin";
import { UIButton, UISelect, UISettingRow, UIToggle } from "../../ui";
import { isChanged, type SettingValue, type SystemSetting } from "./systemSettings";

/** One system setting with the control its value needs, and the way back to how it shipped. */
export function SettingRow({ setting, busy, onSave }: {
  setting: SystemSetting;
  busy: boolean;
  onSave(value: SettingValue): Promise<boolean>;
}) {
  const { t } = useT();
  if (setting.id === CITY_SOUNDS_SETTING) {
    return (
      <div className="p-3">
        <CitySoundsAdmin title={setting.label} description={setting.description} value={String(setting.value ?? "")} busy={busy} onSave={(value) => void onSave(value)} />
      </div>
    );
  }
  const note = (
    <>
      {setting.description}
      {isChanged(setting) && setting.default !== null && (
        <span className="mt-1 flex flex-wrap items-center gap-x-2">
          <strong className="text-violet-700 dark:text-violet-300">{t("admin.settings.changed")}</strong>
          <button type="button" disabled={busy} onClick={() => void onSave(setting.default!)} className="min-h-8 font-semibold text-violet-700 underline underline-offset-2 dark:text-violet-300">
            {t("admin.settings.backToDefault")}
          </button>
        </span>
      )}
    </>
  );
  if (setting.type === "bool") {
    return (
      <UISettingRow title={setting.label} note={note} control={
        <UIToggle checked={setting.value === true} disabled={busy} onChange={() => void onSave(setting.value !== true)} label={setting.label} tone="emerald" />
      } />
    );
  }
  return setting.options?.length
    ? <ChoiceRow setting={setting} note={note} busy={busy} onSave={onSave} />
    : <TextRow setting={setting} note={note} busy={busy} onSave={onSave} />;
}

type RowProps = { setting: SystemSetting; note: React.ReactNode; busy: boolean; onSave(value: SettingValue): Promise<boolean> };

function ChoiceRow({ setting, note, busy, onSave }: RowProps) {
  const value = String(setting.value ?? "");
  const options = setting.options!.includes(value) ? setting.options! : [value, ...setting.options!];
  return (
    <UISettingRow title={setting.label} note={note} control={
      <UISelect aria-label={setting.label} data-testid={`setting-select-${setting.id}`} value={value} disabled={busy}
        onChange={(e) => void onSave(e.target.value)} className="!w-28 shrink-0">
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </UISelect>
    } />
  );
}

function TextRow({ setting, note, busy, onSave }: RowProps) {
  const { t } = useT();
  const id = useId();
  const saved = String(setting.value ?? "");
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <form className="space-y-2 px-4 py-3.5" onSubmit={async (e) => {
      e.preventDefault();
      if (await onSave(draft ?? saved)) setDraft(null);
    }}>
      <label htmlFor={id} className="text-sm font-bold text-ink">{setting.label}</label>
      <p className="text-xs text-muted">{note}</p>
      <div className="flex items-center gap-2">
        <input id={id} value={draft ?? saved} onChange={(e) => setDraft(e.target.value)} className={themeSystem.field("md", "min-w-0 flex-1")} />
        <UIButton type="submit" size="sm" isLoading={busy} disabled={draft === null || draft === saved}>{t("admin.adminPage.save")}</UIButton>
      </div>
    </form>
  );
}
