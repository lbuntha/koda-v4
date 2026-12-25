import * as three from "three";
import { expect, it, vi } from "vitest";
import { createActor } from "../avatar/actor";
import type { ActivityEnv } from "./activities";
import { parkScooter, takeScooter, type Rider } from "./parkScooter";
import { createRiding } from "./riding";

vi.mock("../../../../utils/audio", () => ({ playSound: vi.fn() }));

const PLACE = { x: 4, z: 5, yaw: Math.PI - 0.12 };

/** Koda on a scooter in an empty place, and a clock that notes each frame. */
function ride() {
  const world = new three.Group(), root = new three.Group();
  world.add(root);
  const actor = createActor({ x: 0, y: 0, z: 9 }, 0, "planted");
  const rider: Rider = { riding: createRiding(three, world, { root }, "#0284c7"), seat: "on" };
  let live = true;
  const env = { actor, motion: true, space: world, live: () => live } as unknown as ActivityEnv;
  const seats: string[] = [];
  /** The furthest the scooter and Koda moved, and the scooter turned, in one frame. */
  const most = { scooter: 0, koda: 0, turn: 0 };
  let before = actor.pose().yaw;
  const run = async (until: () => boolean, frames = 3000) => {
    for (let i = 0; i < frames && !until(); i++) {
      const was = rider.riding.at(), from = actor.pose();
      actor.setRiding(rider.seat === "on" || rider.seat === "boarding");
      const pose = actor.step(1 / 60);
      rider.riding.step(1 / 60, pose, { on: true, seat: rider.seat, turned: pose.yaw - before });
      before = pose.yaw;
      const at = rider.riding.at();
      if (seats.length) {
        most.scooter = Math.max(most.scooter, Math.hypot(at.x - was.x, at.z - was.z));
        most.koda = Math.max(most.koda, Math.hypot(pose.x - from.x, pose.z - from.z));
        most.turn = Math.max(most.turn, Math.abs(Math.atan2(Math.sin(at.yaw - was.yaw), Math.cos(at.yaw - was.yaw))));
      }
      if (seats.at(-1) !== rider.seat) seats.push(rider.seat);
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  return { env, rider, actor, seats, most, run, stop: () => (live = false) };
}

it("rides up, hops off, pushes the scooter in and leaves it on its kickstand", async () => {
  const { env, rider, actor, seats, most, run } = ride();
  let done: boolean | undefined;
  void parkScooter(env, rider, PLACE).then((v) => (done = v));
  await run(() => done !== undefined);
  expect(done).toBe(true);
  await run(() => false, 60);
  expect(seats).toEqual(["on", "leaving", "led", "off"]);
  const at = rider.riding.standing()!;
  expect(Math.hypot(at.x - PLACE.x, at.z - PLACE.z)).toBeLessThan(0.1);
  expect(Math.hypot(actor.pose().x - at.x, actor.pose().z - at.z)).toBeGreaterThan(0.4);
  /* Smooth: nothing jumps from one frame to the next. */
  expect(most.scooter).toBeLessThan(0.12);
  expect(most.koda).toBeLessThan(0.12);
  expect(most.turn).toBeLessThan(0.12);
});

it("takes it out again: beside it, backwards out of the stand, and on", async () => {
  const { env, rider, actor, seats, most, run } = ride();
  let done: boolean | undefined;
  void parkScooter(env, rider, PLACE).then((v) => (done = v));
  await run(() => done !== undefined);
  seats.length = 0;
  done = undefined;
  void takeScooter(env, rider, PLACE, true).then((v) => (done = v));
  await run(() => done !== undefined);
  expect(done).toBe(true);
  expect(seats.slice(-3)).toEqual(["led", "boarding", "on"]);
  expect(most.scooter).toBeLessThan(0.12);
  await run(() => false, 30);
  const at = rider.riding.at();
  expect(Math.hypot(actor.pose().x - at.x, actor.pose().z - at.z)).toBeLessThan(0.2);
  expect(Math.hypot(at.x - PLACE.x, at.z - PLACE.z)).toBeGreaterThan(1);
});

it("gives up when the child picks somewhere else on the way", async () => {
  const { env, rider, actor, seats, run, stop } = ride();
  let done: boolean | undefined;
  void parkScooter(env, rider, PLACE).then((v) => (done = v));
  await run(() => seats.at(-1) === "led");
  stop();
  actor.idle();
  await run(() => done !== undefined);
  expect(done).toBe(false);
});
