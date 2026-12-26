import React from "react";
import { UIAvatar } from "../../components/ui";
import { AVATAR_LOOK } from "./choices";

const SIZE = { md: "size-10 [&>svg]:size-5", lg: "size-14 [&>svg]:size-7", xl: "size-24 [&>svg]:size-12" } as const;

/** A player's picture: the animal they picked on its own colour, or their own Koda character. */
export const RoomAvatar: React.FC<{ avatar: string; name?: string; size?: keyof typeof SIZE }> = ({ avatar, name = "", size = "md" }) => {
  const look = AVATAR_LOOK[avatar];
  if (!look) {
    return <span className={`block shrink-0 ${SIZE[size]}`}><UIAvatar name={name} seed={avatar || undefined} size="fill" decorative /></span>;
  }
  const Icon = look.icon;
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full text-white ${look.tone} ${SIZE[size]}`}>
      <Icon />
    </span>
  );
};
