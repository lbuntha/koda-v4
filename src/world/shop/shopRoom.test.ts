import * as three from "three";
import { describe, expect, it, vi } from "vitest";
import { STORE_DEFAULTS, sanitiseStore, type StoreDesign } from "../../lib/storeDesign";
import { STYLE_OPTIONS, WEARABLES } from "../../lib/wardrobe";
import { WEAR_ITEMS } from "../../lib/wearGoods";
import { buildGarment } from "../../skills/kit/world3d/avatar/garments";
import { bake } from "../../skills/kit/world3d/bake";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { companySpots, HALL_SPOTS, kodaSpot, SPOTS, standsOf } from "./departments";
import { DECK, PER_STAND, buildShopRoom, type Stock } from "./shopRoom";

const { hellos } = vi.hoisted(() => ({ hellos: [] as number[] }));
vi.mock("../../skills/kit/world3d/avatar/reader", async () => {
  const { Group } = await import("three");
  return { createReader: async () => ({ root: new Group(), lookUp() {}, hello: (toward: number) => void hellos.push(toward), update() {}, dispose() {} }) };
});

function mall(design: StoreDesign = STORE_DEFAULTS, motion = true) {
  const avatar = { root: new three.Group(), setPose: vi.fn(), dispose: vi.fn() };
  const scene = new three.Scene();
  const view = { flyTo: vi.fn() };
  const ctx = { three, scene, camera: new three.PerspectiveCamera(), motion, avatar, motions: createMotions(motion), view } as unknown as PlaceContext;
  const place = buildShopRoom(design)(ctx);
  let now = 0;
  const run = async (seconds: number, each?: () => void) => {
    for (let i = 0; i < seconds * 30; i++) {
      place.update(1 / 30, (now += 1 / 30));
      each?.();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  /** Koda's place in the mall (Koda is drawn smaller there, in a group of its own). */
  const at = () => {
    const p = place.follow!()!;
    const { x, z } = avatar.root.position;
    return { x: x * avatar.root.parent!.scale.x, z: z * avatar.root.parent!.scale.x, y: p ? p.y - 1.2 : NaN };
  };
  return { place, scene, run, at, view, avatar, camera: ctx.camera };
}
const hats = (n: number): Stock[] => Array.from({ length: n }, (_, i) => ({ id: `h${i}`, kind: "hat", value: "#2563eb", tag: "10", owned: false }));

describe("the mall", () => {
  it("has the glass front of the street: the doors slide open, Koda walks in, and the front clears away", async () => {
    const { place, scene, run, at } = mall();
    const door = scene.getObjectByName("door")!, front = door.parent!;
    const panes = door.children.filter((c) => c.children.length > 3);
    const gap = () => panes[1].position.x - panes[0].position.x;
    const shut = gap();
    await run(0.1);
    expect(at().z).toBeGreaterThan(5.4);
    /* Asked for something at once: Koda still comes in by the door first. */
    place.visit("hat");
    let through = 0;
    await run(3, () => {
      if (!through && at().z < 5.4) through = gap();
    });
    expect(through).toBeGreaterThan(shut + 1.2);
    await run(4);
    expect(front.visible).toBe(false);
    expect(at().z).toBeLessThan(-3);
  });

  it("stands Koda inside at once when things should not move", () => {
    const { scene } = mall(STORE_DEFAULTS, false);
    expect(scene.getObjectByName("door")!.parent!.visible).toBe(false);
  });

  it("lets Koda walk in, and walk where the floor is tapped", async () => {
    const { place, run, at } = mall();
    await run(4);
    expect(at().z).toBeCloseTo(1.7, 1);
    expect(place.tapGround!({ x: -2, y: 0, z: -2 })).toBe(true);
    await run(5);
    expect(at().x).toBeCloseTo(-2, 1);
    expect(at().z).toBeCloseTo(-2, 1);
    expect(place.tapGround!({ x: 9, y: 0, z: 0 })).toBe(false);
  });

  it("walks round the escalator and the till, never through them", async () => {
    const { place, run, at } = mall();
    await run(4);
    place.tapGround!({ x: 3.7, y: 0, z: -2.6 });
    let inside = false;
    await run(8, () => {
      const p = at();
      inside ||= p.x > 2.3 && p.x < 3.2 && p.z > -1.5 && p.z < 2.4;
    });
    expect(inside).toBe(false);
    expect(at().z).toBeLessThan(-1.8);
  });

  it("takes the escalator up to a stand on the first floor, and down again", async () => {
    const { place, run, at, view } = mall();
    await run(4);
    view.flyTo.mockClear();
    place.visit("pants");
    await run(3);
    expect(view.flyTo).not.toHaveBeenCalled(); // the view stays with Koda on the way
    await run(12);
    expect(place.floorHeight!()).toBe(DECK.y);
    expect(view.flyTo).toHaveBeenCalledTimes(1);
    expect(place.follow!()).toBeNull();
    place.visit(null);
    expect(at().y).toBeCloseTo(DECK.y);
    place.goFloor(0);
    await run(12);
    expect(place.floorHeight!()).toBe(0);
    expect(at().y).toBeCloseTo(0);
  });

  it("a change of mind on the escalator finishes the ride first, then goes there", async () => {
    const { place, run, at } = mall();
    await run(4);
    place.goFloor(1);
    let y = 0;
    for (let i = 0; i < 12 && y < 0.5; i++) {
      await run(0.5);
      y = at().y;
    }
    expect(y).toBeGreaterThan(0.4);
    place.goFloor(0);
    await run(18);
    expect(place.floorHeight!()).toBe(0);
    expect(at().z).toBeCloseTo(1.7, 1);
  });

  it("reaches every stand, wherever the owner puts it, and stands clear of all of them", async () => {
    for (const floor of [0, 1] as const) {
      const design = { ...STORE_DEFAULTS, stands: STORE_DEFAULTS.stands.map((s) => ({ ...s, floor })) };
      const { place, at } = mall(design, false);
      for (const d of standsOf(design)) {
        place.visit(d.id);
        place.update(0.03, 0);
        const p = { x: at().x, z: at().z };
        expect(place.floorHeight!(), d.id).toBe(d.floor ? DECK.y : 0);
        expect(Math.abs(p.x), d.id).toBeLessThan(3.75);
        expect(Math.hypot(p.x - d.x, p.z - d.z), d.id).toBeGreaterThan(0.6);
        expect(Math.hypot(p.x - d.x, p.z - d.z), d.id).toBeLessThan(1.7);
      }
    }
  });

  it("with reduced motion, is simply there", () => {
    const { place } = mall(STORE_DEFAULTS, false);
    place.visit("shoes");
    expect(place.floorHeight!()).toBe(DECK.y);
  });

  it("fills a shelf, and turns the page to what is shown", async () => {
    const { place, run } = mall();
    place.setStock(hats(PER_STAND + 2));
    await run(1);
    expect(place.pickables().has("item:h0")).toBe(true);
    expect(place.pickables().has(`item:h${PER_STAND}`)).toBe(false);
    place.show(`h${PER_STAND}`);
    await run(1);
    expect(place.pickables().has("item:h0")).toBe(false);
    expect(place.pickables().has(`item:h${PER_STAND}`)).toBe(true);
    place.setStock([]);
    expect([...place.pickables().keys()].some((k) => k.startsWith("item:"))).toBe(false);
  });

  it("takes the escalator out of the way when the view of a stand is behind it, and brings it back", async () => {
    const { place, camera, run } = mall();
    await run(4);
    place.visit("ride");
    await run(6);
    camera.position.x = 3;
    await run(0.1);
    expect(place.pickables().has("escalator")).toBe(false);
    place.visit(null);
    await run(0.1);
    expect(place.pickables().has("escalator")).toBe(true);
  });

  it("leaves nothing behind", () => {
    const { place, scene } = mall();
    place.dispose();
    expect(scene.children).toHaveLength(0);
  });
});

describe("the owner's design", () => {
  it("closes up behind a hidden stand, and a full floor uses the other one", () => {
    const one = standsOf({ ...STORE_DEFAULTS, stands: STORE_DEFAULTS.stands.map((s) => (s.id === "hat" ? { ...s, hidden: true } : s)) });
    expect(one.map((s) => s.id)).not.toContain("hat");
    expect(one[0]).toMatchObject({ id: "glasses", x: SPOTS[0][0].x });
    const up = standsOf({ ...STORE_DEFAULTS, stands: STORE_DEFAULTS.stands.map((s) => ({ ...s, floor: 1 as const })) });
    expect(up).toHaveLength(STORE_DEFAULTS.stands.length);
    expect(up.filter((s) => s.floor === 1)).toHaveLength(SPOTS[1].length);
  });

  it("repairs a broken or older design", () => {
    expect(sanitiseStore(null)).toEqual(STORE_DEFAULTS);
    const fixed = sanitiseStore({ look: "neon", music: "metal", stands: [{ id: "shoes", floor: 7, colour: "red" }, { id: "cars" }, { id: "shoes" }] });
    expect(fixed.look).toBe("violet");
    expect(fixed.music).toBe("stroll");
    expect(fixed.stands.map((s) => s.id)).toEqual(["shoes", "hat", "glasses", "top", "hair", "ride", "pants", "companion", "bag", "pet"]);
    expect(fixed.stands[0]).toEqual(STORE_DEFAULTS.stands.find((s) => s.id === "shoes"));
  });
});

describe("clothes on the shelf", () => {
  it("makes every style as one light mesh in its own colour", () => {
    for (const kind of WEARABLES) {
      for (const style of STYLE_OPTIONS[kind]) {
        const mesh = buildGarment(kind, "#2563eb", style, 0.4).children[0] as three.Mesh;
        const box = new three.Box3().setFromObject(mesh).getSize(new three.Vector3());
        expect(Math.max(box.x, box.y), style).toBeCloseTo(0.4, 1);
        const paint = mesh.geometry.attributes.color;
        const want = new three.Color("#2563eb");
        const blue = Array.from({ length: paint.count }, (_, i) => Math.abs(paint.getX(i) - want.r) + Math.abs(paint.getZ(i) - want.b) < 0.01).filter(Boolean).length;
        expect(blue, style).toBeGreaterThan(50);
        /* None of the form it was made on is left. */
        const form = new three.Color("#01fe03");
        expect(Array.from({ length: paint.count }, (_, i) => Math.abs(paint.getY(i) - form.g) + paint.getX(i) + paint.getZ(i) < 0.05).some(Boolean), style).toBe(false);
      }
    }
  });

  it("bakes a tree into one mesh", () => {
    const g = new three.Group();
    for (const x of [0, 1]) g.add(new three.Mesh(new three.BoxGeometry(), new three.MeshStandardMaterial())).children[x].position.x = x;
    const box = new three.Box3().setFromObject(bake(g));
    expect(box.max.x).toBeCloseTo(1.5);
  });

  it("sells six looks, seven pieces each", () => {
    expect(WEAR_ITEMS).toHaveLength(42);
    expect(new Set(WEAR_ITEMS.map((it) => it.id)).size).toBe(42);
  });
});

describe("company in the mall", () => {
  it("has room beside every stand: on the floor, clear of the stands, the escalator and Koda", () => {
    const stands = standsOf(STORE_DEFAULTS);
    const spots = companySpots(stands);
    expect(new Set(spots.map((s) => s.place)).size).toBe(stands.length);
    const apart = (floor: number) => spots.filter((s) => s.floor === floor);
    for (const floor of [0, 1]) for (const [i, a] of apart(floor).entries()) for (const b of apart(floor).slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.place} and ${b.place}`).toBeGreaterThan(0.45);
    /* Off the escalator at the top: the way stays free. */
    for (const s of apart(1)) expect(Math.hypot(s.x - 2.75, s.z + 2.2), s.place).toBeGreaterThan(0.52);
    for (const s of [...spots, ...HALL_SPOTS.map((h) => ({ ...h, floor: 0, place: "" }))]) {
      const name = `${s.place} ${s.x.toFixed(2)},${s.z.toFixed(2)} floor ${s.floor}`;
      expect(Math.abs(s.x), name).toBeLessThan(3.75);
      expect(s.z, name).toBeLessThan(s.floor ? DECK.edge - 0.2 : 5);
      if (!s.floor) expect(s.x > 2.0 && s.x < 3.5 && s.z > -1.8 && s.z < 2.7, name).toBe(false);
      for (const d of stands.filter((x) => x.floor === s.floor)) {
        const along = Math.abs((s.x - d.x) * Math.cos(d.yaw) - (s.z - d.z) * Math.sin(d.yaw));
        const out = Math.abs((s.x - d.x) * Math.sin(d.yaw) + (s.z - d.z) * Math.cos(d.yaw));
        expect(along < 1.1 && out < 0.45, `${name} in ${d.id}`).toBe(false);
        if (d.id === s.place) expect(Math.hypot(kodaSpot(d).x - s.x, kodaSpot(d).z - s.z), name).toBeGreaterThan(0.5);
      }
    }
  });

  it("Koda greets a buddy across the shop, and again on coming to their stand", async () => {
    const { place, run } = mall();
    hellos.length = 0;
    const onMeet = vi.fn();
    place.setFriends([{ id: "dara", name: "Dara", avatar: "fox", items: [], place: "hat" }], { one: (n) => n, all: "all", back: "Hello!", onMeet });
    await run(9);
    expect(onMeet).toHaveBeenCalledTimes(1);
    place.visit("hat");
    await run(11);
    expect(onMeet).toHaveBeenCalledTimes(2);
    expect(hellos).toHaveLength(2);
  });

  it("shows the whole shop and comes back to Koda", () => {
    const { place, view } = mall();
    const seen: boolean[] = [];
    place.onWhole = (w) => seen.push(w);
    place.seeAll(true);
    const zoom = view.flyTo.mock.lastCall![1];
    place.onView!({ zoom } as never);
    place.seeAll(false);
    place.onView!({ zoom: 1 } as never);
    expect(seen).toEqual([true, false]);
  });
});
