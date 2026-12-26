import { floorRoute, type WalkingFloor } from "./floorRoute";
import { roadRoute, validPath, type Roads } from "./roads";
import type { Object3D } from "three";
import type { Actor } from "../avatar/actor";
import type { Vec3 } from "../physics";
import type { Door } from "../props/door";
import type { Portal } from "../props/portal";
import { planRoute, type Obstacle } from "./route";

/**
 * Koda's activities: everyday things Koda does in a place (walk round the
 * furniture, go through a door, step into a portal), built from the standard
 * moves and the kit's props. A place calls one and awaits it; a script runs
 * them by name through `activityActions`. Reduced motion: Koda is there at once.
 */
export interface ActivityEnv {
  actor: Actor;
  motion: boolean;
  /** The space Koda walks in (the place's root). */
  space: Object3D;
  /** Things Koda walks round. */
  obstacles?: readonly Obstacle[];
  /** Indoor layout, including walls and individual furniture parts. */
  floor?: WalkingFloor;
  /**
   * Is this trip still the one Koda is on? When the child picks somewhere
   * else, the old trip stops where it is (no door opens, nobody hides).
   */
  live?(): boolean;
  /** Paths to keep to (no cutting across the grass); none = walk round obstacles. */
  roads?: Roads;
  /** Speed for a trip of this length (a big place: jog the long trips). Default: a walk. */
  pace?(distance: number): number;
  /** Who is walking (for taking turns at a door). Default "koda". */
  who?: string;
}

/**
 * Wait for a turn at the door, first come first served. Someone already in
 * line waits a step aside (not in the doorway), then walks up when it is its
 * turn. False if the trip was given up while waiting (the place left the line).
 */
async function takeTurn(env: ActivityEnv, door: Door, front: Vec3): Promise<boolean> {
  const who = env.who ?? "koda";
  const turn = door.claim(who);
  const ahead = door.ahead(who);
  if (ahead > 0 && env.motion) {
    /* Aside: back from the door and to one side, a little further for each one ahead. */
    const yaw = door.inward;
    const side = ahead % 2 ? 1 : -1;
    const back = door.approach(1.3, env.space);
    const aside = { x: back.x + Math.cos(yaw) * side * (0.8 + ahead * 0.3), y: 0, z: back.z - Math.sin(yaw) * side * (0.8 + ahead * 0.3) };
    await walkAround(env, aside);
    if (gone(env)) return door.release(who), false;
    await env.actor.lookAt(front);
  }
  await turn;
  if (gone(env)) return door.release(who), false;
  if (ahead > 0 && env.motion) await walkAround(env, front);
  return !gone(env) || (door.release(who), false);
}

const yawTo = (from: Vec3, to: Vec3) => Math.atan2(to.x - from.x, to.z - from.z);

/** Walk to a spot, round anything in the way, without stopping at the corners. */
export function walkAround(env: ActivityEnv, to: Vec3, speed?: number): Promise<void> {
  const here = env.floor ? env.actor.walkStart() : env.actor.pose();
  if (env.floor) {
    const route = floorRoute(here, to, env.floor);
    if (!env.motion) {
      env.actor.place(route[route.length - 1], here.yaw);
      return Promise.resolve();
    }
    return followRoute(env, here, route, speed);
  }
  let route: Vec3[];
  if (env.roads) {
    const onRoads = roadRoute(env.roads, here, to).map((p) => ({ x: p.x, y: env.roads?.height?.(p) ?? 0, z: p.z }));
    /* Onto the roads round anything in the way (from behind a building, not through it). */
    route = onRoads.length > 1 ? [...planRoute(here, onRoads[0], env.obstacles ?? []), ...onRoads.slice(1)] : onRoads;
    if (!route.length || (env.roads.allows && !validPath(here, route, env.roads.allows))) {
      env.actor.place(env.actor.pose(), here.yaw);
      return Promise.resolve();
    }
  } else route = planRoute(here, to, env.obstacles ?? []);
  if (!env.motion) {
    env.actor.place({ ...to, y: env.roads?.height?.(to) ?? to.y ?? 0 }, here.yaw);
    return Promise.resolve();
  }
  return followRoute(env, here, route, speed);
}

