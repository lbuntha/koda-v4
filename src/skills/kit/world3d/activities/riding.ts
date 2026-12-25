import type { Object3D } from "three";
import type { ActorPose } from "../avatar/actor";
import { createHelmet } from "../avatar/helmet";
import { disposeTree, type AvatarPoseInput } from "../avatar/loadAvatar";
import { buildScooter, SCOOTER_ARMS, SCOOTER_DECK } from "../props/scooter";

/** One push: the foot sweeps back along the ground, then comes home. Seconds. */
const PUSH = { sweep: 0.42, home: 0.34, glide: 1.5 } as const;
const LEAN = 0.12;
const smooth = (n: number) => {
  const k = Math.max(0, Math.min(1, n));
  return k * k * (3 - 2 * k);
};

/** Where the pushing foot is, `t` seconds into a push; undefined = both feet on the board. */
export function pushAt(t: number): AvatarPoseInput["kick"] {
  const whole = PUSH.sweep + PUSH.home;
  if (t < 0 || t >= whole) return undefined;
  const by = smooth(t / 0.12) * smooth((whole - t) / 0.2);
  if (t < PUSH.sweep) return { by, sweep: -0.7 + 1.7 * smooth(t / PUSH.sweep), lift: 0 };
  const home = (t - PUSH.sweep) / PUSH.home;
  return { by, sweep: 1 - smooth(home), lift: Math.sin(Math.PI * home) };
}

export interface RideStep {
  /** The scooter is out. */
  on: boolean;
  /** Koda stands on it (not in a doorway, on a bench or in the air). */
  up: boolean;
  /** How far Koda turned this frame (radians). */
  turned: number;
  /** Reduced motion: no popping in and out. */
  still?: boolean;
}

export interface Riding {
  /** Every frame, after Koda's step. What riding adds to Koda's pose; undefined = on foot. */
  step(dt: number, pose: ActorPose, now: RideStep): AvatarPoseInput | undefined;
  /** Evening: the lamp shines. */
  light(on: boolean): void;
  /** Put it all away, e.g. for another colour. */
  dispose(): void;
}

/**
 * Koda on a scooter, for any place with an actor: the scooter under Koda, a
 * helmet, a push with one foot to get going and now and then on the way, a
 * lean into the turns. `tone` is the colour of both.
 */
export function createRiding(three: typeof import("three"), parent: Object3D, avatar: { root: Object3D }, tone: string): Riding {
  const scooter = buildScooter(three, tone);
  const helmet = createHelmet(three, tone);
  parent.add(scooter.root);
  let push = Infinity, last = 0, lean = 0;
  return {
    light: scooter.light,
    dispose() {
      helmet.wear(avatar.root, 0);
      scooter.root.removeFromParent();
      disposeTree(scooter.root);
    },
    step(dt, pose, { on, up, turned, still }) {
      const turn = Math.max(-1, Math.min(1, turned / Math.max(dt, 1e-3) / 3));
      if (up) scooter.ride(pose, pose.speed, turn, dt);
      else scooter.park();
      scooter.show(on, dt, still);
      helmet.wear(avatar.root, pose.ride);
      if (pose.ride <= 0) {
        push = Infinity;
        last = 0;
        return undefined;
      }
      /* Push while the speed is still growing, then glide a while between pushes. */
      const gaining = pose.speed > last + 0.4 * dt;
      last = pose.speed;
      push += dt;
      const ready = push > PUSH.sweep + PUSH.home + (gaining ? 0.08 : PUSH.glide);
      if (ready && up && pose.speed > 0.35 && Math.abs(turn) < 0.5) push = 0;
      lean += (turn - lean) * Math.min(1, dt * 8);
      return {
        jump: pose.y + pose.bob + SCOOTER_DECK * pose.ride,
        roll: pose.roll - lean * LEAN * pose.ride,
        arms: SCOOTER_ARMS,
        armsBy: pose.ride * (1 - pose.delight),
        kick: pushAt(push),
      };
    },
  };
}
