import { useT } from "../../lib/i18n";
import type { OnlinePresenceView } from "../../lib/presence/useOnlinePresence";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { UIAvatar } from "../ui";

/** `onVisit`: a friend who is at home gets a Visit button. */
export function OnlineFriends({ view, onVisit }: { view: OnlinePresenceView; onVisit?(friend: { id: string; name: string }): void }) {
  const { t } = useT();
  if (view.connection !== "ready") {
    const message = view.connection === "sharingOff" ? "sharingHelp" : view.connection;
    return <p role="status" className="text-sm text-muted">{t(`friends.onlineFriends.${message}`)}</p>;
  }
  if (!view.friends.length) {
    return <p role="status" className="text-sm text-muted">{t("friends.onlineFriends.empty")}</p>;
  }

  return (
    <ul className="space-y-2">
      {view.friends.map((friend) => {
        const name = friend.nickname || t("world.city.friend");
        const label = friend.away ? t("friends.onlineFriends.away")
          : friend.state === "online" ? t("friends.onlineFriends.online")
          : friend.state === "idle" ? t("friends.onlineFriends.inCity")
          : friend.state === "arrived" ? t("world.city.waitingAt", { place: t(`world.city.place.${friend.place}`) })
          : friend.state === "entered" && friend.place === "school" ? t("friends.onlineFriends.school")
          : friend.state === "entered" && friend.place === "shop" ? t("friends.onlineFriends.shop")
          : t(`world.city.place.${friend.place}`);
        return (
          <li key={friend.id} className="flex min-w-0 items-center gap-3">
            <UIAvatar name={name} seed={friend.avatarSeed ?? undefined} size="sm" decorative />
            <div className="min-w-0">
              <p className="break-words text-sm font-bold text-ink">{name}</p>
              <p className="text-sm text-muted">{label}</p>
            </div>
            {onVisit && !friend.away && friend.state === "entered" && friend.place === "home" && (
              <GlassButton primary className="ml-auto shrink-0" onClick={() => onVisit({ id: friend.id, name })}>{t("world.house.visit.go")}</GlassButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}
