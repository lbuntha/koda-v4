import { KODA_STANDING } from "../assets/models/kodaStanding";
import type { KodaAvatarId } from "../lib/kodaAvatarIds";

export interface KodaStandingProps {
  avatar?: KodaAvatarId;
  size?: number;
  className?: string;
}

/** Full character preview for onboarding and the shop. */
export function KodaStanding({ avatar = "bear", size = 24, className = "" }: KodaStandingProps) {
  return (
    <img
      src={KODA_STANDING[avatar]}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={`pointer-events-none shrink-0 object-contain ${className}`}
    />
  );
}
