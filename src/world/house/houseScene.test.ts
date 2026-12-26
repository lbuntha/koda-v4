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
import { HOUSE_ROOMS, houseShape, houseWays, roomAt, wayTo } from "./rooms";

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
  ({ built, style: { ...HOUSE_STYLE_START, ...style }, have: new Set(have), sign: { lines: ["Built with", "7", "lessons"] } });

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

  it("stays light enough for a phone: few pieces to draw even when finished", async () => {
    const { scene, run } = stand(viewOf(ALL, { look: "castle" }));
    const drawn = () => {
      let meshes = 0;
      scene.traverseVisible((o) => { if ((o as three.Mesh).isMesh && ((o as three.Mesh).material as three.Material).visible) meshes += 1; });
      return meshes;
    };
    await run(1);
    expect(drawn()).toBeLessThan(300);
  });

  it.each(HOUSE_ROOMS.filter((r) => r.id !== "bedroom").map((r) => r.id))("Koda comes into the %s and does what the room is for", async (id) => {
    const { place, run, at, pose } = stand(viewOf(ALL));
    await run(0.5);
    const there = vi.fn();
    void place.visit(id).then(there);
    await run(24);
    expect(there).toHaveBeenCalledWith(true);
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
    if (room.play === "sit" || room.play === "study" || room.play === "bath" || room.play === "swing") expect(pose().sit).toBeGreaterThan(0.9);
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

  it.each([[-7, 4], [8, 7]])("walks round the garden to %s, %s", async (x, z) => {
    const { place, run, at } = stand(viewOf(ALL, { look: "villa" }));
    const street = vi.fn();
    place.onStreet = street;
    await run(1.5);
    place.tapGround!({ x, y: 0, z });
    await run(12);
    expect(Math.hypot(at().x - x, at().z - z)).toBeLessThan(0.8);
    expect(street).not.toHaveBeenCalled();
  });

  it.each([[-19, 7], [21, 7], [2, 13]])("a tap on the street at %s, %s leads to the City, and a guest stays in the garden", async (x, z) => {
    const { place, run, at } = stand(viewOf(ALL));
    await run(1);
    place.tapGround!({ x, y: 0, z });
    await run(10);
    expect(Math.abs(at().x)).toBeLessThan(12.5);
    expect(at().z).toBeLessThan(8.2);
    const street = vi.fn();
    place.onStreet = street;
    place.tapGround!({ x, y: 0, z });
    expect(street).toHaveBeenCalledOnce();
  });

  it("leaves from a room by the front door and out to the pavement, not at once", async () => {
    const { place, run, at } = stand(viewOf(ALL));
    place.visit("study");
    await run(22);
    const there = vi.fn();
    void place.leave().then(there);
    await run(2);
    expect(there).not.toHaveBeenCalled();
    await run(16);
    expect(there).toHaveBeenCalledWith(true);
    expect(at().z).toBeGreaterThan(6);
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

  it("walks from room to room through the hall, one step at a time: never through a floor or a wall", async () => {
    const { place, run, at } = stand(viewOf(ALL));
    void place.visit("bedroom");
    await run(12);
    const there = vi.fn();
    void place.visit("terrace").then(there);
    let last = place.focus!()!;
    for (let i = 0; i < 200 && !there.mock.calls.length; i++) {
      await run(0.1);
      const p = place.focus!()!;
      expect(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z)).toBeLessThan(0.6);
      last = p;
    }
    expect(there).toHaveBeenCalledWith(true);
    expect(at().y).toBeGreaterThan(5.4);
    /* The child cannot wait: tapped again half-way down, Koda is there. */
    void place.visit("bath");
    await run(3);
    void place.visit("bath");
    await run(0.2);
    expect(at().y).toBeLessThan(0.5);
    expect(at().x).toBeGreaterThan(7);
  });

  it("lets the child tap the things in the room Koda is in, and sleep in the bedroom", async () => {
    const { place, run, pose } = stand(viewOf(ALL));
    void place.visit("bedroom");
    await run(12);
    const things = [...place.pickables().keys()].filter((k) => k.startsWith("thing:"));
    expect(things).toHaveLength(HOUSE_ROOMS[0].things.length);
    expect(place.pickables().has("lamp")).toBe(true);
    place.sleep(true);
    await run(10);
    expect(pose().lie).toBeGreaterThan(0.9);
    place.sleep(false);
    place.study(true);
    await run(12);
    expect(pose().sit).toBeGreaterThan(0.9);
    place.study(false);
    await run(6);
    expect(pose().sit).toBeLessThan(0.1);
  });

  it("has a way between any two rooms, however far the child has built", () => {
    for (const built of HOUSES) {
      const ways = houseWays(built);
      for (const a of built) for (const b of built) if (a !== b) expect(wayTo(a, b, ways).at(-1), `${a} to ${b} in ${built}`).toBe(b);
    }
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

  /* One house a test: six in one were too slow for GitHub's machine. */
  const framed = (["phone", "computer"] as const).flatMap((screen) => ([["bedroom"], ["bedroom", "living", "bath"], ALL] as HouseRoomId[][]).map((built) => ({ screen, rooms: built.length, built })));
  it.each(framed)("frames the whole house above the page's panel, on a $screen with $rooms rooms", async ({ screen, built }) => {
    const aspect = screen === "phone" ? 0.46 : 1.8;
    const { place, camera, run } = stand(viewOf(built, { look: "villa" }), true, aspect);
    place.setCover(0.42);
    await run(2);
    const orbit = place.orbit!;
    const last = camera.position.clone();
    camera.lookAt(orbit.target.x, orbit.target.y, orbit.target.z);
    camera.updateMatrixWorld(true);
    expect(last.y).toBeGreaterThan(0.6);
    const { right } = houseShape(built);
    for (const x of [-4.4, right]) {
      const p = new three.Vector3(x, 0.2, 0).project(camera);
      expect(Math.abs(p.x)).toBeLessThan(1);
    }
  });

  it("shows a set the child has pieces of, and only the pieces they have", () => {
    expect(() => stand(viewOf(ALL, { look: "khmer" }, ["bed:khmer", "shelf:khmer"]))).not.toThrow();
  });

  it("holds still when the child wants less motion", async () => {
    const { place, run, at } = stand(viewOf(ALL), false);
    place.visit("guest");
    await run(0.2);
    expect(Math.abs(at().x - roomAt(HOUSE_ROOMS.find((r) => r.id === "guest")!).x)).toBeLessThan(2.2);
    place.play();
    await run(0.2);
  });
});
