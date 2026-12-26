import { describe, expect, it, vi } from "vitest";
import * as three from "three";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import { createReactions } from "../../skills/kit/world3d/motion/reactions";
import { HOUSE_ROOM_IDS, type HouseRoomId } from "../../lib/houseParts";
import { CITY_PLACES, doorFront } from "../city/places";
import { HOUSE_STYLE_START } from "../house/houseState";
import { HOUSE_LOOKS } from "../house/looks";
import { houseSpot } from "../city/cityBuildings";
import { signSpot } from "../house/shell";
import { buildTown } from "./townScene";

function stand(rooms: readonly HouseRoomId[] = ["bedroom"], aspect = 0.5, motion = true) {
  const avatar = { root: new three.Group(), setPose: vi.fn(), dispose: vi.fn() };
  const scene = new three.Scene();
  const camera = new three.PerspectiveCamera(40, aspect);
  const flyTo = vi.fn();
  const host = document.createElement("div");
  host.getBoundingClientRect = () => ({ width: 800 * aspect, height: 800, left: 0, top: 0, right: 800 * aspect, bottom: 800, x: 0, y: 0, toJSON() {} });
  const motions = createMotions(motion);
  const ctx = { three, scene, camera, host, motion, avatar, motions, reactions: createReactions(three, motions, motion), signal: new AbortController().signal, view: { flyTo, zoomBy: vi.fn() } } as unknown as PlaceContext;
  const town = buildTown({
    from: "home", visitors: [], phase: "day", phaseNow: "day", cover: 0.3,
    ownHouse: { look: HOUSE_LOOKS.starter, rooms },
    view: { built: rooms, style: HOUSE_STYLE_START, have: new Set(), sign: { lines: ["Built with", "7", "lessons"] } },
  })(ctx);
  let now = 0;
  const run = async (seconds: number, until?: () => boolean) => {
    for (let i = 0; i < seconds * 30 && !until?.(); i++) {
      town.update(1 / 30, (now += 1 / 30));
      for (let k = 0; k < 4; k++) await Promise.resolve();
    }
  };
  return { town, scene, camera, flyTo, run, avatar, at: () => avatar.root.getWorldPosition(new three.Vector3()) };
}

/** Where the scooter stands are. */
const parked = (scene: three.Scene) => {
  const found: three.Vector3[] = [];
  scene.traverse((o) => { if (o.name === "scooter-stand") found.push(o.getWorldPosition(new three.Vector3())); });
  return found;
};

