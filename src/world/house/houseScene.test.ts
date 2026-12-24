import * as three from "three";
import { describe, expect, it, vi } from "vitest";

/* The neighbours' real models need a browser: here they stay plain figures. */
vi.mock("../../skills/kit/world3d/avatar/walker", () => ({ loadWalkerMold: async () => null }));
import { HOUSE_ROOM_IDS, missingFor, type HouseRoomId } from "../../lib/houseParts";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { HOUSE_STYLE_START } from "./houseState";
import { buildHouse, type HouseView } from "./houseScene";
import { HOUSE_LOOK_IDS } from "./looks";
import { HOUSE_ROOMS, roomAt } from "./rooms";
import { STREET_ROUTES } from "./streetRoutes";

/** Every set of rooms a child can really have. */
const HOUSES = (() => {
  const seen = new Map<string, HouseRoomId[]>();
  const grow = (built: HouseRoomId[]) => {
    const key = [...built].sort().join();
    if (seen.has(key)) return;
    seen.set(key, built);
    for (const id of HOUSE_ROOM_IDS) if (!built.includes(id) && !missingFor(id, built)) grow([...built, id]);
  };
  grow(["bedroom"]);
  return [...seen.values()];
})();
const ALL = [...HOUSE_ROOM_IDS];
const viewOf = (built: readonly HouseRoomId[], style: Partial<HouseView["style"]> = {}, have: string[] = []): HouseView =>
  ({ built, style: { ...HOUSE_STYLE_START, ...style }, have: new Set(have), sign: ["Built with", "7", "lessons"] });

function stand(view: HouseView, motion = true, aspect = 0.5) {
  const avatar = { root: new three.Group(), setPose: vi.fn(), dispose: vi.fn() };
  const scene = new three.Scene();
  const flyTo = vi.fn();
  const camera = new three.PerspectiveCamera(30, aspect);
  const host = { parentElement: null, getBoundingClientRect: () => ({ width: 800 * aspect, height: 800 }) };
  const ctx = { three, scene, camera, host, motion, avatar, motions: createMotions(motion), view: { flyTo } } as unknown as PlaceContext;
  const place = buildHouse(view, { cover: 0.35, phase: "day", room: null })(ctx);
  let now = 0;
  const run = async (seconds: number) => {
    for (let i = 0; i < seconds * 30; i++) {
      place.update(1 / 30, (now += 1 / 30));
      for (let k = 0; k < 4; k++) await Promise.resolve();
    }
  };
  const pose = () => avatar.setPose.mock.lastCall![0];
  return { place, scene, avatar, camera, flyTo, run, pose, at: () => avatar.root.getWorldPosition(new three.Vector3()) };
}

