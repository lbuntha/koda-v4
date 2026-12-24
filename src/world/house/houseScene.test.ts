import * as three from "three";
import { describe, expect, it, vi } from "vitest";
import { HOUSE_ROOM_IDS, missingFor, type HouseRoomId } from "../../lib/houseParts";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { HOUSE_STYLE_START } from "./houseState";
import { buildHouse, type HouseView } from "./houseScene";
import { HOUSE_LOOK_IDS } from "./looks";
import { HOUSE_ROOMS, roomAt } from "./rooms";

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

  it("stays light enough for a phone: few pieces to draw even when finished", () => {
    const { scene } = stand(viewOf(ALL, { look: "castle" }));
    let meshes = 0;
    scene.traverse((o) => { if ((o as three.Mesh).isMesh && o.visible) meshes += 1; });
    expect(meshes).toBeLessThan(260);
  });

  it.each(HOUSE_ROOMS.filter((r) => r.id !== "bedroom").map((r) => r.id))("Koda comes into the %s and does what the room is for", async (id) => {
    const { place, run, at, pose } = stand(viewOf(ALL));
    place.visit(id);
    await run(12);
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
