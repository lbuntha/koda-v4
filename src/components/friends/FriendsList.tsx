import { Plus } from "lucide-react";
import { useT } from "../../lib/i18n";
import type { Buddy, FriendLists } from "../../lib/leaderboardApi";
import { themeSystem } from "../../lib/themeSystem";
import { UIAvatar, UIButton, UIDisclosure } from "../ui";
import { FriendFace } from "./parts";

/** A family that used this child's link, waiting for a yes. */
export function FriendRequest({ friend, busy, onYes, onNotNow }: { friend: Buddy; busy: boolean; onYes(): void; onNotNow(): void }) {
  const { t } = useT();
  const name = friend.nickname ?? t("friends.aFriend");
  return (
    <div className="flex items-start gap-3 rounded-2xl border-2 border-violet-200 bg-violet-50 p-4 dark:border-violet-800 dark:bg-violet-950/40">
      <UIAvatar name={name} seed={friend.avatarSeed ?? undefined} size="lg" decorative />
      <div className="min-w-0 flex-1">
        <p className="break-words text-base font-bold leading-tight text-ink">{t("friends.wantsToBe", { name })}</p>
        <p className="mt-0.5 text-sm text-muted">{t("friends.usedYourLink")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <UIButton isLoading={busy} onClick={onYes}>{t("friends.yesAdd")}</UIButton>
          <UIButton variant="secondary" disabled={busy} onClick={onNotNow}>{t("friends.notNow")}</UIButton>
        </div>
      </div>
    </div>
  );
}

/** A child's friends as faces. A parent also gets Add, the waiting ones and the blocked ones. */
export function FriendsList({ title, lists, onPlay, manage }: {
  title: string;
  lists: FriendLists;
  /** A child taps a friend to play with them. */
  onPlay(friend: Buddy): void;
  manage?: { onAdd(): void; onOpen(friend: Buddy): void; onUnblock(friend: Buddy): void };
}) {
  const { t } = useT();
  const faces = manage ? [...lists.buddies, ...lists.waiting] : lists.buddies;
  return (
    <section aria-label={title} className={themeSystem.card("default", "space-y-3 p-4")}>
      <h2 className="text-lg font-bold leading-tight text-ink">{title}</h2>
      {faces.length === 0 && <p className="text-sm text-muted">{t(manage ? "friends.noneYet" : "friends.askParent")}</p>}
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {faces.map((friend) => (
          <li key={friend.relationshipId}>
            <FriendFace
              friend={friend}
              note={friend.status === "waiting" ? t("friends.waiting") : undefined}
              onOpen={() => (manage ? manage.onOpen(friend) : onPlay(friend))}
            />
          </li>
        ))}
        {manage && (
          <li>
            <button type="button" onClick={manage.onAdd} className="flex w-full flex-col items-center rounded-2xl p-1.5 text-center transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
              <span className="grid size-16 place-items-center rounded-full border-2 border-dashed border-violet-500 text-violet-600 dark:text-violet-300"><Plus className="size-7" aria-hidden="true" /></span>
              <span className="mt-1.5 block text-sm font-bold leading-tight text-violet-700 dark:text-violet-300">{t("friends.addFriend")}</span>
            </button>
          </li>
        )}
      </ul>
      {manage && lists.blocked.length > 0 && (
        <UIDisclosure heading={<span className="text-sm font-bold text-ink">{t("friends.blocked", { count: lists.blocked.length })}</span>}>
          <ul className="divide-y divide-line px-3 pb-2">
            {lists.blocked.map((friend) => (
              <li key={friend.relationshipId} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate text-sm font-semibold text-ink">{friend.nickname ?? t("friends.aFriend")}</span>
                <UIButton size="sm" variant="secondary" onClick={() => manage.onUnblock(friend)}>{t("friends.unblock")}</UIButton>
              </li>
            ))}
          </ul>
        </UIDisclosure>
      )}
    </section>
  );
}