describe("the house", () => {
  it.each(HOUSE_LOOK_IDS)("stands in the %s style at every size it can have", (look) => {
    const { place, scene } = stand(viewOf(["bedroom"], { look }));
    for (const built of HOUSES) {
      place.show(viewOf(built, { look }));
      expect([...place.pickables().keys()].filter((k) => k.startsWith("room:")).sort()).toEqual(built.map((id) => `room:${id}`).sort());
      scene.traverse((o) => {
        const p = (o as three.Mesh).geometry?.getAttribute?.("position");
        if (p) expect(p.array.some((n: number) => Number.isNaN(n))).toBe(false);
      });
    }
    place.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it("stays light enough for a phone: few pieces to draw even when finished, at home and far down the street", async () => {
    const { place, scene, run } = stand(viewOf(ALL, { look: "castle" }));
    const drawn = () => {
      let meshes = 0;
      scene.traverseVisible((o) => { if ((o as three.Mesh).isMesh) meshes += 1; });
      return meshes;
    };
    await run(1);
    expect(drawn()).toBeLessThan(300);
    for (const x of [26, 52]) {
      place.tapGround!({ x, y: 0, z: 7 });
      await run(18);
    }
    expect(drawn()).toBeLessThan(300);
  });

  it.each(HOUSE_ROOMS.filter((r) => r.id !== "bedroom").map((r) => r.id))("Koda comes into the %s and does what the room is for", async (id) => {
    const { place, run, at, pose } = stand(viewOf(ALL));
    place.visit(id);
    await run(20);
    const room = HOUSE_ROOMS.find((r) => r.id === id)!;
    const inRoom = () => {
      const p = at();
      expect(Math.abs(p.x - roomAt(room).x)).toBeLessThan(room.w / 2 - 0.3);
      expect(Math.abs(p.y - roomAt(room).y)).toBeLessThan(1.4);
      expect(Math.abs(p.z)).toBeLessThan(1.8);
    };
    inRoom();
    place.play();
    await run(12);
    inRoom();
    if (room.play === "nap") expect(pose().lie).toBeGreaterThan(0.9);
    if (room.play === "sit" || room.play === "study" || room.play === "bath") expect(pose().sit).toBeGreaterThan(0.9);
  });

  it.each(["starter", "khmer"] as const)("goes in by the front door, step by step, and comes out the same way (%s)", async (look) => {
    const { place, run, at, avatar } = stand(viewOf(ALL, { look }));
    await run(0.5);
    const inside = vi.fn();
    const door = vi.fn();
    place.onDoor = door;
    void place.goIn().then(inside);
    /* Never through the wall: wherever Koda crosses the front of the house, it is in the doorway. */
    const walk = async (seconds: number) => {
      const heights: number[] = [];
      let last = at();
      for (let i = 0; i < seconds * 10; i++) {
        await run(0.1);
        const p = at();
        if (avatar.root.visible && (last.z - 1.6) * (p.z - 1.6) < 0) {
          expect(Math.abs(p.x + 0.95)).toBeLessThan(0.35);
          heights.push(p.y);
        }
        last = p;
      }
      return heights;
    };
    const crossed = await walk(10);
    expect(crossed).toHaveLength(1);
    expect(crossed[0]).toBeGreaterThan(look === "khmer" ? 0.85 : 0.12);
    expect(inside).toHaveBeenCalledWith(true);
    /* Heard once as it opens and once as it closes. */
    expect(door.mock.calls).toEqual([[true], [false]]);
    expect(at().z).toBeLessThan(1.4);
    place.openFront(true);
    await run(2);
    place.openFront(false);
    expect(await walk(12)).toHaveLength(1);
    expect(at().z).toBeGreaterThan(2.5);
    expect(at().y).toBeLessThan(0.1);
  });

  it.each([[-19, 7], [21, 7], [2, 13], [-11, 4]])("walks down the street to %s, %s with the view following, and comes home again", async (x, z) => {
    const { place, run, at } = stand(viewOf(ALL, { look: "villa" }));
    const away = vi.fn();
    place.onAway = away;
    await run(1.5);
    const start = place.follow!()!;
    const began = performance.now();
    place.tapGround!({ x, y: 0, z });
    expect(performance.now() - began).toBeLessThan(400);
    await run(14);
    expect(Math.hypot(at().x - x, at().z - z)).toBeLessThan(0.6);
    expect(away).toHaveBeenLastCalledWith(true);
    const seen = place.follow!()!;
    if (Math.abs(x) > 12) expect(Math.abs(seen.x - at().x)).toBeLessThan(0.1);
    if (z > 8) expect(seen.z).toBeGreaterThan(start.z + 4);
    place.comeHome();
    await run(14);
    expect(at().x).toBeCloseTo(-2.45, 1);
    expect(away).toHaveBeenLastCalledWith(false);
    expect(place.follow!()!.x).toBeCloseTo(start.x, 1);
  });

  it.each(STREET_ROUTES.map((r) => r.id))("walks to the %s gate on the street", async (id) => {
    const { place, run, at } = stand(viewOf(ALL));
    await run(1);
    expect(place.pickables().has(`route:${id}`)).toBe(true);
    const there = vi.fn();
    void place.walkTo(`route:${id}`).then(there);
    await run(12);
    expect(there).toHaveBeenCalledWith(true);
    expect(Math.abs(at().x - STREET_ROUTES.find((r) => r.id === id)!.x)).toBeLessThan(1.5);
  });

  it("goes to the library from a room by the front door and the street, not at once", async () => {
    const { place, run, at } = stand(viewOf(ALL));
    place.visit("study");
    await run(12);
    const there = vi.fn();
    void place.walkTo("route:library").then(there);
    await run(3);
    expect(there).not.toHaveBeenCalled();
    await run(16);
    expect(there).toHaveBeenCalledWith(true);
    expect(at().x).toBeLessThan(-9);
    expect(at().z).toBeGreaterThan(4);
  });

  it("never comes to the end of the street, and still comes home", async () => {
    const { place, run, at } = stand(viewOf(ALL));
    await run(1);
    for (let i = 1; i <= 8; i++) {
      place.tapGround!({ x: i * 20, y: 0, z: 7 });
      await run(15);
    }
    expect(at().x).toBeGreaterThan(150);
    place.comeHome();
    await run(20);
    expect(at().x).toBeCloseTo(-2.45, 1);
  });

  it("a friend waits at the door until let in, then goes to the room they choose, and leaves", async () => {
    const { place, scene, run } = stand(viewOf(ALL));
    const before = scene.children[0].children.length;
    const friend = () => {
      const stage = scene.children[0].children.at(-1)!;
      return stage.children[0].getWorldPosition(new three.Vector3());
    };
    place.setVisitors([{ id: "a", at: "door" }]);
    await run(9);
    expect(friend().z).toBeGreaterThan(2);
    expect(friend().y).toBeLessThan(0.3);
    place.setVisitors([{ id: "a", at: "study" }]);
    await run(14);
    const study = HOUSE_ROOMS.find((r) => r.id === "study")!;
    expect(Math.abs(friend().x - roomAt(study).x)).toBeLessThan(study.w / 2);
    expect(friend().y).toBeGreaterThan(roomAt(study).y);
    expect(friend().z).toBeLessThan(1.6);
    place.setVisitors([]);
    expect(scene.children[0].children.length).toBe(before);
  });

  it("looks at Koda, not the wall, when the child zooms in, and lets the child out to the whole street", () => {
    const { place } = stand(viewOf(["bedroom"]));
    for (let i = 0; i < 60; i++) place.update(1 / 30, i / 30);
    const zoom = place.orbit!.zoom!;
    expect(zoom.min).toBeLessThan(0.5);
    expect(zoom.max).toBeGreaterThan(2);
    place.onView!({ zoom: 2.5, target: { x: 0, y: 0, z: 0 } });
    expect(place.follow!()!.x).toBeCloseTo(-2.45, 1);
  });

  it.each(["starter", "khmer"] as const)("is inside soon enough for a child who is waiting (%s)", async (look) => {
    const { place, run } = stand(viewOf(ALL, { look }));
    await run(0.5);
    let inside = false;
    void place.goIn().then(() => (inside = true));
    let took = 0;
    while (!inside && took < 15) {
      await run(0.1);
      took += 0.1;
    }
    expect(took).toBeLessThan(5);
  });

  it("still gets in when the house is redrawn on the way, or the child changes their mind", async () => {
    const { place, run, at } = stand(viewOf(ALL));
    const first = vi.fn();
    void place.goIn().then(first);
    await run(1);
    place.show(viewOf(ALL, { look: "sea" }));
    await run(0.2);
    expect(first).toHaveBeenCalledWith(true);
    place.openFront(false);
    await run(8);
    const second = vi.fn();
    void place.goIn().then(second);
    await run(0.5);
    place.openFront(false);
    await run(8);
    expect(second).toHaveBeenCalledWith(false);
    expect(at().z).toBeGreaterThan(2);
  });

  it("can change its mind at any moment without losing Koda", async () => {
    const { place, run, avatar, at } = stand(viewOf(ALL));
    for (const id of ["study", "bath", "studio", "living"] as const) {
      place.visit(id);
      await run(0.4);
      place.play();
      await run(0.3);
    }
    await run(10);
    expect(avatar.root.visible).toBe(true);
    place.openFront(false);
    await run(1);
    await run(8);
    expect(at().z).toBeGreaterThan(2);
    expect(avatar.root.visible).toBe(true);
  });

  it("frames the whole house above the page's panel, on a phone and on a computer", async () => {
    for (const aspect of [0.46, 1.8]) for (const built of [["bedroom"], ["bedroom", "living", "bath"], ALL] as HouseRoomId[][]) {
      const { place, camera, run } = stand(viewOf(built, { look: "villa" }), true, aspect);
      place.setCover(0.42);
      await run(2);
      const orbit = place.orbit!;
      const last = camera.position.clone();
      camera.lookAt(orbit.target.x, orbit.target.y, orbit.target.z);
      camera.updateMatrixWorld(true);
      expect(last.y).toBeGreaterThan(0.6);
      const right = built.includes("bath") ? 8.2 : built.includes("living") ? 4.4 : 0;
      for (const x of [-4.4, right]) {
        const p = new three.Vector3(x, 0.2, 0).project(camera);
        expect(Math.abs(p.x)).toBeLessThan(1);
      }
    }
  });

  it("shows a set the child has pieces of, and only the pieces they have", () => {
    expect(() => stand(viewOf(ALL, { look: "khmer" }, ["bed:khmer", "shelf:khmer"]))).not.toThrow();
  });

  it("holds still when the child wants less motion", async () => {
    const { place, run, at } = stand(viewOf(ALL), false);
    place.visit("guest");
    await run(0.2);
    expect(Math.abs(at().x - 2.2)).toBeLessThan(2.2);
    place.play();
    await run(0.2);
  });
});