function followRoute(env: ActivityEnv, here: { x: number; z: number }, route: Vec3[], speed?: number) {
  let length = 0;
  route.reduce<{ x: number; z: number }>((from, p) => ((length += Math.hypot(p.x - from.x, p.z - from.z)), p), here);
  return env.actor.walkPath(route, speed ?? env.pace?.(length));
}

/** The child picked somewhere else: this trip is over. */
const gone = (env: ActivityEnv) => env.live !== undefined && !env.live();

/**
 * Through a door: walk up to it, turn to it, open it (it swings away from
 * Koda), walk through to the far side, and close it behind. `hide` runs once
 * Koda is through (the place may then leave, or Koda is out of sight).
 */
export async function goThroughDoor(env: ActivityEnv, door: Door, opts: { hide?(): void; closeBehind?: boolean } = {}): Promise<void> {
  const front = door.approach(0.55, env.space);
  const through = door.beyond(0.75, env.space);
  if (!env.motion) {
    if (env.roads && !roadRoute(env.roads, env.actor.pose(), front).length) return;
    env.actor.place(through, yawTo(front, through));
    void door.open();
    if (opts.closeBehind !== false) void door.close();
    opts.hide?.();
    return;
  }
  await walkAround(env, front);
  if (gone(env)) return;
  /* Blocked on the way (a wall, a building)? Then not through the door from here. */
  const at = env.actor.pose();
  if (env.motion && Math.hypot(at.x - front.x, at.z - front.z) > 0.6) return;
  /* Whoever came first goes first. */
  if (!(await takeTurn(env, door, front))) return;
  const who = env.who ?? "koda";
  try {
    await env.actor.lookAt(through);
    if (gone(env)) return;
    await door.open();
    if (gone(env)) return;
    /* The doorway is a gap in the wall: pass the solids for these few steps. */
    env.actor.ghost(true);
    try {
      await env.actor.walkPath([door.approach(0.1, env.space), through], 1.8);
    } finally {
      env.actor.ghost(false);
    }
  } finally {
    door.release(who);
  }
  if (gone(env)) return;
  if (opts.closeBehind !== false && door.ahead("") === -1) void door.close();
  opts.hide?.();
}

/** Out of a door into the place: starts behind it, opens it, steps out, closes it, walks on to `to`. */
export async function comeOutOfDoor(env: ActivityEnv, door: Door, opts: { to?: Vec3; show?(): void } = {}): Promise<void> {
  const inside = door.beyond(0.6, env.space);
  const out = door.approach(0.7, env.space);
  if (!env.motion) {
    opts.show?.();
    env.actor.place(opts.to ?? out, 0);
    return;
  }
  env.actor.place(inside, yawTo(inside, out));
  /* Out only when the doorway is free (someone may be on the way in); seen once it is Koda's turn. */
  const who = env.who ?? "koda";
  await door.claim(who);
  if (gone(env)) return door.release(who);
  opts.show?.();
  env.actor.ghost(true);
  try {
    await door.open();
    if (gone(env)) return;
    await env.actor.walkPath([door.approach(0.1, env.space), out], 1.8);
  } finally {
    env.actor.ghost(false);
    door.release(who);
  }
  if (gone(env)) return;
  void door.close();
  if (opts.to) await walkAround(env, opts.to);
}

/**
 * Into a portal: walk up to it, it glows up, Koda hops into the ring and a
 * burst of light takes Koda in (`hide` runs at the brightest moment).
 */
export async function enterPortal(env: ActivityEnv, portal: Portal, opts: { hide?(): void } = {}): Promise<void> {
  const front = portal.front(0.75, env.space);
  const mouth = portal.front(0, env.space);
  if (!env.motion) {
    if (env.roads && !roadRoute(env.roads, env.actor.pose(), front).length) return;
    env.actor.place(mouth, yawTo(front, mouth));
    opts.hide?.();
    return;
  }
  await walkAround(env, front);
  if (gone(env)) return;
  if (env.roads && Math.hypot(env.actor.pose().x - front.x, env.actor.pose().z - front.z) > 0.6) return;
  portal.charge();
  await env.actor.lookAt(mouth);
  if (gone(env)) return;
  await env.actor.hopTo({ x: mouth.x, y: 0.22, z: mouth.z }, 0.45);
  if (gone(env)) return;
  await portal.swallow();
  if (gone(env)) return;
  opts.hide?.();
}

