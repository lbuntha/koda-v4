import { useEffect, useRef, useState } from "react";
import { looksLike, type KodaAvatarId } from "../../lib/kodaAvatarIds";
import type { OnlineFriend, PresenceConnection, PresencePlace } from "../../lib/presence/types";

/** An approved buddy who is in the same place now. `place`: their corner of it (a seat, a stand); null while they look around. */
export interface FriendHere<Spot extends string = string> {
  id: string;
  name: string;
  avatar: KodaAvatarId;
  /** What they wear, by Shop item. */
  items: readonly string[];
  place: Spot | null;
  seed?: string;
}

/** A dropped request or a phone put down for a moment does not empty the seat. */
export const GRACE_MS = 20_000;

export const friendsAt = <Spot extends string>(friends: readonly OnlineFriend[], where: PresencePlace, unnamed: string): FriendHere<Spot>[] =>
  friends.flatMap((f) => !f.away && f.state === "entered" && f.place === where
    ? [{ id: f.id, name: f.nickname || unnamed, avatar: f.appearance?.avatar ?? looksLike(f.id), items: f.appearance?.items ?? [], place: (f.spot ?? null) as Spot | null, ...(f.avatarSeed ? { seed: f.avatarSeed } : {}) }]
    : []);

/**
 * The buddies in this place (the library, the Shop). One who went away, or whom a dropped connection
 * hides, stays for GRACE_MS; one who left or stopped sharing goes at once.
 */
export function useFriendsHere<Spot extends string>(view: { friends: readonly OnlineFriend[]; connection: PresenceConnection } | undefined, where: PresencePlace, unnamed: string): FriendHere<Spot>[] {
  const [shown, setShown] = useState<FriendHere<Spot>[]>([]);
  const seen = useRef(new Map<string, { friend: FriendHere<Spot>; at: number }>());
  const friends = view?.friends;
  const connection = view?.connection;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      const now = Date.now();
      const here = friendsAt<Spot>(friends ?? [], where, unnamed);
      for (const friend of here) seen.current.set(friend.id, { friend, at: now });
      let next = Infinity;
      for (const [id, { at }] of seen.current) {
        if (here.some((f) => f.id === id)) continue;
        const waiting = connection === "reconnecting" || (connection === "ready" && friends?.some((f) => f.id === id && f.away));
        if (!waiting || now - at >= GRACE_MS) seen.current.delete(id);
        else next = Math.min(next, at + GRACE_MS - now);
      }
      const all = [...seen.current.values()].map((s) => s.friend);
      /* The same buddies in the same seats: nothing to draw again. */
      setShown((old) => (JSON.stringify(old) === JSON.stringify(all) ? old : all));
      if (next < Infinity) timer = setTimeout(look, next);
    };
    look();
    return () => clearTimeout(timer);
  }, [friends, connection, where, unnamed]);
  return shown;
}

/** Somewhere in the building a buddy can be. */
export interface CompanySpot { x: number; y: number; z: number; yaw: number; floor: number; place: string }

/**
 * Which company seat each buddy takes: one beside the seat Koda would have in
 * the place they chose, else the nearest free one. Seats are kept, so nobody
 * jumps when another comes. A buddy looking around has none.
 */
export function seatFriends(friends: readonly Pick<FriendHere, "id" | "place">[], seats: readonly CompanySpot[], before: ReadonlyMap<string, number> = new Map()): Map<string, number> {
  const out = new Map<string, number>();
  const taken = new Set<number>();
  const give = (id: string, seat: number) => {
    if (seat < 0) return;
    out.set(id, seat);
    taken.add(seat);
  };
  for (const { id, place } of friends) {
    const old = before.get(id);
    if (place && old !== undefined && seats[old]?.place === place) give(id, old);
  }
  for (const { id, place } of friends) {
    if (!place || out.has(id)) continue;
    const beside = seats.findIndex((s, i) => s.place === place && !taken.has(i));
    const floor = seats.find((s) => s.place === place)?.floor;
    give(id, beside >= 0 ? beside : seats.findIndex((s, i) => s.floor === floor && !taken.has(i)));
  }
  return out;
}
