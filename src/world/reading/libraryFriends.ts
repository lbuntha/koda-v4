import { useEffect, useRef, useState } from "react";
import { KODA_AVATAR_IDS, type KodaAvatarId } from "../../lib/kodaAvatarIds";
import type { ReadingPlace } from "../../lib/libraryDesign";
import type { OnlineFriend, PresenceConnection } from "../../lib/presence/types";
import type { Seat } from "./libraryPlan";

/** An approved buddy who is in the library now. `place`: where they sit; null while they look around. */
export interface LibraryFriend {
  id: string;
  name: string;
  avatar: KodaAvatarId;
  /** What they wear, by Shop item. */
  items: readonly string[];
  place: ReadingPlace | null;
  seed?: string;
}

/** A dropped request or a phone put down for a moment does not empty the seat. */
export const GRACE_MS = 20_000;

/** A buddy who shares no look still sits there, always as the same Koda. */
const looksLike = (id: string): KodaAvatarId => KODA_AVATAR_IDS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % KODA_AVATAR_IDS.length];

export const libraryFriends = (friends: readonly OnlineFriend[], unnamed: string): LibraryFriend[] =>
  friends.flatMap((f) => !f.away && f.state === "entered" && f.place === "library"
    ? [{ id: f.id, name: f.nickname || unnamed, avatar: f.appearance?.avatar ?? looksLike(f.id), items: f.appearance?.items ?? [], place: f.spot ?? null, ...(f.avatarSeed ? { seed: f.avatarSeed } : {}) }]
    : []);

/**
 * The buddies in the library. One who went away, or whom a dropped connection
 * hides, stays for GRACE_MS; one who left or stopped sharing goes at once.
 */
export function useLibraryFriends(view: { friends: readonly OnlineFriend[]; connection: PresenceConnection } | undefined, unnamed: string): LibraryFriend[] {
  const [shown, setShown] = useState<LibraryFriend[]>([]);
  const seen = useRef(new Map<string, { friend: LibraryFriend; at: number }>());
  const friends = view?.friends;
  const connection = view?.connection;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      const now = Date.now();
      const here = libraryFriends(friends ?? [], unnamed);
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
  }, [friends, connection, unnamed]);
  return shown;
}

/**
 * Which company seat each buddy takes: one beside the seat Koda would have in
 * the place they chose, else the nearest free one. Seats are kept, so nobody
 * jumps when another comes. A buddy looking around has none.
 */
export function seatFriends(friends: readonly Pick<LibraryFriend, "id" | "place">[], seats: readonly Seat[], before: ReadonlyMap<string, number> = new Map()): Map<string, number> {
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