/** A seat: the middle of its top (`y` = its height) and the way a seated Koda faces. */
export interface Seat {
  /** Clear standing position before backing onto a seat. */
  approach?: Vec3;
  at: Vec3;
  facing: number;
}

/** Where one stands to sit down on it. */
export const seatFront = (seat: Seat): Vec3 =>
  seat.approach ?? { x: seat.at.x + Math.sin(seat.facing) * 0.42, y: 0, z: seat.at.z + Math.cos(seat.facing) * 0.42 };

/** Sit on a seat: walk to its front, turn round, and sit back onto it. Any later walk gets up first. */
export async function sitOn(env: ActivityEnv, seat: Seat): Promise<void> {
  const front = seatFront(seat);
  if (env.motion) {
    await walkAround(env, front);
    if (gone(env)) return;
    await env.actor.face(seat.facing);
    if (gone(env)) return;
  } else env.actor.place(front, seat.facing);
  await env.actor.sitDown(seat.at);
  if (gone(env)) return;
}

/**
 * A bed: `foot` is the middle of the foot end, on the mattress (its `y` is the
 * mattress height); `facing` points out of the foot end, away from the pillow.
 */
export interface Bed {
  foot: Vec3;
  facing: number;
  /** How far a pillow keeps the head up (radians). Default: flat. */
  pillow?: number;
}

/**
 * Lie on a bed: walk to its foot, turn the back to it, flop back onto the
 * mattress. `sleep` then closes Koda's eyes (slow breaths). `actor.getUp()`
 * gets Koda off again (any walk does too).
 */
export async function lieOn(env: ActivityEnv, bed: Bed, opts: { sleep?: boolean } = {}): Promise<void> {
  /* Far enough out that Koda, standing, is clear of the bed (it is a solid). */
  const front = { x: bed.foot.x + Math.sin(bed.facing) * 0.45, y: 0, z: bed.foot.z + Math.cos(bed.facing) * 0.45 };
  if (env.motion) {
    await walkAround(env, front);
    if (gone(env)) return;
    await env.actor.face(bed.facing);
    if (gone(env)) return;
  } else env.actor.place(front, bed.facing);
  await env.actor.lieDown(bed.foot, { raise: bed.pillow });
  if (gone(env)) return;
  if (opts.sleep) env.actor.sleep(true);
}

/**
 * The same activities by name, for scene scripts (`{ run: "throughDoor", args: { door: "front" } }`)
 * and, later, the Activity Studio.
 */
export function activityActions(env: ActivityEnv, things: { doors?: ReadonlyMap<string, Door>; portals?: ReadonlyMap<string, Portal>; seats?: ReadonlyMap<string, Seat>; hide?(): void; show?(): void }) {
  const door = (name: unknown) => things.doors?.get(String(name));
  const portal = (name: unknown) => things.portals?.get(String(name));
  return {
    walkAround: (args: Record<string, unknown>) => walkAround(env, { x: Number(args.x), y: 0, z: Number(args.z) }),
    throughDoor: async (args: Record<string, unknown>) => {
      const d = door(args.door);
      if (d) await goThroughDoor(env, d, { hide: things.hide });
    },
    outOfDoor: async (args: Record<string, unknown>) => {
      const d = door(args.door);
      const to = args.x === undefined ? undefined : { x: Number(args.x), y: 0, z: Number(args.z) };
      if (d) await comeOutOfDoor(env, d, { to, show: things.show });
    },
    sitOn: async (args: Record<string, unknown>) => {
      const seat = things.seats?.get(String(args.seat));
      if (seat) await sitOn(env, seat);
    },
    standUp: () => env.actor.standUp(),
    enterPortal: async (args: Record<string, unknown>) => {
      const p = portal(args.portal);
      if (p) await enterPortal(env, p, { hide: things.hide });
    },
  };
}

export type { Obstacle };
