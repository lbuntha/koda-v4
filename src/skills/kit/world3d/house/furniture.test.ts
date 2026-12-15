import { describe, expect, it } from "vitest";
import * as three from "three";
import { fits, moveTo, place, placesFor, putAway, sanitiseLayout, toRoom, type Layout, type PieceDef, type Slot } from "./furniture";
import { createMover } from "./mover";

const piece = (id: string, size: PieceDef["size"], role?: string): PieceDef<never> => ({ id, size, role, label: id, stand: { x: 0, z: 1 }, build: () => ({ root: new three.Group() }) });
const PIECES = new Map([
  ["bed", piece("bed", "bed", "bed")],
  ["bunk", piece("bunk", "bed", "bed")],
  ["desk", piece("desk", "big", "focus")],
  ["wardrobe", piece("wardrobe", "big", "wardrobe")],
  ["plant", piece("plant", "small")],
  ["toybox", piece("toybox", "small")],
  ["mirror", piece("mirror", "wall", "characters")],
]);
const slot = (id: string, turns: Slot["turns"]): Slot => ({ id, at: { x: 0, z: 0 }, turns, mark: { w: 1, d: 1 } });
const SLOTS = new Map([
  ["left", slot("left", { big: 1, small: 0 })],
  ["front", slot("front", { bed: 0, big: 1.2, small: 0 })],
  ["back", slot("back", { bed: -Math.PI / 2, small: 0 })],
  ["right", slot("right", { big: 0, small: 0 })],
  ["corner", slot("corner", { small: 0 })],
  ["wall", slot("wall", { wall: 0 })],
]);
const ROOM: Layout = { left: "wardrobe", front: "bed", right: "desk", corner: "plant", wall: "mirror" };

