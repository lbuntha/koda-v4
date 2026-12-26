import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { formatDate, useT } from "../../lib/i18n";
import type { Buddy } from "../../lib/leaderboardApi";
import { themeSystem } from "../../lib/themeSystem";
import { UIAvatar, UIButton, UIDialog } from "../ui";
import { FriendsSubPage } from "./parts";

export type FriendAction = "remove" | "block";

/** One friend: play together, or, one step away from a stray tap, remove or block. */
export function FriendDetails({ friend, onPlay, onAct, onBack }: {
  friend: Buddy;
  /** The child playing taps this; a parent looking after the list has nobody to play as. */
  onPlay?(): void;
  onAct(action: FriendAction): void;
  onBack(): void;
}) {
  const { t } = useT();
  const [asking, setAsking] = useState<FriendAction | null>(null);
  const name = friend.nickname ?? t("friends.aFriend");
  const waiting = friend.status === "waiting";
  const remove = waiting ? "cancel" : "remove";
  const wording = asking === "block" ? "block" : remove;
  const row = (action: FriendAction, key: string, danger = false) => (
    <button type="button" onClick={() => setAsking(action)} className={themeSystem.list.rowTap}>
      <span className="min-w-0">
        <span className={`block text-sm font-bold ${danger ? "text-rose-600 dark:text-rose-400" : "text-ink"}`}>{t(`friends.one.${key}`)}</span>
        <span className="block text-xs text-muted">{t(`friends.one.${key}Note`, { name })}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden="true" />
    </button>
  );

  return (
    <FriendsSubPage title={name} onBack={onBack}>
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="size-28"><UIAvatar name={name} seed={friend.avatarSeed ?? undefined} size="fill" decorative /></span>
        <p className="text-sm text-muted">
          {waiting
            ? t("friends.one.waiting")
            : t("friends.one.since", { date: formatDate(friend.connectedAt, { day: "numeric", month: "long", year: "numeric" }) })}
        </p>
      </div>
      {!waiting && onPlay && <UIButton fullWidth size="lg" onClick={onPlay}>{t("friends.playTogether")}</UIButton>}
      <div className={themeSystem.list.group}>
        {row("remove", remove)}
        {!waiting && row("block", "block", true)}
      </div>
      <UIDialog
        isOpen={asking !== null}
        onClose={() => setAsking(null)}
        title={t(`friends.one.${wording}Ask`, { name })}
        description={t(`friends.one.${wording}Note`, { name })}
        confirmText={t(`friends.one.${wording}`)}
        onConfirm={() => asking && onAct(asking)}
        variant="danger"
      />
    </FriendsSubPage>
  );
}
