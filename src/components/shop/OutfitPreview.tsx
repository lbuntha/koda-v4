import type { KodaMove } from "../CopyKoda";
import { KodaFullBody } from "../KodaFullBody";
import { Glasses, Shirt, Footprints } from "lucide-react";
import { useT } from "../../lib/i18n";
import { WEARABLES, type Outfit } from "../../lib/wardrobe";
import type { MascotState } from "../../lib/kodaFace";
import type { KodaAvatarId } from "../../lib/kodaAvatarIds";
import { lazy, Suspense, useState } from "react";
import { currentLearnerId } from "../../lib/learnerProgress";
import { useWornItem } from "../../lib/shop";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { AVATAR_CLOTHES } from "../../skills/kit/world3d/avatar/clothes";

const DressingRoom = lazy(() => import("./DressingRoom"));


export function WearableIcon({ kind, color }: { kind: keyof Outfit; color: string }) {
  return (
    <svg viewBox="0 0 80 80" className="aspect-square w-full rounded-2xl bg-violet-50" aria-hidden>
      {kind === "hat" ? <g fill={color}>
        <path d="M10 46a30 30 0 0 1 60 0Z" /><ellipse cx="40" cy="49" rx="36" ry="9" />
        <circle cx="40" cy="30" r="6" fill="#f9a8c9" />
      </g> : kind === "glasses" ? <Glasses x={9} y={9} width={62} height={62} color={color} />
      : kind === "top" ? <Shirt x={10} y={10} width={60} height={60} fill={color} color={color} />
      : kind === "pants" ? <>
        <path fill={color} d="M18 10H62L66 65Q66 70 61 70H49L40 30L31 70H19Q14 70 14 65Z" />
        <path stroke="white" strokeWidth="4" opacity=".7" d="M18 17H62M16 63H32M48 63H64" />
      </> : [0, 31].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path fill={color} d="M10 24H28Q29 38 37 41Q44 44 41 56H8Z" />
          <path stroke="white" strokeWidth="4" d="M8 52H41M21 33H30M23 39H34" />
        </g>
      ))}
    </svg>
  );
}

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
  const [walk, setWalk] = useState(false);
  const selected = useKodaAvatar();
  const character = avatar ?? selected;
  const learner = isolated ? null : currentLearnerId();
  const base = AVATAR_CLOTHES[character];
  const colors: Outfit = {
    hat: useWornItem(learner, "hat")?.value,
    glasses: useWornItem(learner, "glasses")?.value,
    top: useWornItem(learner, "top")?.value,
    pants: useWornItem(learner, "pants")?.value ?? base.suit,
    shoes: useWornItem(learner, "shoes")?.value ?? base.shoe,
    ...outfit,
  };
  const activity = move !== undefined;
  const fallback = activity ? <div className="relative h-full" role="img" aria-label={label}><KodaFullBody avatar={character} outfit={colors} /></div> : <div className="flex h-full flex-wrap items-center justify-center gap-1" role="img" aria-label={label}>
    {WEARABLES.map(kind => colors[kind] && <span key={kind} className="w-14"><WearableIcon kind={kind} color={colors[kind]} /></span>)}
  </div>;
  return <div className={`relative w-full overflow-hidden rounded-2xl bg-gradient-to-b from-violet-100 to-sky-50 ${activity ? "h-[clamp(8rem,24dvh,13rem)]" : "h-64"}`}>
    <Suspense fallback={fallback}>
      <DressingRoom label={label} outfit={colors} previewAvatar={character} pose={pose} move={move} walk={activity ? move === "walk" : walk} fallback={fallback} />
    </Suspense>
    {!activity && <button type="button" aria-pressed={walk} onClick={() => setWalk(!walk)}
      className={`absolute bottom-2 right-2 flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold shadow-sm ${walk ? "bg-violet-700 text-white" : "bg-white text-violet-800"}`}>
      <Footprints size={15} aria-hidden />{t("shop.wardrobe.walk")}
    </button>}
  </div>;
}
