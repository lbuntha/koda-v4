import { UIAvatar } from "../../components/ui";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GLASS_NOTE } from "../../skills/kit/world3d/ui/glass";
import type { FriendHere } from "./friendsHere";

/** The buddies in this place: who, where they are, and a button to go to them. */
export function FriendsHereList<Spot extends string>({ friends, where, join, joinLabel, looking, empty, onJoin }: {
  friends: readonly FriendHere<Spot>[];
  /** "On the sofa · First floor", or null when that spot is not here. */
  where(spot: Spot): string | null;
  join: string;
  joinLabel(name: string): string;
  looking: string;
  empty: string;
  onJoin(friend: FriendHere<Spot>): void;
}) {
  return (
    <ul className="space-y-2">
      {friends.map((f) => {
        const at = f.place ? where(f.place) : null;
        return (
          <li key={f.id} className={`${GLASS_NOTE} flex items-center gap-3`}>
            <UIAvatar name={f.name} seed={f.seed} size="sm" decorative />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-black text-ink">{f.name}</p>
              <p className="text-xs font-semibold text-slate-700">{at ?? looking}</p>
            </div>
            {at && <GlassButton primary aria-label={joinLabel(f.name)} onClick={() => onJoin(f)}>{join}</GlassButton>}
          </li>
        );
      })}
      {!friends.length && <li className={GLASS_NOTE}>{empty}</li>}
    </ul>
  );
}
