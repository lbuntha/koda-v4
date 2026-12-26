import { useCallback, useEffect, useState } from "react";

import { translate, useT } from "../../../lib/i18n";
import { ApiError, accessToken, request } from "../../../lib/sync";
import { themeSystem } from "../../../lib/themeSystem";
import { UIButton, UISettingRow } from "../../ui";
import type { SettingValue, SystemSetting } from "./systemSettings";

interface Change {
  id: string;
  label: string;
  by: string | null;
  at: string;
  /** Both `null` when it is a key, or too long to say in a row. */
  from: SettingValue | null;
  to: SettingValue | null;
  canUndo: boolean;
}

/** Who changed which setting, newest first, and the way back. */
export function ChangeHistory({ onUndone }: { onUndone(saved: SystemSetting): void }) {
  const { t, language } = useT();
  const [changes, setChanges] = useState<Change[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (before?: string) => {
    setBusy(true);
    setError(null);
    try {
      const page = await request<{ changes: Change[]; next: string | null }>(
        `/system/history${before ? `?before=${encodeURIComponent(before)}` : ""}`, { token: await accessToken() });
      setChanges((shown) => (before ? [...(shown ?? []), ...page.changes] : page.changes));
      setNext(page.next);
    } catch {
      setError(translate("admin.history.loadFailed"));
    }
    setBusy(false);
  }, []);

  useEffect(() => void load(), [load]);

  const undo = async (change: Change) => {
    setBusy(true);
    setError(null);
    try {
      onUndone(await request<SystemSetting>(`/system/history/${change.id}/undo`, { method: "POST", token: await accessToken() }));
      await load();
    } catch (e) {
      setError((e as ApiError).message);
      setBusy(false);
    }
  };

  const say = (value: SettingValue) =>
    typeof value === "boolean" ? t(value ? "admin.history.on" : "admin.history.off") : value || t("admin.history.empty");

  return (
    <div className="space-y-3">
      {error && <p role="alert" className={themeSystem.flash("warning")}>{error}</p>}
      {!changes && !error && <div className="h-24 animate-pulse rounded-2xl bg-surface-muted" role="status" aria-label={t("admin.history.loading")} />}
      {changes?.length === 0 && <p className="py-4 text-center text-sm text-muted">{t("admin.history.none")}</p>}
      {!!changes?.length && (
        <div className={themeSystem.list.group}>
          {changes.map((change) => (
            <UISettingRow
              key={change.id}
              title={change.label}
              note={
                <>
                  <span className="block break-words text-body">
                    {change.from === null || change.to === null ? t("admin.history.changed") : `${say(change.from)} → ${say(change.to)}`}
                  </span>
                  {change.by ?? t("admin.history.someone")} · {new Date(change.at).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" })}
                </>
              }
              control={change.canUndo && (
                <UIButton variant="secondary" size="sm" disabled={busy} aria-label={t("admin.history.undoOne", { name: change.label })} onClick={() => void undo(change)}>
                  {t("admin.history.undo")}
                </UIButton>
              )}
            />
          ))}
        </div>
      )}
      {next && <UIButton variant="secondary" size="sm" disabled={busy} onClick={() => void load(next)}>{t("admin.history.older")}</UIButton>}
    </div>
  );
}
