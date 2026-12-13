import * as three from "three";
import { describe, expect, it, vi } from "vitest";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import { createReactions } from "../../skills/kit/world3d/motion/reactions";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { buildHomeRoom } from "./homeRoom";
import { HOME_SPOTS, spotById } from "./spots";

function room(motion = true) {
  const avatar = { root: new three.Group(), setPose: vi.fn(), dispose: vi.fn() };
  const motions = createMotions(motion);
  const ctx = {
    three,
    scene: new three.Scene(),
    camera: new three.PerspectiveCamera(40, 4 / 3, 0.1, 100),
    motion,
    avatar,
    signal: new AbortController().signal,
    view: { flyTo: vi.fn() },
    motions,
    reactions: createReactions(three, motions, motion),
  } as unknown as PlaceContext;
  const home = buildHomeRoom(ctx);
  return { home, avatar, ctx };
}

/** Run frames until the promise settles (or give up after 20 s of room time). */
async function play(home: ReturnType<typeof room>["home"], done: Promise<void>) {
  let settled = false;
  void done.then(() => (settled = true));
  for (let i = 0; i < 1200 && !settled; i++) {
    home.update(1 / 60, i / 60);
    await Promise.resolve();
  }
  return settled;
}

describe("Koda's Home room", () => {
  it("lets the child tap every spot, and nothing else", () => {
    const { home } = room();
    expect([...home.pickables().keys()].sort()).toEqual([...HOME_SPOTS.map((s) => `spot:${s.id}`), "door"].sort());
  });

  it("walks Koda to a spot and turns Koda's face back to the camera", async () => {
    const { home, avatar } = room();
    expect(await play(home, home.walkTo("focus"))).toBe(true);
    for (let i = 0; i < 120; i++) home.update(1 / 60, 20 + i / 60); // settle and turn back
    const stand = spotById("focus").stand;
    expect(avatar.root.position.x).toBeCloseTo(stand.x, 1);
    expect(avatar.root.position.z).toBeCloseTo(stand.z, 1);
    expect(Math.abs(avatar.root.rotation.y)).toBeLessThan(0.3);
  });

  it("puts Koda to bed at bedtime, dims the room, and wakes Koda up again", async () => {
    const { home, avatar, ctx } = room();
    const day = (ctx.scene.background as three.Color).getHex();
    home.sleep(true);
    for (let i = 0; i < 900; i++) {
      home.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(avatar.setPose).toHaveBeenLastCalledWith(expect.objectContaining({ lie: expect.closeTo(1, 1) })); // lying on its back
    expect(avatar.root.position.x).toBeLessThan(-0.6); // in the bed, by the window
    expect((ctx.scene.background as three.Color).getHex()).not.toBe(day);
    home.sleep(false);
    for (let i = 0; i < 300; i++) {
      home.update(1 / 60, 15 + i / 60);
      await Promise.resolve();
    }
    expect(avatar.setPose.mock.lastCall![0].lie).toBeLessThan(0.05);
    expect((ctx.scene.background as three.Color).getHex()).toBe(day);
  });

  it("walks where the child taps, round the furniture, and stops beside a thing tapped on", async () => {
    const { home, avatar } = room();
    expect(home.tapGround?.({ x: -1, y: 0, z: 3.5 })).toBe(true);
    for (let i = 0; i < 600; i++) {
      home.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(avatar.root.position.x).toBeCloseTo(-1, 1);
    expect(avatar.root.position.z).toBeCloseTo(3.5, 1);
    // The plant in the far corner: Koda stops beside it, not in it.
    home.tapGround?.({ x: 2.35, y: 0, z: -0.65 });
    for (let i = 0; i < 900; i++) {
      home.update(1 / 60, 10 + i / 60);
      await Promise.resolve();
    }
    expect(Math.hypot(avatar.root.position.x - 2.35, avatar.root.position.z + 0.65)).toBeGreaterThan(0.38);
    expect(Math.hypot(avatar.root.position.x - 2.35, avatar.root.position.z + 0.65)).toBeLessThan(0.7);
  });

  it("turns Koda by hand with a drag", () => {
    const { home, avatar } = room();
    for (let i = 0; i < 60; i++) home.update(1 / 60, i / 60);
    const before = avatar.root.rotation.y;
    home.turnKoda?.(-1.2);
    for (let i = 0; i < 90; i++) home.update(1 / 60, 1 + i / 60);
    expect(avatar.root.rotation.y - before).toBeCloseTo(1.2, 1);
  });

  it("answers a tap on Koda with a little jump", () => {
    const { home, avatar } = room();
    for (let i = 0; i < 30; i++) home.update(1 / 60, i / 60);
    home.tapKoda?.();
    let highest = 0;
    for (let i = 0; i < 40; i++) {
      home.update(1 / 60, 1 + i / 60);
      highest = Math.max(highest, avatar.setPose.mock.lastCall![0].jump ?? 0);
    }
    expect(highest).toBeGreaterThan(0.05);
  });

  it("walks Koda to the front door to go outside", async () => {
    const { home, avatar } = room();
    expect(await play(home, home.goOutside())).toBe(true);
    expect(avatar.root.position.x).toBeGreaterThan(1.8);
    expect(avatar.root.position.z).toBeCloseTo(2.3, 1);
  });

  it("moves Koda at once when the child asked for reduced motion", async () => {
    const { home, avatar } = room(false);
    await home.walkTo("wardrobe");
    home.update(1 / 60, 0);
    expect(avatar.root.position.x).toBeCloseTo(spotById("wardrobe").stand.x, 2);
  });

  it("takes Koda out of the scene and frees the room on dispose", () => {
    const { home, avatar, ctx } = room();
    home.dispose();
    expect(avatar.root.parent).toBeNull();
    expect(ctx.scene.children).toHaveLength(0);
  });
});