describe("one world", () => {
  const front = doorFront(CITY_PLACES.find((p) => p.id === "home")!, 0);

  it("starts in the garden of the child's own house, with the eye on the house at once", async () => {
    const { town, at, flyTo, run, scene } = stand();
    town.look("house");
    await run(0.5);
    expect(Math.abs(at().x - front.x)).toBeLessThan(2.5);
    expect(at().z).toBeGreaterThan(front.z + 1);
    expect(flyTo.mock.lastCall![3]).toMatchObject({ now: true });
    town.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it("walks from the garden to the library without a door, a jump or a new eye", async () => {
    const { town, at, flyTo, run } = stand();
    town.look("house");
    const doors = vi.fn();
    town.house.onDoor = doors;
    await run(1);
    expect(await town.house.leave()).toBe(true);
    flyTo.mockClear();
    const before = at();
    town.look("city");
    expect(at().distanceTo(before)).toBe(0);
    /* One smooth flight up from the house, never a cut. */
    expect(flyTo).toHaveBeenCalledOnce();
    expect(flyTo.mock.lastCall![3].now).toBeUndefined();
    let there = false;
    void town.city.walkTo("library").then(() => (there = true));
    let last = at(), step = 0;
    for (let i = 0; i < 90 * 30 && !there; i++) {
      await run(1 / 30);
      step = Math.max(step, at().distanceTo(last));
      last = at();
    }
    expect(there).toBe(true);
    expect(step).toBeLessThan(0.6);
    expect(doors).not.toHaveBeenCalled();
    const library = doorFront(CITY_PLACES.find((p) => p.id === "library")!, 1.3);
    expect(Math.hypot(at().x - library.x, at().z - library.z)).toBeLessThan(2.5);
  });

  it.each([[1, "shop"], [1, "library"], [3, "shop"], [3, "library"]] as const)("walks round the sign in the garden (%i rooms, to the %s)", async (rooms, place) => {
    const { town, at, run } = stand(HOUSE_ROOM_IDS.slice(0, rooms));
    town.look("city");
    await run(0.3);
    const home = houseSpot(CITY_PLACES.find((p) => p.id === "home")!);
    const spot = signSpot(rooms), sign = { x: home.x + spot.x, z: home.z + spot.z };
    /* From behind it, from its far side, and by a tap straight across. */
    for (const from of [{ x: sign.x, z: sign.z - 0.9 }, { x: sign.x + 1.8, z: sign.z }, { x: sign.x - 1.7, z: sign.z }]) {
      town.city.put({ ...from, yaw: 0 }, false);
      let nearest = 9;
      const watch = () => { nearest = Math.min(nearest, Math.max(Math.abs(at().x - sign.x) - spot.w / 2, Math.abs(at().z - sign.z) - spot.d / 2)); };
      const across = { x: sign.x + Math.sign(sign.x - from.x) * 1.7, z: sign.z + Math.sign(sign.z - from.z) * 1.5 };
      let there: unknown;
      void town.city.stroll(across).then((v) => (there = v));
      await run(12, () => (watch(), there !== undefined));
      expect(Math.hypot(at().x - across.x, at().z - across.z)).toBeLessThan(0.6);
      town.city.put({ ...from, yaw: 0 }, false);
      there = undefined;
      void town.city.walkTo(place).then((v) => (there = v));
      await run(90, () => (watch(), there !== undefined));
      expect(there).toBe("there");
      expect(nearest).toBeGreaterThan(0.2);
    }
    town.dispose();
  });

  it.each([1, 3])("has a scooter stand at every open door (%i rooms)", (rooms) => {
    const { town, scene } = stand(HOUSE_ROOM_IDS.slice(0, rooms));
    let stands = 0;
    scene.traverse((o) => { if (o.name === "scooter-stand") stands++; });
    expect(stands).toBe(CITY_PLACES.filter((p) => p.opens.kind !== "soon").length);
    town.dispose();
  });

  it.each([[1, false], [1, true], [3, false], [3, true]])("comes home to the door and goes in (%i rooms, scooter %s), and the scooter stands in its place", async (rooms, ride) => {
    const { town, scene, at, run } = stand(HOUSE_ROOM_IDS.slice(0, rooms));
    town.look("city");
    await run(0.3);
    const home = houseSpot(CITY_PLACES.find((p) => p.id === "home")!);
    if (ride) town.city.setRiding("#0284c7");
    for (const from of [{ x: 12, z: 7 }, { x: -12, z: 7 }]) {
      town.city.put({ x: home.x + from.x, z: home.z + from.z, yaw: 0 }, false);
      let there: unknown, inside: unknown;
      void town.city.walkTo("home").then((v) => (there = v));
      await run(40, () => there !== undefined);
      expect(there).toBe("there");
      void town.city.goIn("home").then((v) => (inside = v));
      await run(30, () => inside !== undefined);
      expect(inside).toBe("in");
      expect(at().z).toBeLessThan(front.z);
      await run(1);
      if (ride) {
        const scooter = scene.getObjectByName("scooter")!;
        expect(scooter.visible).toBe(true);
        expect(Math.min(...parked(scene).map((p) => Math.hypot(p.x - scooter.position.x, p.z - scooter.position.z)))).toBeLessThan(1);
      }
      let out: unknown;
      void town.house.leave().then((v) => (out = v));
      await run(30, () => out !== undefined);
      town.look("city");
    }
    town.dispose();
  }, 40000);

  it("parks the scooter when Koda is back in the garden, and takes it again for the next ride", async () => {
    const { town, scene, at, run } = stand();
    town.look("city");
    await run(0.3);
    const home = houseSpot(CITY_PLACES.find((p) => p.id === "home")!);
    town.city.setRiding("#0284c7");
    town.city.put({ x: home.x + 10, z: home.z + 7, yaw: 0 }, false);
    town.look("house");
    town.house.settle();
    await run(25);
    const scooter = scene.getObjectByName("scooter")!;
    expect(scooter.visible).toBe(true);
    expect(Math.min(...parked(scene).map((p) => Math.hypot(p.x - scooter.position.x, p.z - scooter.position.z)))).toBeLessThan(1);
    expect(Math.hypot(at().x - scooter.position.x, at().z - scooter.position.z)).toBeGreaterThan(0.5);
    town.look("city");
    let there: unknown;
    void town.city.walkTo("shop").then((v) => (there = v));
    await run(60, () => there !== undefined);
    expect(there).toBe("there");
    /* It came along, and stands by the Shop now. */
    expect(Math.hypot(at().x - scooter.position.x, at().z - scooter.position.z)).toBeLessThan(9);
    expect(Math.min(...parked(scene).map((p) => Math.hypot(p.x - scooter.position.x, p.z - scooter.position.z)))).toBeLessThan(1);
    town.dispose();
  }, 40000);

  it("has the scooter parked at home when the child jumps back to the house from far away", async () => {
    const { town, scene, at, run } = stand();
    town.look("city");
    await run(0.3);
    town.city.setRiding("#0284c7");
    let there: unknown;
    void town.city.walkTo("library").then((v) => (there = v));
    await run(60, () => there !== undefined);
    expect(there).toBe("there");
    const home = houseSpot(CITY_PLACES.find((p) => p.id === "home")!);
    const scooter = scene.getObjectByName("scooter")!;
    const fromHome = () => Math.hypot(scooter.position.x - home.x, scooter.position.z - home.z);
    expect(fromHome()).toBeGreaterThan(20);
    town.look("house");
    town.house.settle();
    await run(0.2);
    const waits = scooter.position.clone();
    expect(fromHome()).toBeLessThan(12);
    /* Koda walks the last steps; nobody rides from the stand to the door. */
    await run(10);
    expect(scooter.position.distanceTo(waits)).toBeLessThan(0.1);
    expect(Math.hypot(at().x - home.x, at().z - home.z)).toBeLessThan(9);
    town.dispose();
  }, 40000);

  it("goes in by the front door, looks at a room, and comes out again to walk on", async () => {
    const { town, at, run } = stand(["bedroom", "living"]);
    town.look("house");
    await run(0.5);
    let inside: boolean | undefined;
    void town.house.goIn().then((v) => (inside = v));
    await run(25, () => inside !== undefined);
    expect(inside).toBe(true);
    expect(at().z).toBeLessThan(front.z);
    town.house.visit("living");
    await run(6);
    expect(at().x).toBeGreaterThan(front.x + 1);
    let out: boolean | undefined;
    void town.house.leave().then((v) => (out = v));
    await run(25, () => out !== undefined);
    expect(out).toBe(true);
    town.look("city");
    let there: string | undefined;
    void town.city.walkTo("shop").then((v) => (there = v));
    await run(90, () => there !== undefined);
    expect(there).toBe("there");
  });

  it("comes home from the City by its own front door, and a tap on the way calls it off", async () => {
    const { town, at, run } = stand();
    town.look("city");
    await run(0.5);
    let result: string | undefined;
    void town.city.goIn("home").then((v) => (result = v));
    await run(0.4);
    town.tapGround!({ x: -8, y: 0, z: 37 });
    await run(12);
    expect(result).toBe("changed");
    expect(at().z).toBeGreaterThan(front.z + 2);
    result = undefined;
    void town.city.goIn("home").then((v) => (result = v));
    await run(60, () => result !== undefined);
    expect(result).toBe("in");
    expect(at().z).toBeLessThan(front.z);
  });

  it("tells the page when the child taps the street, and lets the house be tapped from the City", async () => {
    const { town, run } = stand([...HOUSE_ROOM_IDS]);
    town.look("house");
    await run(0.5);
    const street = vi.fn();
    town.house.onStreet = street;
    town.tapGround!({ x: front.x + 3, y: 0, z: front.z + 3 });
    expect(street).not.toHaveBeenCalled();
    town.tapGround!({ x: front.x, y: 0, z: front.z + 14 });
    expect(street).toHaveBeenCalledOnce();
    expect(town.pickables().has("room:bedroom")).toBe(true);
    town.look("city");
    expect(town.pickables().has("room:bedroom")).toBe(false);
    expect(town.pickables().has("place:home")).toBe(true);
  });

  it("does the same at once when the child wants less motion", async () => {
    const { town, at, run } = stand(["bedroom"], 0.5, false);
    town.look("house");
    await run(0.2);
    expect(await town.house.goIn()).toBe(true);
    await run(0.1);
    expect(at().z).toBeLessThan(front.z);
    expect(await town.house.leave()).toBe(true);
    await run(0.1);
    expect(at().z).toBeGreaterThan(front.z);
  });
});
