import { PRESENCE_SETTINGS_EVENT } from "../../lib/presence/useOnlinePresence";
import { useEffect, useState } from "react";
import { useT } from "../../lib/i18n";
import { ApiError, request } from "../../lib/sync/api";
import { withFreshToken } from "../../lib/sync/session";

interface Sharing {
  presence: boolean;
  activity: boolean;
}

export function PresenceSettings({ learner }: { learner: string }) {
  const { t } = useT();
  const [saved, setSaved] = useState<Sharing>();
  const [draft, setDraft] = useState<Sharing>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<"error" | "saved">();
  const path = `/online-presence/settings/${encodeURIComponent(learner)}`;

  useEffect(() => {
    const controller = new AbortController();
    void withFreshToken((token) => request<Sharing>(path, { token, signal: controller.signal }))
      .then((sharing) => {
        if (controller.signal.aborted) return;
        setSaved(sharing);
        setDraft(sharing);
      })
      .catch((error) => {
        if (!controller.signal.aborted && !(error instanceof ApiError && error.status === 404)) setMessage("error");
      });
    return () => controller.abort();
  }, [path]);

  async function save(sharing: Sharing) {
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await withFreshToken((token) => request<Sharing>(path, { token, method: "PATCH", body: sharing }));
      setSaved(result);
      setDraft(result);
      setMessage("saved");
      window.dispatchEvent(new Event(PRESENCE_SETTINGS_EVENT));
    } catch {
      setMessage("error");
    } finally {
      setBusy(false);
    }
  }

  if (!saved || !draft) {
    return message === "error" ? <p role="alert" className="text-sm text-muted">{t("friends.onlineFriends.settingsError")}</p> : null;
  }
  const changed = draft.presence !== saved.presence || draft.activity !== saved.activity;
  return (
    <form
      aria-label={t("friends.onlineFriends.sharingTitle")}
      className="space-y-3 rounded-2xl border border-line bg-surface p-4"
      onSubmit={(event) => { event.preventDefault(); if (changed && !busy) void save(draft); }}
    >
      <h3 className="font-bold text-ink">{t("friends.onlineFriends.sharingTitle")}</h3>
      <p className="text-sm text-muted">{t("friends.onlineFriends.sharingNote")}</p>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={draft.presence} disabled={busy} onChange={(event) => {
          const presence = event.target.checked;
          setDraft({ presence, activity: presence && draft.activity });
        }} />
        {t("friends.onlineFriends.sharePresence")}
      </label>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={draft.activity} disabled={busy || !draft.presence} onChange={(event) => {
          setDraft({ ...draft, activity: event.target.checked });
        }} />
        {t("friends.onlineFriends.shareActivity")}
      </label>
      <button type="submit" disabled={busy || !changed} className="min-h-10 rounded-xl bg-violet-700 px-4 text-sm font-bold text-white disabled:opacity-50">
        {t("friends.onlineFriends.save")}
      </button>
      {message && (
        <p role={message === "error" ? "alert" : "status"} className="text-sm text-muted">
          {t(message === "error" ? "friends.onlineFriends.settingsError" : "friends.onlineFriends.saved")}
        </p>
      )}
    </form>
  );
}
