import { useEffect, useState } from "react";
import { useT } from "../../lib/i18n";
import { LeaderboardAPI, type LeaderboardPrivacy } from "../../lib/leaderboardApi";
import type { ApiError } from "../../lib/sync";
import type { FamilyLearner } from "../../lib/useFamilyLearners";
import { themeSystem } from "../../lib/themeSystem";
import { UIAvatar, UIButton, UIFlashMessage, UISettingRow, UISpinner, UIToggle } from "../ui";
import { NicknamePicker, nicknameOk } from "./NicknamePicker";
import { FriendsSubPage } from "./parts";
import { usePresenceSharing } from "./usePresenceSharing";

/** Everything a child's friends can see, on one page. Each switch saves as it is tapped. */
export function FriendsCanSee({ learner, onBack }: { learner: FamilyLearner; onBack(): void }) {
  const { t } = useT();
  const [privacy, setPrivacy] = useState<LeaderboardPrivacy | null>(null);
  const { sharing, save } = usePresenceSharing(learner.id);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    LeaderboardAPI.privacy(learner.id, controller.signal)
      .then(setPrivacy)
      .catch((caught: ApiError) => { if (!controller.signal.aborted) setError(caught.message); });
    return () => controller.abort();
  }, [learner.id]);

  const run = async (change: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await change();
    } catch (caught) {
      setError((caught as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const name = privacy?.friendName ?? "";
  const stars = Boolean(privacy?.sharingEnabled);
  const cheers = (privacy?.cheersFrom ?? "buddies") !== "nobody";
  const isPublic = privacy?.visibility === "public";
  const toggle = (label: string, note: string, checked: boolean, change: () => Promise<unknown>, off = false) => (
    <UISettingRow
      title={label}
      note={note}
      control={<UIToggle label={label} tone="emerald" checked={checked} disabled={busy || off} onChange={() => void run(change)} />}
    />
  );

  return (
    <FriendsSubPage title={t("friends.see.title")} onBack={onBack}>
      {error && <UIFlashMessage type="error" message={error} onClose={() => setError(null)} />}
      {!privacy ? !error && (
        <div className="flex justify-center py-10"><UISpinner size="md" label={t("friends.loading")} /></div>
      ) : (
        <>
          <div className={themeSystem.card("default", "space-y-3 p-4")}>
            <div className="flex items-center gap-3">
              <UIAvatar name={name} seed={learner.avatarSeed} size="lg" decorative />
              <div className="min-w-0 flex-1">
                <p className="break-words text-lg font-bold leading-tight text-ink">{name}</p>
                <p className="text-sm text-muted">{t("friends.see.nameNote", { child: learner.displayName })}</p>
              </div>
              {draft === null && <UIButton size="sm" variant="secondary" onClick={() => setDraft(name)}>{t("friends.change")}</UIButton>}
            </div>
            {draft !== null && (
              <div className="space-y-3 border-t border-line pt-3">
                <NicknamePicker value={draft} pickedOnly={isPublic} onChange={setDraft} />
                <div className="flex justify-end gap-2">
                  <UIButton size="sm" variant="secondary" onClick={() => setDraft(null)}>{t("common.cancel")}</UIButton>
                  <UIButton
                    size="sm"
                    isLoading={busy}
                    disabled={!nicknameOk(draft, isPublic)}
                    onClick={() => void run(async () => {
                      setPrivacy(await LeaderboardAPI.setFriendName(learner.id, draft.trim()));
                      setDraft(null);
                    })}
                  >
                    {t("friends.see.saveName")}
                  </UIButton>
                </div>
              </div>
            )}
          </div>

          <div className={themeSystem.list.group}>
            {toggle(
              t("friends.see.stars"),
              t(isPublic ? "friends.see.starsPublic" : "friends.see.starsNote"),
              stars,
              async () => setPrivacy(await LeaderboardAPI.setPrivacy(learner.id, stars ? "private" : "buddies", name)),
            )}
            {stars && toggle(
              t("friends.see.cheers"),
              t("friends.see.cheersNote"),
              cheers,
              async () => setPrivacy(await LeaderboardAPI.setPrivacy(learner.id, isPublic ? "public" : "buddies", name, cheers ? "nobody" : "buddies")),
            )}
            {sharing && (
              <>
                {toggle(t("friends.see.online"), t("friends.see.onlineNote"), sharing.presence, () => save({ presence: !sharing.presence, activity: false }))}
                {toggle(t("friends.see.city"), t("friends.see.cityNote"), sharing.activity, () => save({ presence: true, activity: !sharing.activity }))}
              </>
            )}
          </div>
          <p className="text-center text-sm text-muted">{t("friends.see.saved")}</p>
        </>
      )}
    </FriendsSubPage>
  );
}
