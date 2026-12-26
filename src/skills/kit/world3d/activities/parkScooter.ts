import type { Vec3 } from "../physics";
import { playSound } from "../../../../utils/audio";
import type { ParkingPlace } from "../props/scooter";
import { walkAround, type ActivityEnv } from "./activities";
import type { Riding, Seat } from "./riding";

/** Pushed in and backed out this far. */
const PUSH_IN = 1.5;
/** Walking pace with a scooter in hand. */
const SLOW = 1.25;
/** Off course by more than this: something is in the way. */
const NEAR = 0.7;

/** Koda's place on the scooter, shared with whoever draws the ride. */
export interface Rider { riding: Riding; seat: Seat }

const ground = (p: { x: number; z: number }, y = 0): Vec3 => ({ x: p.x, y, z: p.z });
const from = (env: ActivityEnv, p: { x: number; z: number }) => {
  const at = env.actor.pose();
  return Math.hypot(at.x - p.x, at.z - p.z);
};
const live = (env: ActivityEnv) => env.live?.() ?? true;

/** In front of a stand, in line with the place. */
export const gateOf = ({ x, z, yaw }: ParkingPlace): ParkingPlace => ({ x: x - Math.sin(yaw) * PUSH_IN, z: z - Math.cos(yaw) * PUSH_IN, yaw });

/** The last steps, close by the stand: nothing pushes Koda off them. */
async function step(env: ActivityEnv, walk: () => Promise<void>) {
  env.actor.ghost(true);
  try {
    await walk();
  } finally {
    env.actor.ghost(false);
  }
  return live(env);
}

/** Off the scooter with a little hop to its side; it stays where it is. */
export async function hopOff(env: ActivityEnv, rider: Rider): Promise<boolean> {
  const { actor } = env;
  rider.seat = "leaving";
  if (!(await step(env, () => actor.hopTo(ground(rider.riding.beside(rider.riding.at()), actor.pose().y), 0.13, true)))) return false;
  rider.seat = "led";
  return true;
}

/** Kickstand down, helmet over the handlebar: it can stand there by itself. */
export async function leaveScooter(env: ActivityEnv, rider: Rider): Promise<boolean> {
  playSound("clink");
  await rider.riding.prop(true);
  if (!live(env)) return false;
  await rider.riding.helmet(false);
  if (!live(env)) return false;
  rider.seat = "off";
  return true;
}

/**
 * Put the scooter in its place: ride up to it, hop off, push it in by the
 * handlebar, kickstand down, helmet off, and out of the stand again. False when the trip was given up, or
 * the way there is blocked (Koda is then still riding).
 */
export async function parkScooter(env: ActivityEnv, rider: Rider, place: ParkingPlace): Promise<boolean> {
  const { actor } = env;
  const { riding } = rider;
  const gate = gateOf(place), stop = riding.deck(gate);
  await walkAround(env, ground(stop));
  if (!live(env) || from(env, stop) > NEAR) return false;
  await actor.face(place.yaw);
  if (!live(env)) return false;
  if (!(await hopOff(env, rider))) return false;
  if (!(await step(env, () => actor.walkTo(ground(riding.beside(place), actor.pose().y), SLOW)))) return false;
  await actor.face(place.yaw);
  if (!live(env) || !(await leaveScooter(env, rider))) return false;
  /* Back out the way they came in, never through the scooter. */
  await step(env, () => actor.walkTo(ground(riding.beside(gate), actor.pose().y)));
  return true;
}

/**
 * Take the scooter that waits at `place`: walk up beside it, helmet on, kickstand
 * up, back it out of the stand, and hop on. False when the trip was given up, or
 * there is no way to it.
 */
export async function takeScooter(env: ActivityEnv, rider: Rider, place: ParkingPlace, inStand: boolean): Promise<boolean> {
  const { actor } = env;
  const { riding } = rider;
  const side = riding.beside(place);
  /* Into the stand from its open end. */
  const way = inStand ? riding.beside(gateOf(place)) : side;
  if (from(env, side) > 0.3) {
    await walkAround(env, ground(way));
    if (!live(env) || Math.min(from(env, way), from(env, side)) > NEAR) return false;
  }
  if (from(env, side) > 0.1 && !(await step(env, () => actor.walkTo(ground(side, actor.pose().y), SLOW)))) return false;
  await actor.face(place.yaw);
  if (!live(env)) return false;
  rider.seat = "led";
  await riding.helmet(true);
  if (!live(env)) return false;
  playSound("clink");
  await riding.prop(false);
  if (!live(env)) return false;
  if (inStand && !(await step(env, () => actor.backTo(ground(riding.beside(gateOf(place)), actor.pose().y), SLOW)))) return false;
  rider.seat = "boarding";
  if (!(await step(env, () => actor.hopTo(ground(riding.deck(riding.at()), actor.pose().y), 0.16, true)))) return false;
  rider.seat = "on";
  return true;
}
