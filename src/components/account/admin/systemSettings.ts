import { useCallback, useEffect, useState } from "react";

import { ApiError, accessToken, refreshSystem, request } from "../../../lib/sync";
import { playSound } from "../../../utils/audio";

export type AdminTab = "learning" | "rewards" | "plans" | "world" | "system";
export type SettingValue = boolean | string;

/** One row of the deployment's switchboard, as `/system/settings` sends it. */
export interface SystemSetting {
  id: string;
  label: string;
  description: string;
  type: "bool" | "text" | "secret";
  /** Always `null` for a secret. */
  value: SettingValue | null;
  /** The only values the server accepts: shown as a dropdown, not a text box. */
  options?: string[] | null;
  tab: AdminTab | "notifications";
  /** Right as shipped for almost everybody: folded under "More". */
  more: boolean;
  /** The screen that changes it, when it is not a plain row. */
  screen: string | null;
  /** The value it shipped with. */
  default: SettingValue | null;
}

export const isRow = (setting: SystemSetting): boolean => setting.screen === null && setting.type !== "secret";
export const isChanged = (setting: SystemSetting): boolean => setting.value !== setting.default;

export interface SystemSettings {
  settings: SystemSetting[] | null;
  error: string | null;
  /** The setting being saved. */
  busy: string | null;
  write(setting: SystemSetting, value: SettingValue): Promise<boolean>;
  /** Take in a row changed somewhere else, such as by an undo. */
  adopt(saved: SystemSetting): void;
}

/** Every system setting, and the one way to change one. */
export function useSystemSettings(allowed: boolean): SystemSettings {
  const [settings, setSettings] = useState<SystemSetting[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void (async () => {
      try {
        const body = await request<{ settings: SystemSetting[] }>("/system/settings", { token: await accessToken() });
        if (!cancelled) setSettings(body.settings);
      } catch (e) {
        if (!cancelled) setError((e as ApiError).message);
      }
    })();
    return () => { cancelled = true; };
  }, [allowed]);

  const adopt = useCallback((saved: SystemSetting) => {
    setSettings((all) => all?.map((s) => (s.id === saved.id ? saved : s)) ?? null);
    // This device obeys the switch too: take it now, not at the next load.
    void refreshSystem();
  }, []);

  const write = useCallback(async (setting: SystemSetting, value: SettingValue) => {
    setBusy(setting.id);
    setError(null);
    try {
      const saved = await request<SystemSetting>(`/system/settings/${setting.id}`, {
        method: "PATCH", token: await accessToken(), body: { value },
      });
      adopt(saved);
      playSound("pop");
      return true;
    } catch (e) {
      setError((e as ApiError).message);
      return false;
    } finally {
      setBusy(null);
    }
  }, [adopt]);

  return { settings, error, busy, write, adopt };
}
