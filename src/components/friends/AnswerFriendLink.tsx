import { useEffect, useState } from "react";
import { translate, useT } from "../../lib/i18n";
import { LeaderboardAPI, type Buddy, type FriendInviter } from "../../lib/leaderboardApi";
import type { ApiError } from "../../lib/sync";
import type { FamilyLearner } from "../../lib/useFamilyLearners";
import { themeSystem } from "../../lib/themeSystem";
import { UIAvatar, UIButton, UIFlashMessage, UISpinner } from "../ui";
import { LearnerChips } from "./LearnerChips";
import { NicknamePicker, nicknameOk } from "./NicknamePicker";
import { FriendsSubPage } from "./parts";

/** The other parent's side of a link: see who it is from, choose a child, ask. */
export function AnswerFriendLink({ code, learners, learnerId, onDone }: {
  code: string;
  learners: readonly FamilyLearner[];
  learnerId: string;
  /** Back to Friends; the child it was answered for, once asked. */
  onDone(learnerId?: string): void;
}) {
  const { t } = useT();
  const [inviter, setInviter] = useState<FriendInviter | null>(null);
  const [chosen, setChosen] = useState(learnerId);
  const [names, setNames] = useState<{ forId: string; name: string; pickedOnly: boolean } | null>(null);
  const [changing, setChanging] = useState(false);
  const [result, setResult] = useState<Buddy | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let gone = false;
    LeaderboardAPI.lookAtInvite(code)
      .then((found) => { if (!gone) setInviter(found); })
      .catch((caught: ApiError) => { if (!gone) setError(caught.code === "buddy_invite_invalid" ? translate("friends.answer.ended") : caught.message); });
    return () => { gone = true; };
  }, [code]);

  const own = Boolean(inviter?.ownLearnerId);
  useEffect(() => {
    if (!chosen) return;
    const controller = new AbortController();
    setChanging(false);
    LeaderboardAPI.privacy(chosen, controller.signal)
      .then((privacy) => setNames({ forId: chosen, name: privacy.friendName, pickedOnly: privacy.visibility === "public" }))
      .catch((caught: ApiError) => { if (!controller.signal.aborted) setError(caught.message); });
    return () => controller.abort();
  }, [chosen]);

  const name = names?.forId === chosen ? names.name : "";
  const child = learners.find((row) => row.id === chosen);
  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      await LeaderboardAPI.setFriendName(chosen, name.trim());
      setResult(await LeaderboardAPI.acceptInvite(chosen, code));
    } catch (caught) {
      setError((caught as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FriendsSubPage title={t("friends.answer.title")} onBack={() => onDone()}>
      {error && <UIFlashMessage type="error" message={error} />}
      {!inviter && !error && <div className="flex justify-center py-10"><UISpinner size="md" label={t("friends.answer.looking")} /></div>}
      {inviter && (
        <div className={themeSystem.card("default", "space-y-4 p-4 text-center sm:p-5")}>
          <UIAvatar name={inviter.nickname} seed={inviter.avatarSeed ?? undefined} size="lg" decorative className="mx-auto" />
          {result ? (
            <>
              <h2 className="text-lg font-bold leading-tight text-ink">
                {t(result.status === "accepted" ? "friends.answer.friendsNow" : "friends.answer.asked", { name: inviter.nickname })}
              </h2>
              {result.status !== "accepted" && <p className="text-sm text-muted">{t("friends.answer.askedNote")}</p>}
              <UIButton fullWidth size="lg" onClick={() => onDone(chosen)}>{t("friends.answer.done")}</UIButton>
            </>
          ) : own ? (
            <>
              <h2 className="text-lg font-bold leading-tight text-ink">{t("friends.answer.own")}</h2>
              <p className="text-sm text-muted">{t("friends.answer.ownNote")}</p>
              <UIButton fullWidth size="lg" onClick={() => onDone()}>{t("friends.answer.done")}</UIButton>
            </>
          ) : (
            <>
              <h2 className="text-lg font-bold leading-tight text-ink">{t("friends.wantsToBe", { name: inviter.nickname })}</h2>
              {learners.length > 1 && (
                <div className="space-y-2">
                  <p className="text-sm text-muted">{t("friends.answer.which")}</p>
                  <div className="flex justify-center"><LearnerChips learners={learners} learnerId={chosen} label={t("friends.answer.which")} onChoose={setChosen} /></div>
                </div>
              )}
              {name !== "" || changing ? (
                changing ? (
                  <div className="text-left">
                    <NicknamePicker value={name} pickedOnly={names?.pickedOnly} onChange={(next) => setNames((now) => now && { ...now, name: next })} />
                  </div>
                ) : (
                  <p className="text-sm text-ink">
                    {t("friends.answer.theySee", { child: child?.displayName ?? "", name })}{" "}
                    <button type="button" onClick={() => setChanging(true)} className="min-h-8 font-bold text-violet-700 hover:underline dark:text-violet-300">{t("friends.change")}</button>
                  </p>
                )
              ) : null}
              <div className="grid gap-2">
                <UIButton fullWidth size="lg" isLoading={busy} disabled={!nicknameOk(name, names?.pickedOnly)} onClick={() => void ask()}>{t("friends.answer.ask")}</UIButton>
                <UIButton fullWidth variant="secondary" disabled={busy} onClick={() => onDone()}>{t("friends.notNow")}</UIButton>
              </div>
            </>
          )}
        </div>
      )}
      {error && !inviter && <UIButton fullWidth variant="secondary" onClick={() => onDone()}>{t("friends.answer.done")}</UIButton>}
    </FriendsSubPage>
  );
}
