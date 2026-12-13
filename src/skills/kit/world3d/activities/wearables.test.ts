import * as three from "three";
import { describe, expect, it } from "vitest";
import { createWearables, GLASSES } from "./wearables";

/** A body with a head and glasses on it, inside a room. */
function scene() {
  const room = new three.Group();
  const avatar = new three.Group();
  avatar.position.set(1, 0, 0);
  room.add(avatar);
  const head = new three.Group();
  head.position.set(0, 1.5, 0);
  avatar.add(head);
  const glasses = new three.Group();
  glasses.name = GLASSES;
  glasses.position.set(0, 0.05, 0.3);
  glasses.add(new three.Mesh(new three.BoxGeometry(0.4, 0.1, 0.05)));
  head.add(glasses);
  return { room, avatar, head, glasses };
}

const run = (w: { update(dt: number): void }, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) w.update(1 / 60);
};

describe("wearables", () => {
  it("takes the glasses off onto the desk, resting on top, then puts them back on the head", async () => {
    const { room, avatar, head, glasses } = scene();
    const w = createWearables(three, avatar, true);
    expect(w.worn(GLASSES)).toBe(glasses);
    let down = false;
    void w.takeOff(GLASSES, { space: room, at: { x: 2, y: 0.7, z: 0.5 } }).then(() => (down = true));
    run(w, 1);
    await Promise.resolve();
    expect(down).toBe(true);
    expect(glasses.parent).toBe(room);
    expect(w.worn(GLASSES)).toBeUndefined();
    expect(w.isOff(GLASSES)).toBe(true);
    const box = new three.Box3().setFromObject(glasses);
    expect(box.min.y).toBeCloseTo(0.7, 3); // on the desk top, not sunk into it
    expect(glasses.position.x).toBeCloseTo(2, 5);

    let on = false;
    void w.putOn(GLASSES).then(() => (on = true));
    run(w, 1);
    await Promise.resolve();
    expect(on).toBe(true);
    expect(glasses.parent).toBe(head);
    expect(glasses.position.z).toBeCloseTo(0.3, 5);
    expect(w.isOff(GLASSES)).toBe(false);
  });

  it("does nothing without glasses, and is instant without motion", async () => {
    const bare = new three.Group();
    const none = createWearables(three, bare, true);
    expect(await none.takeOff(GLASSES, { space: new three.Group(), at: { x: 0, y: 0, z: 0 } })).toBe(false);
    const { room, avatar, glasses } = scene();
    const w = createWearables(three, avatar, false);
    expect(await w.takeOff(GLASSES, { space: room, at: { x: 2, y: 0.7, z: 0.5 } })).toBe(true);
    expect(glasses.parent).toBe(room);
  });

  it("a new outfit while they are off: the new pair goes on the desk, the old one goes away", async () => {
    const { room, avatar, head, glasses } = scene();
    const w = createWearables(three, avatar, false);
    await w.takeOff(GLASSES, { space: room, at: { x: 2, y: 0.7, z: 0.5 } });
    const fresh = glasses.clone();
    fresh.position.set(0, 0.05, 0.3);
    head.add(fresh);
    w.bodyChanged();
    expect(glasses.parent).toBeNull();
    expect(fresh.parent).toBe(room);
    expect(w.isOff(GLASSES)).toBe(true);
  });
});
