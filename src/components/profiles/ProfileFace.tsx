import type { ReactNode } from "react";
import { KODA_PORTRAITS } from "../../assets/models/kodaAvatars";
import { kodaPictureId } from "../../lib/avatar";
import { AVATARS } from "../../lib/avatars";
import type { Profile } from "../../lib/profiles";
import { UIAvatar } from "../ui";

/** One colour a face, in the order they stand. Never yellow. */
const COLOURS = ["#12a594", "#f0659c", "#3d9df2", "#f47b3a", "#9b6ff5", "#37b26c"];
export const profileColour = (index: number): string => COLOURS[index % COLOURS.length];

/** A profile's picture on its own colour: people stand on the bottom edge, animals and robots float in the middle. */
export function ProfileFace({ profile, colour, className = "", children }: {
  profile: Profile;
  colour: string;
  className?: string;
  children?: ReactNode;
}) {
  const character = kodaPictureId(profile.avatarSeed);
  const stands = character && "country" in (AVATARS.find((a) => a.id === character) ?? {});
  return (
    <span className={`relative block aspect-square rounded-[22%] ${className}`} style={{ background: colour }}>
      {character ? (
        <img
          src={KODA_PORTRAITS[character]}
          alt=""
          draggable={false}
          className={stands ? "absolute inset-0 size-full rounded-[22%] object-contain object-bottom" : "absolute inset-[9%] size-[82%] object-contain"}
        />
      ) : (
        <span className="absolute inset-[12%]">
          <UIAvatar name={profile.name ?? "?"} seed={profile.avatarSeed} size="fill" decorative />
        </span>
      )}
      {children}
    </span>
  );
}
