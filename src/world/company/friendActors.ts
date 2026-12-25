import type { Object3D, PerspectiveCamera } from "three";
import { outfitFromItems } from "../../lib/wardrobe";
import { ShopAPI } from "../../lib/shop";
import type { RoomKit } from "../../skills/kit/world3d/house/roomKit";
import type { Actor } from "../../skills/kit/world3d/avatar/actor";
import type { MeetingNow } from "../../skills/kit/world3d/activities/meeting";
import { createReader, type Reader } from "../../skills/kit/world3d/avatar/reader";
import { cityLabels } from "../city/cityLabels";
import { createFriendHello, FRIEND_TONE as TONE, type Greeting } from "./friendHello";
import { seatFriends, type CompanySpot, type FriendHere } from "./friendsHere";

const POP_SECONDS = 0.4;

interface Guest { friend: FriendHere; key: string; spot: string; floor: number; reader?: Reader; load: AbortController; age: number; tag?: Object3D; x: number; z: number; yaw: number }

/**
 * Real buddies in the same place, each as their own Koda with their name above.
 * They take the company's spots (`onSeats` says which, so nobody shares one): a
 * seat in the library, a stand in the Shop. While they look around they stand
 * at a `browsing` spot on the ground floor. Koda and they greet each other
 * (`createFriendHello`): draw the pose `update` answers with over Koda's own.
 */
export function createFriendActors(kit: RoomKit, { koda, me, root, camera, host, seats, browsing, levels, shopping = false, most, size, onSeats, onCome, onGo }: {
  koda: Actor;
  /** Koda as drawn: what Koda says hangs above it. */
  me: Object3D;
  root: Object3D;
  camera: PerspectiveCamera;
  host?: HTMLElement;
  seats: readonly CompanySpot[];
  browsing: readonly { x: number; z: number; yaw: number }[];
  /** How high each floor is. */
  levels: readonly number[];
  /** Everyone stands, with nothing in their paws (a shop), instead of reading. */
  shopping?: boolean;
  /** At most this many are drawn. */
  most: number;
  size: number;
  onSeats(taken: ReadonlySet<number>): void;
  onCome(id: string, object: Object3D, at: { x: number; z: number; floor: number }): void;
  onGo(id: string, object: Object3D): void;
}) {
  const guests = new Map<string, Guest>();
  const labels = cityLabels(kit.three, camera, host);
  let sat = new Map<string, number>();
  const hello = createFriendHello({
    koda, me, motion: kit.motion, labels, height: 1.85,
    person(id) {
      const g = guests.get(id);
      return g?.reader && {
        name: g.friend.name,
        tag: g.tag,
        answer(at) {
          const turn = Math.atan2(at.x - g.x, at.z - g.z) - g.yaw;
          g.reader?.hello(Math.atan2(Math.sin(turn), Math.cos(turn)));
        },
      };
    },
  });

  const leave = (g: Guest) => {
    g.load.abort();
    if (g.tag) labels.remove(g.tag);
    if (g.reader) {
      onGo(g.friend.id, g.reader.root);
      g.reader.dispose();
    }
    guests.delete(g.friend.id);
  };

  return {
    set(friends: readonly FriendHere[], greeting?: Greeting) {
      hello.say(greeting);
      const shown = friends.slice(0, most);
      sat = seatFriends(shown, seats, sat);
      onSeats(new Set(sat.values()));
      for (const g of [...guests.values()]) if (!shown.some((f) => f.id === g.friend.id)) leave(g);
      let standing = 0;
      for (const friend of shown) {
        const n = sat.get(friend.id);
        const at = n === undefined ? { ...browsing[standing++ % browsing.length], y: 0, floor: 0 } : seats[n];
        const spot = n === undefined ? `by:${at.x}` : `seat:${n}`;
        const key = JSON.stringify([friend.avatar, friend.items, friend.name, spot]);
        const old = guests.get(friend.id);
        if (old?.key === key) continue;
        if (old) leave(old);
        const guest: Guest = { friend, key, spot, floor: at.floor, load: new AbortController(), age: 0, x: at.x, z: at.z, yaw: at.yaw };
        guests.set(friend.id, guest);
        const outfit = outfitFromItems(friend.items.map((id) => ShopAPI.item(id)));
        void createReader(kit, { avatar: friend.avatar, outfit, standing: shopping || n === undefined, book: shopping ? null : TONE }, guest.load.signal, guests.size).catch(() => null).then((reader) => {
          if (guest.load.signal.aborted) return reader?.dispose();
          if (!reader) return;
          guest.reader = reader;
          reader.root.position.set(at.x, at.y + levels[at.floor], at.z);
          reader.root.rotation.y = at.yaw;
          reader.root.scale.setScalar(kit.motion ? 0.01 : size);
          root.add(reader.root);
          guest.tag = labels.add(friend.name, TONE, shopping || n === undefined ? 1.75 : 1.4);
          reader.root.add(guest.tag);
          onCome(friend.id, reader.root, at);
        });
      }
    },
    /** The child tapped this buddy. */
    greet: (id: string) => hello.greet(id),
    /** After Koda's step. `level`: the floor in view (names on the others wait), or null for all. */
    update(dt: number, level: number | null, now: MeetingNow) {
      for (const g of guests.values()) {
        if (!g.reader) continue;
        g.reader.update(dt);
        if (g.age < POP_SECONDS) {
          g.age += dt;
          const t = Math.min(1, g.age / POP_SECONDS) - 1;
          if (kit.motion) g.reader.root.scale.setScalar(size * Math.max(0.01, 1 + 2.4 * t * t * t + 1.4 * t * t));
        }
        if (g.tag) g.tag.visible = (level === null || g.floor === level) && g.reader.root.visible;
      }
      const here = [...guests.values()].flatMap((g) => (g.reader && g.age >= POP_SECONDS ? [{ id: g.friend.id, x: g.x, z: g.z, floor: g.floor }] : []));
      const pose = hello.update(dt, here, now);
      if (guests.size || hello.speaking()) labels.update();
      return pose;
    },
    dispose() {
      hello.stop();
      for (const g of [...guests.values()]) leave(g);
      labels.dispose();
    },
  };
}
