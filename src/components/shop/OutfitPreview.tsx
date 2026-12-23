import { useShop, type RoomTheme } from "../../lib/shop";
import type { KodaMove } from "../kodaMove";
import { KodaFullBody } from "../KodaFullBody";
import { Footprints, Rabbit, RotateCcw, RotateCw } from "lucide-react";
import { useT } from "../../lib/i18n";
import type { Outfit } from "../../lib/wardrobe";
import type { MascotState } from "../../lib/kodaFace";
import type { KodaAvatarId } from "../../lib/kodaAvatarIds";
import { lazy, Suspense, useState } from "react";
import { currentLearnerId } from "../../lib/learnerProgress";
import { useOutfit } from "../../world/useOutfit";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import type { PlaceHandle } from "../../skills/kit/world3d/World3D";
export { WearableIcon } from "./WearableIcon";

const DressingRoom = lazy(() => import("./DressingRoom"));


export function OutfitPreview({ theme, label, outfit, avatar, pose, move, onPick, learnerId, isolated = false }: {
  theme?: RoomTheme;
  label: string;
  outfit?: Outfit;
  avatar?: KodaAvatarId;
  pose?: MascotState;
  /** null is an activity at rest. Outside activities the learner controls walking. */
  move?: KodaMove | null;
  isolated?: boolean;
  learnerId?: string;
  onPick?(id: string): void;
}) {
  const { t } = useT();
  const [preview, setPreview] = useState<"walk" | "run" | null>(null);
  const [room, setRoom] = useState<PlaceHandle | null>(null);
  const shop = useShop();
  const activeTheme = theme ?? shop.roomTheme;
  const selected = useKodaAvatar();
  const character = avatar ?? selected;
  const learner = isolated ? null : learnerId ?? currentLearnerId();
  const colors: Outfit = { ...useOutfit(learner, character), ...outfit };
  const activity = move !== undefined;
  const fallback = <div className="relative h-full overflow-hidden bg-gradient-to-b from-orange-100 via-rose-100 to-amber-100" role="img" aria-label={label}>
    <div className="absolute bottom-0 h-[23%] w-full bg-orange-200/80" />
    <div className="absolute inset-x-[26%] bottom-[4%] h-[14%] rounded-[50%] border-4 border-white/70 bg-violet-200 shadow-md" />
    <div className="absolute inset-0"><KodaFullBody avatar={character} outfit={colors} /></div>
  </div>;
  return <div className={`relative w-full overflow-hidden rounded-2xl bg-gradient-to-b from-violet-100 to-sky-50 ${onPick ? "h-full" : activity ? "h-[clamp(8rem,24dvh,13rem)]" : "h-64 [@media(max-height:739px)]:h-[clamp(10rem,27dvh,16rem)]"}`}>
    <Suspense fallback={fallback}>
      <DressingRoom key={activeTheme} theme={activeTheme} onPick={onPick} onReady={setRoom} onLost={() => setRoom(null)} label={label} outfit={colors} previewAvatar={character} pose={pose} move={activity ? move : preview} fallback={fallback} />
    </Suspense>
    {!activity && room?.turnKoda && <>
      {([-1, 1] as const).map(sign => {
        const Icon = sign === -1 ? RotateCcw : RotateCw;
        return <button key={sign} type="button" aria-label={t(sign === -1 ? "shop.tryOn.left" : "shop.tryOn.right")}
          className={`absolute ${onPick ? "top-2" : "top-1/2 -translate-y-1/2"} grid size-11 place-items-center rounded-full bg-white/95 text-violet-800 shadow-md active:scale-95 ${sign === -1 ? "left-2" : "right-2"}`}
          onClick={() => room.turnKoda?.(sign * Math.PI / 4)}><Icon size={20} aria-hidden /></button>;
      })}
    </>}
    {!activity && room && <div className="absolute inset-x-2 bottom-2 flex justify-between">
      {(["walk", "run"] as const).map(action => {
        const Icon = action === "walk" ? Footprints : Rabbit;
        return <button key={action} type="button" aria-pressed={preview === action}
          onClick={() => setPreview(preview === action ? null : action)}
          className={`flex min-h-10 items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold shadow-sm ${preview === action ? "bg-violet-700 text-white" : "bg-white text-violet-800"}`}>
          <Icon size={15} aria-hidden />{t(`shop.wardrobe.${action}`)}
        </button>;
      })}
    </div>}
  </div>;
}
