import { useMemo } from "react";
import { kodaPictureId } from "../lib/avatar";
import type { KodaAvatarId } from "../lib/kodaAvatarIds";
import { useMyPicture } from "../lib/myPicture";
import { currentLearnerId } from "../lib/learnerProgress";
import { useShopTick } from "../lib/shop";
import { currentOutfit } from "../skills/kit/world3d/avatar/outfit";
import { KodaFullBody } from "./KodaFullBody";

/** Keep the learner's clothes and companion visible without a WebGL scene. */
export function DressedKoda({ avatar, size }: { avatar: KodaAvatarId; size: number | string }) {
  const tick = useShopTick();
  const learner = currentLearnerId();
  const outfit = useMemo(() => currentOutfit(learner), [tick, learner]);
  return (
    <span className="pointer-events-none relative block shrink-0" style={{ width: size, height: size }}>
      <KodaFullBody avatar={avatar} outfit={outfit} />
    </span>
  );
}

export function MyKodaBody({ size }: { size: number | string }) {
  const avatar = kodaPictureId(useMyPicture()) ?? "bear";
  return <DressedKoda avatar={avatar} size={size} />;
}
