import { useState } from "react";
import { ArrowLeft, Bot, Flower2, Lock, Music, Shirt } from "lucide-react";
import { CoinLedger } from "../../lib/coinLedger";
import { useT } from "../../lib/i18n";
import type { MascotState } from "../../lib/kodaFace";
import { bonusGames, BONUS_GAMES, useRoomRewards, type BonusGame } from "../../lib/roomRewards";
import { studyGateNow, useStudyGate } from "../../lib/sessionTime";
import { DANCE_STYLES, type DanceMove, type DanceStyleId } from "../../skills/kit/world3d/activities/dance";
import { glassTile } from "../../skills/kit/world3d/ui/glass";
import { DanceBreak } from "./DanceBreak";

const ICON: Record<DanceStyleId, typeof Music> = { koda: Music, robot: Bot, romvong: Flower2 };

/**
 * The play mat: Dance with Koda, a movement break. Koda's own dance is free;
 * a toy box from the room's Shop unlocks another dance, on every device that
 * has received the purchase. A locked dance takes the child to its toy box.
 */
export function PlayPanel({ learner, initialDance, onDressUp, onShopItem, onDance, onPose, onPlan, onBreak }: {
  learner: string;
  initialDance?: BonusGame;
  onDressUp?(): void;
  onShopItem(id: string): void;
  onDance(move: DanceMove): void;
  onPose(pose: MascotState): void;
  /** Go to Today's plan after the dance, when the page can. */
  onPlan?(): void;
  /** A whole dance was done: a break was taken. */
  onBreak?(): void;
}) {
  const { t } = useT();
  const { owned, available } = useRoomRewards(learner);
  const gate = useStudyGate();
  /* A dance belongs to the child who opened it: another child on this device starts at the list. */
  const [open_, setOpen] = useState<{ learner: string; style: DanceStyleId } | null>(() =>
    initialDance && !gate.closed && owned.has(BONUS_GAMES[initialDance]) ? { learner, style: initialDance } : null);
  const dancing = open_?.learner === learner ? open_.style : null;
  const setDancing = (style: DanceStyleId | null) => setOpen(style ? { learner, style } : null);
  if (gate.closed) return <p role="status">{t("missions.paused")}</p>;

  const prizes = bonusGames.flatMap((style) => {
    const id = BONUS_GAMES[style];
    if (!owned.has(id) && !available(id)) return [];
    return [{ style, id, locked: !owned.has(id) }];
  });
  const open = (style: DanceStyleId, id?: string) => {
    if (studyGateNow().closed) return;
    if (!id || CoinLedger.ownedIds(learner).has(id)) setDancing(style);
    else if (available(id)) onShopItem(id);
  };

  if (dancing) {
    return (
      <div className="flex flex-col gap-2">
        <button type="button" onClick={() => { setDancing(null); onPose("idle"); }}
          className="koda-press -mt-1 inline-flex min-h-9 items-center gap-1.5 self-start rounded-full px-2 text-sm font-bold text-violet-800 hover:bg-white/60">
          <ArrowLeft className="size-4" aria-hidden />{t("world.dance.all")}
        </button>
        <DanceBreak key={`${learner}-${dancing}`} style={DANCE_STYLES[dancing]} onDance={onDance} onPose={onPose} onDone={() => onBreak?.()} onPlan={onPlan} />
      </div>
    );
  }

  const rows: { style: DanceStyleId; id?: string; locked: boolean }[] = [{ style: "koda", locked: false }, ...prizes];
  return (
    <div className="flex flex-col gap-3">
      {onDressUp && <button type="button" onClick={onDressUp} className={`${glassTile()} flex min-h-14 items-center gap-3 px-3 text-left font-bold text-violet-900`}>
        <Shirt aria-hidden className="size-6" />{t("world.home.do.wardrobe")}
      </button>}
      <p className="text-sm font-semibold text-slate-700">{t("world.dance.intro")}</p>
      <ul className="flex flex-col gap-2">
        {rows.map(({ style, id, locked }) => {
          const Icon = ICON[style];
          return (
            <li key={style}>
              <button type="button" onClick={() => open(style, id)} className={`${glassTile()} flex min-h-16 w-full items-center gap-3 px-3 text-left`}>
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700"><Icon className="size-6" aria-hidden /></span>
                <span className="flex-1 text-[15px] font-extrabold text-slate-900">{t(`world.dance.style.${style}`)}</span>
                {locked && <span className="flex items-center gap-1 text-xs font-bold text-slate-600"><Lock className="size-4" aria-hidden />{t("roomGoal.locked")}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