describe("furniture layouts", () => {
  it("fits a piece only where its size is allowed", () => {
    expect(fits(SLOTS.get("front")!, PIECES.get("bed")!)).toBe(true);
    expect(fits(SLOTS.get("left")!, PIECES.get("bed")!)).toBe(false);
    expect(fits(SLOTS.get("wall")!, PIECES.get("plant")!)).toBe(false);
  });

  it("moves a piece into an empty place", () => {
    const out = moveTo(ROOM, "plant", "back", PIECES, SLOTS)!;
    expect(out.layout).toEqual({ left: "wardrobe", front: "bed", right: "desk", wall: "mirror", back: "plant" });
    expect(out.putAway).toBeUndefined();
  });

  it("swaps two pieces that fit each other's place", () => {
    const out = moveTo(ROOM, "desk", "left", PIECES, SLOTS)!;
    expect(out.layout.left).toBe("desk");
    expect(out.layout.right).toBe("wardrobe");
  });

  it("puts a small piece away when the big one takes its place and it cannot go back", () => {
    const room = { ...ROOM, back: "toybox" };
    const out = moveTo(room, "bed", "back", PIECES, SLOTS)!;
    /* The toy box fits where the bed was (front takes small), so it swaps rather than going away. */
    expect(out.layout.front).toBe("toybox");
    const out2 = moveTo({ ...ROOM, back: "plant", corner: "toybox" }, "bed", "back", PIECES, SLOTS)!;
    expect(out2.layout.back).toBe("bed");
    expect(out2.layout.front).toBe("plant");
  });

  it("never leaves the room without its bed or desk", () => {
    /* The wardrobe into the bed's place: the bed cannot go where the wardrobe was, and a bed is never just put away. */
    expect(moveTo(ROOM, "wardrobe", "front", PIECES, SLOTS)).toBeNull();
    expect(putAway(ROOM, "bed", PIECES)).toBeNull();
    expect(putAway(ROOM, "plant", PIECES)).toEqual({ left: "wardrobe", front: "bed", right: "desk", wall: "mirror" });
    expect(placesFor(ROOM, "wardrobe", PIECES, SLOTS).sort()).toEqual(["right"]);
  });

  it("a second bed goes in beside the first; on the first bed's place it replaces it", () => {
    const out = moveTo(ROOM, "bunk", "back", PIECES, SLOTS)!;
    expect(out.layout.back).toBe("bunk");
    expect(out.layout.front).toBe("bed");
    expect(out.putAway).toBeUndefined();
    const there = moveTo(ROOM, "bunk", "front", PIECES, SLOTS)!;
    expect(there.layout.front).toBe("bunk");
    expect(there.putAway).toBe("bed");
  });

  it("a piece with a job may be put away while another one does that job", () => {
    const two = { ...ROOM, back: "bunk" };
    expect(putAway(two, "bed", PIECES)).toEqual({ left: "wardrobe", right: "desk", corner: "plant", wall: "mirror", back: "bunk" });
    expect(putAway(ROOM, "bed", PIECES)).toBeNull();
    /* With a second bed, the wardrobe may push one bed out; with one bed it may not. */
    expect(moveTo({ ...two, corner: "toybox" }, "wardrobe", "front", PIECES, SLOTS)?.putAway).toBe("bed");
    expect(moveTo(ROOM, "wardrobe", "front", PIECES, SLOTS)).toBeNull();
  });

  it("cleans a saved layout, and falls back when a needed piece is missing", () => {
    expect(sanitiseLayout(null, ROOM, PIECES, SLOTS)).toBe(ROOM);
    const saved = { ...ROOM, nowhere: "plant", back: "ghost", corner: "plant", wall: "plant" };
    expect(sanitiseLayout(saved, ROOM, PIECES, SLOTS)).toEqual(ROOM);
    expect(sanitiseLayout({ left: "wardrobe", right: "desk" }, ROOM, PIECES, SLOTS)).toBe(ROOM); // no bed
    expect(sanitiseLayout({ ...ROOM, corner: "toybox" }, ROOM, PIECES, SLOTS, (id) => id !== "toybox")).toEqual({ left: "wardrobe", front: "bed", right: "desk", wall: "mirror" });
    /* Two beds are kept. */
    expect(sanitiseLayout({ ...ROOM, back: "bunk" }, ROOM, PIECES, SLOTS)).toEqual({ ...ROOM, back: "bunk" });
  });

  it("carries a piece's stand, seat, bed and tops into the room as it turns", () => {
    expect(toRoom({ x: 0, z: 1 }, { x: 2, z: 3 }, Math.PI / 2)).toEqual({ x: 3, z: expect.closeTo(3, 9) });
    const desk: PieceDef<never> = {
      ...piece("desk", "big", "focus"),
      solids: [{ x: 0, z: 0, w: 1, d: 0.6 }],
      obstacles: [{ x: 0, z: 0, r: 0.7 }],
      seat: { x: -0.5, y: 0.45, z: 0.5 },
      tops: { glasses: { x: 0.2, y: 0.7, z: 0.1, yaw: 0.1 } },
    };
    const bed: PieceDef<never> = { ...piece("bed", "bed", "bed"), bed: { foot: { x: 0, y: 0.5, z: 1 }, facing: 0 } };
    const s = { id: "s", at: { x: 1, z: 1 }, turns: { big: Math.PI / 2, bed: -Math.PI / 2 }, mark: { w: 1, d: 1 } };
    const p = place(desk, s);
    expect(p.solids[0]).toMatchObject({ x: 1, z: 1, w: 1, d: 0.6, yaw: Math.PI / 2 });
    expect(p.seat!.x).toBeCloseTo(1.5);
    expect(p.seat!.z).toBeCloseTo(1.5);
    expect(p.seat!.y).toBe(0.45);
    expect(p.tops.glasses.yaw).toBeCloseTo(0.1 + Math.PI / 2);
    const b = place(bed, s);
    expect(b.bed!.foot.x).toBeCloseTo(0); // foot end to the left
    expect(b.bed!.facing).toBeCloseTo(-Math.PI / 2);
  });
});

describe("the furniture mover", () => {
  it("floats a piece over to its new place and turn, lifting on the way, and lands it", async () => {
    const m = createMover(true);
    const g = new three.Group();
    let landed = false;
    void m.move(g, { x: 2, z: -1, yaw: 1 }).then(() => (landed = true));
    let high = 0;
    for (let i = 0; i < 30; i++) {
      m.update(1 / 60);
      high = Math.max(high, g.position.y);
    }
    expect(high).toBeGreaterThan(0.2);
    for (let i = 0; i < 60; i++) m.update(1 / 60);
    await Promise.resolve();
    expect(landed).toBe(true);
    expect(m.busy()).toBe(false);
    expect([g.position.x, g.position.y, g.position.z, g.rotation.y]).toEqual([2, 0, -1, 1]);
  });

  it("pops pieces in and out, and is instant without motion", async () => {
    const m = createMover(false);
    const g = new three.Group();
    await m.pop(g, false);
    expect(g.visible).toBe(false);
    await m.pop(g, true);
    expect(g.visible).toBe(true);
    expect(g.scale.x).toBe(1);
    await m.move(g, { x: 1, z: 1, yaw: 0 });
    expect(g.position.x).toBe(1);
  });
});
