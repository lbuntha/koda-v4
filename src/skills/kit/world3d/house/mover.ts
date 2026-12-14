import type { Object3D } from "three";

/**
 * Furniture on the move: a piece lifts, floats along a low arc to its new
 * place and turn, and settles with a little bounce; a piece coming out of
 * storage grows in where it goes, one put away shrinks and floats up out of
 * sight. Data in (an object and where it goes), no scene of its own.
 * Reduced motion: everything is there at once.
 */
export interface Mover {
  /** Float `thing` to (x, z), turned to `yaw`. Resolves once it has settled. */
  move(thing: Object3D, to: { x: number; z: number; yaw: number }): Promise<void>;
  /** Grow in (true) where it stands, or shrink away and up (false). */
  pop(thing: Object3D, inOut: boolean): Promise<void>;
  /** Something is still on the move. */
  busy(): boolean;
  update(dt: number): void;
  /** Finish every trip at once (leaving the place). */
  finish(): void;
}

/** How long a float takes, and how high a piece lifts on the way. */
export const MOVE_TIME = 0.9;
const LIFT = 0.35;
const POP_TIME = 0.45;

interface Trip {
  thing: Object3D;
  t: number;
  time: number;
  step(e: number, t: number): void;
  done(): void;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
/** The shortest way round from one turn to another. */
const turnBetween = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function createMover(motion: boolean): Mover {
  const trips = new Set<Trip>();
  const end = (trip: Trip) => {
    trip.step(1, 1);
    trips.delete(trip);
    trip.done();
  };
  const run = (thing: Object3D, time: number, step: Trip["step"]) => {
    /* A thing already on the move stops where it is and takes the new trip. */
    for (const trip of trips) if (trip.thing === thing) {
      trips.delete(trip);
      trip.done();
    }
    return new Promise<void>((done) => {
      const trip: Trip = { thing, t: 0, time, step, done };
      if (!motion) return end(trip);
      trips.add(trip);
    });
  };
  return {
    move(thing, to) {
      const from = { x: thing.position.x, y: thing.position.y, z: thing.position.z, yaw: thing.rotation.y };
      const yaw = turnBetween(from.yaw, to.yaw);
      return run(thing, MOVE_TIME, (e, t) => {
        thing.position.x = from.x + (to.x - from.x) * e;
        thing.position.z = from.z + (to.z - from.z) * e;
        /* Up and over, then a little bounce as it lands. */
        const bounce = t > 0.82 ? Math.sin(((t - 0.82) / 0.18) * Math.PI) * 0.04 : 0;
        thing.position.y = from.y + Math.sin(Math.PI * Math.min(1, t / 0.85)) * LIFT + bounce;
        thing.rotation.y = from.yaw + (yaw - from.yaw) * e;
        if (t >= 1) {
          thing.position.y = from.y;
          thing.rotation.y = to.yaw;
        }
      });
    },
    pop(thing, inOut) {
      const y = thing.position.y;
      if (inOut) thing.visible = true;
      return run(thing, POP_TIME, (e, t) => {
        const k = inOut ? e : 1 - e;
        /* Growing in overshoots a touch, like something set down with a bump. */
        const s = inOut ? Math.max(0.001, k + Math.sin(Math.PI * t) * 0.12) : Math.max(0.001, k);
        thing.scale.setScalar(s);
        thing.position.y = inOut ? y : y + e * 0.6;
        if (t >= 1) {
          thing.scale.setScalar(inOut ? 1 : 0.001);
          thing.position.y = y;
          if (!inOut) thing.visible = false;
        }
      });
    },
    busy: () => trips.size > 0,
    update(dt) {
      for (const trip of [...trips]) {
        trip.t = Math.min(1, trip.t + dt / trip.time);
        if (trip.t >= 1) end(trip);
        else trip.step(smooth(trip.t), trip.t);
      }
    },
    finish() {
      for (const trip of [...trips]) end(trip);
    },
  };
}
