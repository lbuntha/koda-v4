import type { KodaMove } from "../CopyKoda";
import { KodaFullBody } from "../KodaFullBody";
import { Footprints, Rabbit } from "lucide-react";
import { useT } from "../../lib/i18n";
import { outfitStyle, WEARABLES, type Outfit } from "../../lib/wardrobe";
import type { MascotState } from "../../lib/kodaFace";
import type { KodaAvatarId } from "../../lib/kodaAvatarIds";
import { lazy, Suspense, useState } from "react";
import { currentLearnerId } from "../../lib/learnerProgress";
import { useOutfit } from "../../world/useOutfit";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { WearableIcon } from "./WearableIcon";
export { WearableIcon } from "./WearableIcon";

const DressingRoom = lazy(() => import("./DressingRoom"));


export function OutfitPreview({ label, outfit, avatar, pose, move, isolated = false }: {
  label: string;
  outfit?: Outfit;
  avatar?: KodaAvatarId;
  pose?: MascotState;
  /** null is an activity at rest. Outside activities the learner controls walking. */
  move?: KodaMove | null;
  isolated?: boolean;
}) {
  const { t } = useT();
  const [preview, setPreview] = useState<"walk" | "run" | null>(null);
  const selected = useKodaAvatar();
  const character = avatar ?? selected;
  const learner = isolated ? null : currentLearnerId();
  const colors: Outfit = { ...useOutfit(learner, character), ...outfit };
  const activity = move !== undefined;
  const fallback = activity ? <div className="relative h-full" role="img" aria-label={label}><KodaFullBody avatar={character} outfit={colors} /></div> : <div className="flex h-full flex-wrap items-center justify-center gap-1" role="img" aria-label={label}>
    {WEARABLES.map(kind => colors[kind] && <span key={kind} className="w-14"><WearableIcon kind={kind} color={colors[kind]} style={outfitStyle(colors, kind)} /></span>)}
  </div>;
  return <div className={`relative w-full overflow-hidden rounded-2xl bg-gradient-to-b from-violet-100 to-sky-50 ${activity ? "h-[clamp(8rem,24dvh,13rem)]" : "h-64"}`}>
    <Suspense fallback={fallback}>
      <DressingRoom label={label} outfit={colors} previewAvatar={character} pose={pose} move={activity ? move : preview} fallback={fallback} />
    </Suspense>
    {!activity && <div className="absolute inset-x-2 bottom-2 flex justify-between">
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
