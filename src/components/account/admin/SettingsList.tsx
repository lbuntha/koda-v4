import { useT } from "../../../lib/i18n";
import { themeSystem } from "../../../lib/themeSystem";
import { FoldedSection } from "./FoldedSection";
import { SettingRow } from "./SettingRow";
import { isRow, type AdminTab, type SystemSetting, type SystemSettings } from "./systemSettings";

export function SettingRows({ rows, state }: { rows: readonly SystemSetting[]; state: SystemSettings }) {
  return (
    <div className={themeSystem.list.group}>
      {rows.map((s) => <SettingRow key={s.id} setting={s} busy={state.busy === s.id} onSave={(value) => state.write(s, value)} />)}
    </div>
  );
}

/** A tab's plain settings: the everyday ones, or the rest folded under "More". */
export function SettingsList({ tab, state, more = false }: { tab: AdminTab; state: SystemSettings; more?: boolean }) {
  const { t } = useT();
  if (!state.settings) return more ? null : <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" role="status" aria-label={t("admin.adminPage.loadingSystemSettings")} />;
  const rows = state.settings.filter((s) => s.tab === tab && isRow(s) && s.more === more);
  if (!rows.length) return null;
  if (!more) return <SettingRows rows={rows} state={state} />;
  return (
    <FoldedSection title={t("admin.settings.more")} note={t("admin.settings.moreNote")}>
      <SettingRows rows={rows} state={state} />
    </FoldedSection>
  );
}
