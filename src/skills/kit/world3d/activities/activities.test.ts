import * as three from "three";
import { describe, expect, it } from "vitest";
import { createActor } from "../avatar/actor";
import { createMotions } from "../motion/motions";
import { buildDoor } from "../props/door";
import { buildPortal } from "../props/portal";
import { comeOutOfDoor, enterPortal, goThroughDoor, sitOn, walkAround } from "./activities";

function world(motion = true) {
  const space = new three.Group();
  const koda = createActor({ x: 0, y: 0, z: 2 });
  const motions = createMotions(motion);
  const door = buildDoor(three, {}, motion);
  door.root.position.set(0, 0, -1);
  space.add(door.root);
  const portal = buildPortal(three, motions, { tone: "#8b5cf6" }, motion);
  portal.root.position.set(2, 0, -1);
  space.add(portal.root);
  const tick = (dt: number) => {
    koda.step(dt);
    door.update(dt);
    portal.update(dt);
  };
  const run = async (done: Promise<unknown>) => {
    let settled = false;
    void done.then(() => (settled = true));
    for (let i = 0; i < 1500 && !settled; i++) {
      tick(1 / 60);
      await Promise.resolve();
    }
    return settled;
  };
  return { space, koda, door, portal, run };
}

describe("Koda's activities", () => {
  it("walks round things in the way and arrives", async () => {
    const w = world();
    const env = { actor: w.koda, motion: true, space: w.space, obstacles: [{ x: 0, z: 0.5, r: 0.6 }] };
    expect(await w.run(walkAround(env, { x: 0, y: 0, z: -0.2 }))).toBe(true);
    expect(w.koda.pose().z).toBeCloseTo(-0.2, 1);
  });

  it("goes through a door: opens it away from Koda, walks to the far side, closes it", async () => {
    const w = world();
    let hidden = false;
    const env = { actor: w.koda, motion: true, space: w.space };
    expect(await w.run(goThroughDoor(env, w.door, { hide: () => (hidden = true) }))).toBe(true);
    expect(w.koda.pose().z).toBeLessThan(-1.3);
    expect(hidden).toBe(true);
    for (let i = 0; i < 120; i++) w.door.update(1 / 60);
    expect(w.door.openness).toBeLessThan(0.05);
  });

  it("comes out of a door into the room", async () => {
    const w = world();
    const env = { actor: w.koda, motion: true, space: w.space };
    expect(await w.run(comeOutOfDoor(env, w.door, { to: { x: 0, y: 0, z: 1.5 } }))).toBe(true);
    expect(w.koda.pose().z).toBeCloseTo(1.5, 1);
  });

  it("enters a portal with a flash", async () => {
    const w = world();
    let hidden = false;
    const env = { actor: w.koda, motion: true, space: w.space };
    expect(await w.run(enterPortal(env, w.portal, { hide: () => (hidden = true) }))).toBe(true);
    expect(hidden).toBe(true);
    expect(Math.hypot(w.koda.pose().x - 2, w.koda.pose().z + 1)).toBeLessThan(0.5);
  });

  it("does it all at once with reduced motion", async () => {
    const w = world(false);
    let hidden = false;
    await goThroughDoor({ actor: w.koda, motion: false, space: w.space }, w.door, { hide: () => (hidden = true) });
    w.koda.step(1 / 60);
    expect(hidden).toBe(true);
    expect(w.koda.pose().z).toBeLessThan(-1.3);
  });

  it("sits on a seat: walks to its front, turns round, sits back onto it facing the way the seat faces", async () => {
    const w = world();
    const env = { actor: w.koda, motion: true, space: w.space };
    expect(await w.run(sitOn(env, { at: { x: 1, y: 0.45, z: 0 }, facing: 0.6 }))).toBe(true);
    const pose = w.koda.step(1 / 60);
    expect(pose.sit).toBeCloseTo(1, 1);
    expect(pose.x).toBeCloseTo(1, 1);
    expect(pose.yaw).toBeCloseTo(0.6, 1);
  });
});
