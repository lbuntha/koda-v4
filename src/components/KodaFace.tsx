import { KODA_PORTRAITS } from "../assets/models/kodaAvatars";
import type { KodaAvatarId } from "../lib/kodaAvatarIds";

export interface KodaFaceProps {
  avatar?: KodaAvatarId;
  size?: number;
  className?: string;
}

/** The same character as the 3D avatar, rendered as a portrait for small icons. */
export function KodaFace({ avatar = "bear", size = 24, className = "" }: KodaFaceProps) {
  return (
    <img
      src={KODA_PORTRAITS[avatar]}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={`pointer-events-none shrink-0 object-contain ${className}`}
    />
  );
}
