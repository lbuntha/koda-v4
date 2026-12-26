import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { formatDate, translate, useT } from "../../lib/i18n";
import { cleanFriendCode, friendLink, linksFor, markLinkSent, type LinksToSend } from "../../lib/friendLink";
import { LeaderboardAPI } from "../../lib/leaderboardApi";
import type { ApiError } from "../../lib/sync";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIDisclosure, UIFlashMessage, UIQrCode, UISpinner } from "../ui";
import { FriendsSubPage } from "./parts";

const day = (iso: string) => formatDate(iso, { weekday: "long", day: "numeric", month: "long" });

/** One link to send, or to scan side by side. The other parent answers it; this parent says yes. */
export function AddFriend({ learnerId, friendName, onChangeName, onCode, onBack }: {
  learnerId: string;
  /** The name the other family will see. */
  friendName: string;
  onChangeName(): void;
  /** A code the parent typed in, to be answered. */
  onCode(code: string): void;
  onBack(): void;
}) {
  const { t } = useT();
  const [links, setLinks] = useState<LinksToSend | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [typed, setTyped] = useState("");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const load = useCallback(async () => {
    setError(null);
    try {
      setLinks(await linksFor(learnerId));
    } catch (caught) {
      setError((caught as ApiError).message || translate("friends.loadError"));
    }
  }, [learnerId]);
  useEffect(() => { void load(); }, [load]);

  /** Sending is the parent's agreement that the other family sees this name and character. */
  const sent = () => {
    markLinkSent(learnerId);
    void LeaderboardAPI.setFriendName(learnerId, friendName).catch(() => undefined);
  };
  const url = links ? friendLink(links.link.code) : "";
  const share = async () => {
    try {
      await navigator.share({ text: t("friends.add.message", { name: friendName, link: url }) });
      sent();
    } catch {
      /* the parent closed the share sheet: the link is still theirs to send */
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      sent();
    } catch {
      setError(t("friends.add.copyFailed"));
    }
  };
  const cancel = async (inviteId: string) => {
    try {
      await LeaderboardAPI.cancelInvite(learnerId, inviteId);
      setLinks((now) => now && { ...now, sent: now.sent.filter((invite) => invite.id !== inviteId) });
    } catch (caught) {
      setError((caught as ApiError).message);
    }
  };
  const code = cleanFriendCode(typed);

  return (
    <FriendsSubPage title={t("friends.add.title")} onBack={onBack}>
      {error && (
        <div className="space-y-2">
          <UIFlashMessage type="error" message={error} />
          {!links && <UIButton variant="secondary" onClick={() => void load()}>{t("friends.tryAgain")}</UIButton>}
        </div>
      )}
      {links ? (
        <div className={themeSystem.card("default", "space-y-4 p-4 sm:p-5")}>
          <div>
            <h2 className="text-lg font-bold leading-tight text-ink">{t("friends.add.send")}</h2>
            <p className="mt-1 text-sm text-muted">{t("friends.add.sendNote")}</p>
          </div>
          <div className="flex flex-col items-center gap-2 text-center">
            <UIQrCode value={url} size={176} label={t("friends.add.qr")} />
            <p className="text-sm text-muted">{t("friends.add.scan")}</p>
            <p className="font-mono text-base font-bold tracking-wider text-ink">{links.link.code}</p>
          </div>
          <div className="grid gap-2">
            {canShare && <UIButton fullWidth size="lg" icon={<Share2 />} onClick={() => void share()}>{t("friends.add.share")}</UIButton>}
            <UIButton fullWidth size={canShare ? "md" : "lg"} variant={canShare ? "secondary" : "primary"} icon={copied ? <Check /> : <Copy />} onClick={() => void copy()}>
              {t(copied ? "friends.add.copied" : "friends.add.copy")}
            </UIButton>
          </div>
          <p className="text-center text-sm text-muted">{t("friends.add.lasts")}</p>
          <p className="text-center text-sm text-ink">
            {t("friends.add.theySee", { name: friendName })}{" "}
            <button type="button" onClick={onChangeName} className="min-h-8 font-bold text-violet-700 hover:underline dark:text-violet-300">{t("friends.change")}</button>
          </p>
        </div>
      ) : !error && (
        <div className="flex justify-center py-10"><UISpinner size="md" label={t("friends.add.making")} /></div>
      )}

      <UIDisclosure heading={<span className="font-bold text-ink">{t("friends.add.haveCode")}</span>}>
        <form
          className="flex gap-2 p-3 pt-0"
          onSubmit={(event) => {
            event.preventDefault();
            if (code) onCode(code);
          }}
        >
          <input
            aria-label={t("friends.add.haveCode")}
            value={typed}
            onChange={(event) => setTyped(event.target.value.toUpperCase())}
            placeholder="KODA-XXXXXX"
            maxLength={11}
            autoCapitalize="characters"
            autoComplete="off"
            className="min-w-0 flex-1 rounded-2xl border-2 border-line bg-surface px-3 py-2.5 font-mono text-base font-bold uppercase text-ink outline-none focus:border-violet-500"
          />
          <UIButton type="submit" disabled={!code}>{t("friends.add.next")}</UIButton>
        </form>
      </UIDisclosure>

      {links && links.sent.length > 0 && (
        <UIDisclosure heading={<span className="font-bold text-ink">{t("friends.add.waitingLinks", { count: links.sent.length })}</span>}>
          <ul className="divide-y divide-line px-3 pb-2">
            {links.sent.map((invite) => (
              <li key={invite.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-sm text-muted">{t("friends.add.ends", { day: day(invite.expiresAt) })}</span>
                <UIButton size="sm" variant="secondary" onClick={() => void cancel(invite.id)}>{t("friends.add.cancelLink")}</UIButton>
              </li>
            ))}
          </ul>
        </UIDisclosure>
      )}
    </FriendsSubPage>
  );
}
