import type { ReactNode } from "react";
import { useNickname } from "../../rebus/group/NicknamePicker";
import { RoomAvatar } from "../../rebus/group/RoomAvatar";

/** A player as other players see them: a big round face, a name, and one line under it. */
export function PlayerFace({ name, avatar, note, ring = "none" }: {
  name: string;
  avatar: string;
  note?: ReactNode;
  /** Green for here or a full score; waiting gently pulses. */
  ring?: "none" | "here" | "waiting";
}) {
  const show = useNickname();
  const edge = ring === "here" ? "ring-4 ring-emerald-500" : ring === "waiting" ? "ring-4 ring-violet-300 animate-pulse motion-reduce:animate-none" : "";
  return (
    <span className="flex min-w-0 flex-col items-center text-center">
      <span className={`rounded-full ${edge}`}><RoomAvatar avatar={avatar} name={show(name)} size="xl" /></span>
      <span className="mt-2 block max-w-full break-words text-base font-bold leading-tight text-ink">{show(name)}</span>
      {note && <span className="block text-sm text-muted">{note}</span>}
    </span>
  );
}
