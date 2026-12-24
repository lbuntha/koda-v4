import { Hand, LogOut, Music } from "lucide-react";
import { useT } from "../../lib/i18n";
import type { HouseAct, HouseGuest } from "../../lib/presence/houseVisits";
import { UIAvatar } from "../../components/ui";
import { GlassBubble } from "../../skills/kit/world3d/ui/GlassBubble";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";

/** Somebody knocked: let them in, or not now. Only the child who lives here decides. */
export function KnockBubble({ guest, onAnswer }: { guest: HouseGuest; onAnswer(friend: string, allow: boolean): void }) {
  const { t } = useT();
  const name = guest.nickname || t("world.city.friend");
  return (
    <GlassBubble title={t("world.house.visit.atDoor", { name })} actions={[
      { label: t("world.house.visit.comeIn"), primary: true, big: true, onClick: () => onAnswer(guest.id, true) },
      { label: t("world.house.visit.notNow"), onClick: () => onAnswer(guest.id, false) },
    ]}>
      <div className="mt-2 flex justify-center"><UIAvatar name={name} seed={guest.avatarSeed ?? undefined} size="md" decorative /></div>
    </GlassBubble>
  );
}

/** Wave or dance to each other: the only things friends can say here. */
export function ActButtons({ onAct }: { onAct(kind: HouseAct["kind"]): void }) {
  const { t } = useT();
  return (
    <div className="grid grid-cols-2 gap-2">
      <GlassButton wide icon={<Hand />} onClick={() => onAct("wave")}>{t("world.house.visit.wave")}</GlassButton>
      <GlassButton wide icon={<Music />} onClick={() => onAct("dance")}>{t("world.house.visit.dance")}</GlassButton>
    </div>
  );
}

/** Who is in the house now, on the child's own card: greet them, or say goodbye. */
export function GuestsHere({ guests, onAct, onBye }: { guests: readonly HouseGuest[]; onAct(kind: HouseAct["kind"]): void; onBye(friend: string): void }) {
  const { t } = useT();
  return (
    <div className="space-y-2 rounded-2xl bg-white/45 p-2.5">
      {guests.map((g) => {
        const name = g.nickname || t("world.city.friend");
        return (
          <div key={g.id} className="flex items-center gap-2">
            <UIAvatar name={name} seed={g.avatarSeed ?? undefined} size="sm" decorative />
            <p className="min-w-0 flex-1 text-sm font-bold text-ink [overflow-wrap:anywhere]">{t("world.house.visit.here", { name })}</p>
            <GlassButton quiet icon={<LogOut />} onClick={() => onBye(g.id)}>{t("world.house.visit.bye")}</GlassButton>
          </div>
        );
      })}
      <ActButtons onAct={onAct} />
    </div>
  );
}
