import * as residents from "./residents";
import * as routing from "./residentRoutes";
import * as doors from "./doorWaiting";
import { createElement } from "react";
import { act, fireEvent, render } from "@testing-library/react";
import { CityTravelControls } from "./learning/CityTravelControls";
import { exampleSnapshot } from "./learning/fixtures";
import { selectActivity } from "./learning/plan";
import { OUTDOOR_SKY } from "../worldLook";
import { kodaStreet as classic } from "./kodaStreet";
import * as three from "three";
import { describe, expect, it, vi } from "vitest";
import { closest } from "../../skills/kit/world3d/activities/route";
import { roadRoute } from "../../skills/kit/world3d/activities/roads";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import { createReactions } from "../../skills/kit/world3d/motion/reactions";
import { objectPickId } from "../../skills/kit/world3d/objects/publicObjects";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { buildCity, type CityOptions } from "./cityScene";
import { HOUSE_LOOKS } from "../house/looks";
import { CITY, CITY_PLACES, doorFront } from "./places";

function city(motion = true, options: CityOptions = {}) {
  const avatar = { root: new three.Group(), setPose: vi.fn(), dispose: vi.fn() };
  const motions = createMotions(motion);
  const ctx = {
    three,
    host: document.createElement("div"),
    pick: vi.fn(),
    scene: new three.Scene(),
    camera: new three.PerspectiveCamera(48, 0.6, 0.1, 200),
    motion,
    avatar,
    signal: new AbortController().signal,
    view: { flyTo: vi.fn() },
    motions,
    reactions: createReactions(three, motions, motion),
  } as unknown as PlaceContext;
  return { city: buildCity(options)(ctx), avatar, ctx };
}

function citySounds() {
  return { unlock: vi.fn(), choose: vi.fn(), play: vi.fn(), moment: vi.fn(), sample: vi.fn(), update: vi.fn(), stop: vi.fn() };
}

// Keep the entire map in view for tests that follow a resident across town.
function overview(camera: PlaceContext["camera"]) {
  camera.position.set(0, 90, 0);
  camera.lookAt(0, 0, 0);
  camera.aspect = 1.5;
  camera.fov = 90;
  camera.updateProjectionMatrix();
}

async function play(handle: ReturnType<typeof city>["city"], done: Promise<unknown>) {
  let settled = false;
  void done.then(() => (settled = true));
  for (let i = 0; i < 6000 && !settled; i++) {
    handle.update(1 / 60, i / 60);
    await Promise.resolve();
  }
  return settled;
}

describe("Koda City scene", () => {
  it("lets the sounds follow Koda, and silences them on leaving", () => {
    const sounds = citySounds();
    const { city: c } = city(true, { visitors: [], sounds });
    c.update(1 / 60, 0);
    expect(sounds.update).toHaveBeenCalledWith(expect.objectContaining({ x: expect.any(Number), z: expect.any(Number) }));
    expect(sounds.stop).not.toHaveBeenCalled();
    c.dispose();
    expect(sounds.stop).toHaveBeenCalledTimes(1);
  });

  it("stands the child's own house where Home is, and Koda goes in by its door", async () => {
    const look = HOUSE_LOOKS.castle;
    const rooms = ["bedroom", "living", "bath"] as const;
    const size = (c: ReturnType<typeof city>["city"]) => new three.Box3().setFromObject(c.pickables().get("place:home")!).getSize(new three.Vector3());
    const small = city(true, { visitors: [] }).city;
    const plain = size(small);
    small.dispose();
    const { city: c } = city(true, { visitors: [], ownHouse: { look, rooms } });
    try {
      expect(size(c).length()).toBeGreaterThan(plain.length());
      await play(c, c.arrived);
      expect(await play(c, c.walkTo("home"))).toBe(true);
      const entering = c.goIn("home");
      await play(c, entering);
      expect(await entering).toBe("in");
    } finally {
      c.dispose();
    }
  });

  it.each([true, false])("opens the shop door as Koda comes up and shuts it once Koda is in, motion=%s", async motion => {
    const sounds = citySounds();
    const { city: c } = city(motion, { layout: classic, visitors: [], sounds });
    try {
      await play(c, c.arrived);
      sounds.play.mockClear();
      const swung = () => sounds.play.mock.calls.filter(([id]) => id === "door" || id === "doorClose");
      await play(c, c.walkTo("shop"));
      /* An automatic door: it is open before Koda asks to go in. */
      expect(swung()).toHaveLength(motion ? 1 : 0);
      const entering = c.goIn("shop");
      expect(await play(c, entering)).toBe(true);
      expect(await entering).toBe("in");
      const swings = swung();
      expect(swings.map(([id]) => id)).toEqual(["door", "doorClose"]);
      expect(swings[0][1]).toEqual(swings[1][1]);
    } finally {
      c.dispose();
    }
  });

  it.each([true, false])("parks the bus at the first stop before departure, motion=%s", motion => {
    const { city: c, ctx } = city(motion, { visitors: [] });
    try {
      const bus = ctx.scene.getObjectByName("city-bus")!;
      const start = bus.position.clone();
      expect(start).toMatchObject(c.traffic.bus!.stops[0].at);
      for (let i = 0; i < 150; i++) c.update(1 / 60, i / 60);
      expect(bus.position.equals(start)).toBe(true);
      for (let i = 150; i < 270; i++) c.update(1 / 60, i / 60);
      expect(bus.position.equals(start)).toBe(!motion);
    } finally {
      c.dispose();
    }
  });

  it("gives cars and people their turns, with a sound where Koda crosses", async () => {
    const sounds = citySounds();
    const { city: c, ctx } = city(true, { layout: classic, visitors: [], sounds });
    try {
      const lights = ctx.scene.getObjectByName("city-traffic-lights") as three.InstancedMesh;
      const version = lights.instanceColor!.version;
      /* Into the plaza over its road, then across it. */
      c.tapGround({ x: 0, y: 0, z: 5 });
      for (let i = 0; i < 1200; i++) {
        c.update(1 / 60, i / 60);
        await Promise.resolve();
      }
      const trip = c.walkTo("cityhall");
      expect(await play(c, trip)).toBe(true);
      expect(await trip).toBe("there");
      expect(sounds.play).toHaveBeenCalledWith("crossing", expect.objectContaining({ x: expect.any(Number), z: expect.any(Number) }));
      /* One walk light at a time, a breath apart: never so many that a bell or door goes unheard. */
      for (let i = 0; i < 20; i++) {
        sounds.play.mockClear();
        for (let f = 0; f < 90; f++) c.update(1 / 60, f / 60);
        expect(sounds.play.mock.calls.filter(([id]) => id === "crossing").length).toBeLessThanOrEqual(1);
      }
      expect(lights.instanceColor!.version).toBeGreaterThan(version);
    } finally {
      c.dispose();
    }
  });

  it.each([classic])("keeps the bus stops clear of lamps on revision $revision", layout => {
    const { city: c, ctx } = city(true, { layout });
    try {
      const stops = c.traffic.bus?.stops;
      const pads = ctx.scene.getObjectByName("city-bus-stops") as three.InstancedMesh;
      expect(pads.count).toBe(stops?.length);
      stops!.forEach(({ wait }, i) => {
        const matrix = new three.Matrix4();
        pads.getMatrixAt(i, matrix);
        expect(matrix.elements[12]).toBeCloseTo(wait.x);
        expect(matrix.elements[14]).toBeCloseTo(wait.z);
      });
      expect(stops?.map(s => s.id)).toEqual(classic.paths.drive.stops.map(s => s.id));
      for (const stop of stops!) {
        for (const lamp of c.roads.hazards!) {
          expect(closest(stop.at, stop.wait, lamp).d, stop.id).toBeGreaterThan(lamp.r + 0.35);
        }
      }
    } finally {
      c.dispose();
    }
  });

  it("lets the child tap every place, and nothing else", () => {
    const { city: c } = city();
    const places = CITY_PLACES.map((p) => `place:${p.id}`);
    const objects = c.objects.map((o) => `object:${o.id}`);
    expect([...c.pickables().keys()].sort()).toEqual([...places, ...objects].sort());
  });

  it("keeps every sign off the paths, so no walk runs through one (SC4-02)", () => {
    const { city: c } = city(false, { visitors: [] });
    const { points, links } = c.roads;
    for (const sign of c.objects.filter((o) => o.kind === "sign")) {
      const { x, z } = sign.at;
      const gap = Math.min(...links.map(([a, b]) => {
        const p = points[a], q = points[b], dx = q.x - p.x, dz = q.z - p.z;
        const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(x - p.x - t * dx, z - p.z - t * dz);
      }));
      expect(gap, sign.id).toBeGreaterThanOrEqual(1.5);
    }
    c.dispose();
  });

  it("walks Koda to the edge of each flower bed, facing it (SC4-03)", async () => {
    const { city: c, avatar } = city(true, { visitors: [] });
    for (const bed of c.objects.filter((o) => o.kind === "garden")) {
      const there = c.lookAt(`object:${bed.id}`);
      expect(await play(c, there), bed.id).toBe(true);
      expect(await there, bed.id).toBe(true);
      const off = Math.hypot(avatar.root.position.x - bed.at.x, avatar.root.position.z - bed.at.z);
      expect(off, bed.id).toBeGreaterThan(4.5);
      expect(off, bed.id).toBeLessThan(6.5);
    }
    c.dispose();
  });

  it("takes Koda to the playground to hop the stones, dance and spin, just for fun (SC4-04)", async () => {
    const { city: c, avatar } = city(true, { visitors: [] });
    const park = c.objects.find((o) => o.kind === "playground")!;
    const id = `object:${park.id}`;
    const there = c.lookAt(id);
    expect(await play(c, there)).toBe(true);
    expect(await there).toBe(true);
    const tops: number[] = [];
    const hop = c.play(id, "hop");
    let settled = false;
    void hop.then(() => (settled = true));
    for (let i = 0; i < 6000 && !settled; i++) {
      c.update(1 / 60, i / 60);
      tops.push(avatar.setPose.mock.calls.at(-1)?.[0]?.jump ?? 0);
      await Promise.resolve();
    }
    expect(await hop).toBe(true);
    // Up on the stones on the way, and off the pad's far side at the end.
    expect(Math.max(...tops)).toBeGreaterThan(0.2);
    const stones = park.stones!;
    const nearest = Math.min(...stones.map((s) => Math.hypot(avatar.root.position.x - s.x, avatar.root.position.z - s.z)));
    expect(nearest).toBeGreaterThan(0.6);
    expect(nearest).toBeLessThan(2);
    for (const move of ["dance", "spin"] as const) {
      const done = c.play(id, move);
      expect(await play(c, done), move).toBe(true);
      expect(await done).toBe(true);
    }
    expect(await c.play("object:bench-0", "dance")).toBe(false);
    c.dispose();
  });

  it("with reduced motion, places Koda at every object at once, no walking or hopping (SC4-05)", async () => {
    const { city: c, avatar } = city(false, { visitors: [] });
    for (const object of c.objects) {
      const id = `object:${object.id}`;
      const done = object.kind === "bench" ? c.sit(id) : c.lookAt(id);
      // Settles in a moment (sitting down still takes its short beat), with no walk in between.
      let frames = 0;
      let settled = false;
      void done.then(() => (settled = true));
      while (!settled && frames < 600) {
        c.update(1 / 60, frames++ / 60);
        await Promise.resolve();
      }
      expect(frames, object.id).toBeLessThan(120);
      expect(await done, object.id).toBe(true);
      c.update(1 / 60, 0);
      const off = Math.hypot(avatar.root.position.x - object.at.x, avatar.root.position.z - object.at.z);
      expect(off, object.id).toBeLessThan((object.reach ?? 1.1) + 0.6);
    }
    const park = c.objects.find((o) => o.kind === "playground")!;
    for (const move of ["hop", "dance", "spin"] as const) {
      const done = c.play(`object:${park.id}`, move);
      expect(await play(c, done), move).toBe(true);
      expect(await done, move).toBe(true);
    }
    c.dispose();
  });

  it("sails the boat up and down without ever going through a bridge", () => {
    const { city: c, ctx } = city(true, { visitors: [] });
    const boat = ctx.scene.getObjectByName("city-boat")!;
    const decks = CITY.terrain.bridges.map((b) => ({ minZ: b.z - b.width / 2, maxZ: b.z + b.width / 2 }));
    const seen: number[] = [];
    for (let i = 0; i < 60 * 240; i++) {
      c.update(1 / 60, i / 60);
      const z = boat.position.z;
      seen.push(z);
      // The hull is 2.4 m long: no part of it under a deck.
      for (const deck of decks) expect(z + 1.2 < deck.minZ || z - 1.2 > deck.maxZ, `boat at ${z.toFixed(2)}`).toBe(true);
    }
    // It really moves, both ways.
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(20);
    c.dispose();
  });

  it("keeps the playground pad clear of every path (SC4-04)", () => {
    const { city: c } = city(false, { visitors: [] });
    const { points, links } = c.roads;
    for (const park of c.objects.filter((o) => o.kind === "playground")) {
      const { x, z } = park.at;
      const gap = Math.min(...links.map(([a, b]) => {
        const p = points[a], q = points[b], dx = q.x - p.x, dz = q.z - p.z;
        const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(x - p.x - t * dx, z - p.z - t * dz);
      }));
      expect(gap, park.id).toBeGreaterThanOrEqual(3.5);
    }
    c.dispose();
  });

  it("walks Koda up to a tapped sign and turns to read it (SC4-02)", async () => {
    const { city: c, avatar } = city(true, { visitors: [] });
    for (const sign of c.objects.filter((o) => o.kind === "sign")) {
      const there = c.lookAt(`object:${sign.id}`);
      const done = await play(c, there);
      expect(done, `${sign.id} stuck at ${avatar.root.position.x.toFixed(2)},${avatar.root.position.z.toFixed(2)}`).toBe(true);
      expect(await there, sign.id).toBe(true);
      for (let i = 0; i < 30; i++) c.update(1 / 60, i / 60);
      // Beside the board, close enough to read it.
      const off = Math.hypot(avatar.root.position.x - sign.at.x, avatar.root.position.z - sign.at.z);
      expect(off, `${sign.id} at ${avatar.root.position.x.toFixed(1)},${avatar.root.position.z.toFixed(1)}`).toBeGreaterThan(0.7);
      expect(off, `${sign.id} at ${avatar.root.position.x.toFixed(1)},${avatar.root.position.z.toFixed(1)}`).toBeLessThan(1.5);
    }
    expect(await c.lookAt("object:bench-0")).toBe(false);
    c.dispose();
  });

  it("walks Koda to a tapped bench and sits there; another tap takes over (SC4-01)", async () => {
    const { city: c, avatar } = city(true, { visitors: [] });
    const benches = c.objects.filter((o) => o.kind === "bench");
    for (const seat of benches) {
      const sat = c.sit(`object:${seat.id}`);
      expect(await play(c, sat), seat.id).toBe(true);
      expect(await sat, seat.id).toBe(true);
      for (let i = 0; i < 60; i++) c.update(1 / 60, i / 60);
      // On the seat, not merely in front of it.
      expect(Math.hypot(avatar.root.position.x - seat.at.x, avatar.root.position.z - seat.at.z), seat.id).toBeLessThan(0.3);
    }
    const bench = benches[0];
    expect(await c.sit("object:nowhere")).toBe(false);
    const again = c.sit(`object:${bench.id}`);
    c.wonder();
    expect(await play(c, again)).toBe(true);
    expect(await again).toBe(false);
    c.dispose();
  });

  it("routes every place label through the scene picker and leaves friend names passive", () => {
    const { city: c, ctx } = city(true, { visitors: [{ id: "a", tone: "#38bdf8", name: "Dara" }] });
    const buttons = ctx.host!.querySelectorAll("button[data-place]");
    expect(buttons).toHaveLength(CITY_PLACES.length);
    for (const place of CITY_PLACES) {
      const button = ctx.host!.querySelector<HTMLButtonElement>(`button[data-place="${place.id}"]`)!;
      button.click();
      expect(ctx.pick).toHaveBeenLastCalledWith(`place:${place.id}`);
    }
    expect(ctx.pick).toHaveBeenCalledTimes(CITY_PLACES.length);
    c.dispose();
  });

  it("uses the last choice made during the Home exit", async () => {
    const { city: c, avatar } = city(true, { from: "home", to: "school", visitors: [] });
    const first = c.walkTo("library");
    const redirect = c.walkTo("shop");
    expect(await play(c, redirect)).toBe(true);
    expect(await first).toBe("changed");
    expect(await redirect).toBe("there");
    const shop = doorFront(CITY_PLACES.find((place) => place.id === "shop")!, 1.3);
    expect(Math.hypot(avatar.root.position.x - shop.x, avatar.root.position.z - shop.z)).toBeLessThan(1.1);
    c.dispose();
  });

  it("walks Koda to the Shop, stops in front, and goes in only when asked", async () => {
    const { city: c, avatar } = city();
    let result = "";
    expect(await play(c, c.walkTo("shop").then((r) => (result = r)))).toBe(true);
    expect(result).toBe("there");
    const poses = avatar.setPose.mock.calls.map(([pose]) => pose);
    expect(poses.some(pose => pose.swing > 0.9)).toBe(true);
    expect(poses.some(pose => pose.swing < -0.9)).toBe(true);
    expect(poses.at(-1)).toMatchObject({ stride: expect.closeTo(0), swing: undefined });
    expect(avatar.root.visible).toBe(true);
    expect(await play(c, c.goIn("shop"))).toBe(true);
    expect(avatar.root.visible).toBe(false);
  });

  it("walks from a waiting spot through the open Fun Park gate", async () => {
    const { city: c, avatar } = city(true, { visitors: [] });
    expect(await play(c, c.walkTo("funpark"))).toBe(true);
    const enter = c.goIn("funpark");
    expect(await play(c, enter)).toBe(true);
    expect(await enter).toBe("in");
    expect(avatar.root.visible).toBe(false);
    c.dispose();
  });

  it("finds a way to every place's door, round the buildings (the Fun Park too)", async () => {
    for (const place of CITY_PLACES) {
      const { city: c, avatar } = city();
      let result = "";
      expect(await play(c, c.walkTo(place.id).then((r) => (result = r))), place.id).toBe(true);
      expect(result, place.id).toBe("there");
      const door = doorFront(place, 1.3);
      expect(Math.hypot(avatar.root.position.x - door.x, avatar.root.position.z - door.z), place.id).toBeLessThan(place.id === "home" ? 1.7 : 1.1);
    }
    /* Walks Koda to all 13 doors: ~20 s on a busy CI machine, so it gets more than the default 20 s. */
  }, 60_000);

  it("runs on a city route and returns to walking without choosing the destination again", async () => {
    const { city: c, avatar } = city();
    c.setRunning(true);
    const trip = c.walkTo("shop");
    for (let i = 0; i < 90; i++) {
      c.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(avatar.setPose.mock.calls.some(([pose]) => pose.swing > 1.2 && pose.lean > 0.1)).toBe(true);
    c.setRunning(false);
    expect(await play(c, trip)).toBe(true);
    expect(await trip).toBe("there");
  });

  it("goes into Adventure Zone through its portal", async () => {
    const { city: c, avatar } = city();
    expect(await play(c, c.walkTo("adventure"))).toBe(true);
    expect(await play(c, c.goIn("adventure"))).toBe(true);
    expect(avatar.root.visible).toBe(false);
  });

  it("walks out of home and on to the place chosen at home", async () => {
    const { city: c, avatar } = city(true, { from: "home", to: "shop" });
    expect(await play(c, c.arrived)).toBe(true);
    expect(await play(c, c.walkTo("shop"))).toBe(true);
    expect(avatar.root.visible).toBe(true);
  });

  it("frames Home on the first frame and clears two waiting friends before following Koda", async () => {
    const near = vi.fn();
    const { city: c, avatar, ctx } = city(true, { from: "home", to: "school", onNear: near });
    const waiting = { revision: 1, state: "arrived", place: "home" } as const;
    c.setFriends(["one", "two"].map((id) => ({ ...waiting, id, generation: id })), "Friend");
    c.update(1 / 60, 0);
    ctx.camera.updateMatrixWorld();
    const door = doorFront(CITY_PLACES.find((place) => place.id === "home")!, 0.5);
    const focus = new three.Vector3(door.x, 1, door.z).project(ctx.camera);
    expect(Math.abs(focus.x)).toBeLessThan(0.2);
    expect(Math.abs(focus.y)).toBeLessThan(0.2);
    expect(c.follow?.()).toBeNull();
    expect(await play(c, c.arrived)).toBe(true);
    expect(ctx.view.flyTo).toHaveBeenCalledOnce();
    expect(near).not.toHaveBeenCalledWith("home");
    expect(avatar.root.position.distanceTo(new three.Vector3(door.x, 0, door.z))).toBeGreaterThan(3);
    expect(await play(c, c.walkTo("school"))).toBe(true);
    c.dispose();
  });

  it("carries on from where Koda already stands outside the house: no door opens, no walk back", async () => {
    const start = { x: 0.4, z: 28.4, yaw: 0.4 };
    const sounds = citySounds();
    const { city: c, avatar } = city(true, { from: "home", start, visitors: [], sounds });
    for (let i = 0; i < 90; i++) { await Promise.resolve(); c.update(1 / 60, i / 60); }
    expect(avatar.root.position.x).toBeCloseTo(start.x, 1);
    expect(avatar.root.position.z).toBeCloseTo(start.z, 1);
    expect(sounds.play).not.toHaveBeenCalledWith("door", expect.anything());
    const trip = c.walkTo("library");
    expect(await play(c, trip)).toBe(true);
    expect(await trip).toBe("there");
    c.dispose();
  });

  it("brings Koda out of the door Koda went in by", () => {
    const { city: c, avatar } = city(true, { from: "home" });
    c.update(1 / 60, 0);
    const door = doorFront(CITY_PLACES.find((p) => p.id === "home")!, 0);
    expect(Math.hypot(avatar.root.position.x - door.x, avatar.root.position.z - door.z)).toBeLessThan(2);
  });

  it("pauses distant actors outside the camera and resumes without catching up", async () => {
    const { city: c, ctx, avatar } = city();
    const people = () => c.others().filter(p => p.radius === 0.35);
    overview(ctx.camera);
    for (let i = 0; i < 240; i++) {
      c.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    const before = people();
    ctx.camera.position.set(0, 100, 0);
    ctx.camera.lookAt(0, 200, 0);
    for (let i = 240; i < 420; i++) {
      c.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(people().length).toBeLessThan(before.length);
    const near = avatar.root.position;
    overview(ctx.camera);
    c.update(1 / 60, 7);
    const resumed = people();
    expect(resumed).toHaveLength(before.length);
    const far = before.map((p, i) => ({ p, i })).filter(({ p }) => Math.hypot(p.x - near.x, p.z - near.z) > 16);
    expect(far.length).toBeGreaterThan(0);
    for (const { p, i } of far) {
      expect(Math.hypot(resumed[i].x - p.x, resumed[i].z - p.z)).toBeLessThan(0.1);
    }
    for (let i = 421; i < 541; i++) {
      c.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    const after = people();
    expect(far.some(({ p, i }) => Math.hypot(after[i].x - p.x, after[i].z - p.z) > 0.5)).toBe(true);
    c.dispose();
  });

  it("restores resident facial details when the camera returns from the overview", () => {
    const { city: c, ctx } = city();
    try {
      overview(ctx.camera);
      c.update(1 / 60, 0);
      const face = ctx.scene.getObjectByName("city-neighbour-face")!;
      const person = face.parent!.parent!;
      expect(person.visible).toBe(true);
      expect(face.visible).toBe(false);
      const at = person.position;
      function view(distance: number) {
        ctx.camera.position.set(at.x, at.y, at.z + distance);
        ctx.camera.lookAt(at);
        c.update(1 / 60, 0);
        return face.visible;
      }
      expect(view(33)).toBe(false);
      expect(view(15)).toBe(true);
      expect(view(33)).toBe(true);
      expect(view(42)).toBe(false);
    } finally {
      c.dispose();
    }
  });

  it("keeps residents moving more slowly with reduced motion", async () => {
    async function distance(motion: boolean) {
      const { city: c, ctx } = city(motion);
      overview(ctx.camera);
      let total = 0;
      let previous = c.others().filter(p => p.radius === 0.35);
      for (let i = 0; i < 480; i++) {
        c.update(1 / 60, i / 60);
        await Promise.resolve();
        const current = c.others().filter(p => p.radius === 0.35);
        current.forEach((p, j) => { total += Math.hypot(p.x - previous[j].x, p.z - previous[j].z); });
        previous = current;
      }
      c.dispose();
      return total;
    }
    const reduced = await distance(false);
    expect(reduced).toBeGreaterThan(0);
    expect(reduced).toBeLessThan(await distance(true) * 0.6);
  });

  it("follows the scheduled stops in order and returns to the first one", async () => {
    const schedule = vi.spyOn(residents, "residentSchedules").mockReturnValueOnce([{
      id: "neighbour-0", tone: "#38bdf8",
      day: [{ place: "school", waitSeconds: 4 }, { place: "library", waitSeconds: 4 }],
    }]);
    const { city: c, ctx } = city();
    schedule.mockRestore();
    overview(ctx.camera);
    const stops: string[] = [];
    let still = 0;
    let previous = c.others()[0];
    try {
      for (let frame = 0; frame < 7000 && stops.length < 3; frame++) {
        c.update(1 / 30, frame / 30);
        await Promise.resolve();
        const person = c.others()[0];
        const moved = Math.hypot(previous.x - person.x, previous.z - person.z);
        previous = person;
        if (moved > 0.001) {
          still = 0;
          continue;
        }
        if (++still !== 100) continue;
        const place = CITY_PLACES.find(p => {
          const front = doorFront(p, 0);
          return Math.hypot(front.x - person.x, front.z - person.z) < 6.5;
        });
        stops.push(place?.id ?? "off route");
      }
      expect(stops).toEqual(["school", "library", "school"]);
    } finally {
      c.dispose();
    }
  });

  it("includes both travelling learners' reserved spots in resident destination checks", async () => {
    const reservations = vi.spyOn(doors, "doorWaiting");
    const routes = vi.spyOn(routing, "residentRoutes");
    const { city: c, ctx } = city(true, { to: "school" });
    const waiting = reservations.mock.results[0].value as ReturnType<typeof doors.doorWaiting>;
    const planner = routes.mock.results[0].value as ReturnType<typeof routing.residentRoutes>;
    const route = vi.spyOn(planner, "route");
    try {
      overview(ctx.camera);
      c.setFriends([{ id: "one", generation: "a", revision: 1, state: "walking", place: "school" }], "Friend");
      void c.walkTo("school");
      const spots = waiting.reserved();
      expect(spots).toHaveLength(2);
      expect(spots[0]).not.toEqual(spots[1]);
      for (let i = 0; i < 180; i++) {
        c.update(1 / 60, i / 60);
        await Promise.resolve();
      }
      expect(route).toHaveBeenCalled();
      for (const [, , occupied] of route.mock.calls) {
        expect(occupied).toEqual(expect.arrayContaining(spots));
      }
      c.setFriends([], "Friend");
      expect(waiting.reserved()).toEqual([spots[1]]);
    } finally {
      c.dispose();
      route.mockRestore();
      routes.mockRestore();
      reservations.mockRestore();
    }
  });

  it("hands a resident bench to Koda and resumes the route without a learner prompt", async () => {
    const onNear = vi.fn();
    const { city: c, ctx } = city(true, { layout: classic, onNear });
    overview(ctx.camera);
    try {
      const seats = c.objects.filter(o => o.seat);
      const tick = async (frame: number) => {
        c.update(1 / 30, frame / 30);
        await Promise.resolve();
      };
      for (let frame = 0; frame < 5400; frame++) {
        await tick(frame);
        if (frame % 10) continue;
        const walkers = c.others().filter(w => w.radius === 0.35);
        const bench = seats.find(b => walkers.some(w => Math.hypot(w.x - b.at.x, w.z - b.at.z) < 0.1));
        if (!bench) continue;
        const index = walkers.findIndex(w => Math.hypot(w.x - bench.at.x, w.z - bench.at.z) < 0.1);
        expect(onNear.mock.calls.filter(([place]) => place != null)).toEqual([]);
        const sat = c.sit(`object:${bench.id}`);
        for (let j = 1; j <= 60; j++) await tick(frame + j);
        const resident = c.others()[index];
        expect(Math.hypot(resident.x - bench.at.x, resident.z - bench.at.z)).toBeGreaterThan(0.7);
        expect(await play(c, sat)).toBe(true);
        expect(await sat).toBe(true);
        const departed = c.others()[index];
        expect(Math.hypot(departed.x - bench.at.x, departed.z - bench.at.z)).toBeGreaterThan(2);
        return;
      }
      throw new Error("No resident reached a bench");
    } finally {
      c.dispose();
    }
  });

  it("keeps a matching resident anonymous when a friend joins and leaves", () => {
    vi.spyOn(residents, "residentSchedules").mockReturnValueOnce([{
      id: "neighbour-0", tone: "#7c3aed", day: [{ place: "school", waitSeconds: 4 }],
    }]);
    const { city: c, ctx } = city();
    try {
      overview(ctx.camera);
      const labels = () => Array.from(ctx.host!.querySelectorAll(".city-label.koda-glass"), el => el.textContent);
      const places = labels();
      expect(places).toHaveLength(CITY_PLACES.length);
      c.setFriends([{ id: "neighbour-0", generation: "a", revision: 1, nickname: "Dara", state: "arrived", place: "school" }], "Friend");
      c.update(1 / 60, 0);
      expect(c.others().filter(p => p.radius === 0.35)).toHaveLength(2);
      expect(labels()).toEqual([...places, "Dara · Waiting"]);
      c.setFriends([], "Friend");
      c.update(1 / 60, 1 / 60);
      expect(c.others().filter(p => p.radius === 0.35)).toHaveLength(1);
      expect(labels()).toEqual(places);
      expect(ctx.scene.getObjectByName("city-friend-a")).toBeUndefined();
    } finally {
      c.dispose();
    }
  });

  it("keeps scheduled residents out of the friend labels and learner prompts", () => {
    const onNear = vi.fn();
    const { city: c, ctx } = city(true, { residentSeed: 0, onNear });
    for (let i = 0; i < 180; i++) c.update(1 / 30, i / 30);
    expect(ctx.host!.querySelectorAll(".city-label.koda-glass")).toHaveLength(CITY_PLACES.length);
    expect(ctx.host!.textContent).not.toContain("neighbour-");
    expect(onNear.mock.calls.filter(([place]) => place != null)).toEqual([]);
    c.dispose();
  });

  it("fills the city with other Kodas, and real friends show their nickname", () => {
    const { ctx } = city(true, { visitors: [{ id: "a", tone: "#38bdf8", name: "Dara" }, { id: "b", tone: "#f472b6" }] });
    expect(ctx.host!.querySelectorAll(".city-label.koda-glass")).toHaveLength(CITY_PLACES.length + 1);
    expect(ctx.host!.textContent).toContain("Dara");
  });

  it("leaves room beside a waiting friend and keeps the doorway usable", async () => {
    const { city: c, ctx, avatar } = city(true, { visitors: [] });
    const first = { id: "one", generation: "a", revision: 1, state: "arrived", place: "shop", nickname: "Dara" } as const;
    c.setFriends([first], "Friend");
    c.update(1 / 60, 0);
    const dara = ctx.scene.getObjectByName("city-friend-a")!;
    const original = dara.position.clone();
    expect(ctx.host!.textContent).toContain("Dara · Waiting");
    expect(await play(c, c.walkTo("shop"))).toBe(true);
    expect(dara.position.distanceTo(original)).toBeLessThan(0.1);
    expect(avatar.root.position.distanceTo(original)).toBeGreaterThan(1.5);
    const here = avatar.root.position.clone();
    c.setFriends([first, { ...first, id: "two", generation: "b", nickname: "Nita" }], "Friend");
    for (let i = 0; i < 120; i++) c.update(1 / 60, i / 60);
    const nita = ctx.scene.getObjectByName("city-friend-b")!;
    expect(nita.position.distanceTo(here)).toBeGreaterThan(1.2);
    expect(nita.position.distanceTo(original)).toBeGreaterThan(1.2);
    expect(avatar.root.position.distanceTo(here)).toBeLessThan(0.1);
    expect(avatar.root.visible).toBe(true);
    expect(await play(c, c.goIn("shop"))).toBe(true);
    expect(avatar.root.visible).toBe(false);
    expect(dara.position.distanceTo(original)).toBeLessThan(0.1);
    c.setFriends([], "Friend");
    expect(ctx.host!.textContent).not.toContain("Dara");
    c.dispose();
    expect(ctx.host!.childElementCount).toBe(0);
  });

  describe("meeting a friend on the street", () => {
    const words = { one: (name: string) => `Oh! Hello, ${name}!`, all: "Hello, friends!", back: "Hi!", onMeet: vi.fn(), onBusy: vi.fn() };
    const dara = { id: "one", generation: "a", revision: 1, state: "arrived", place: "shop", nickname: "Dara" } as const;
    const run = (c: ReturnType<typeof city>["city"], seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) c.update(1 / 60, i / 60);
    };

    it.each([true, false])("says hello once on coming near, and the friend answers (motion: %s)", async (motion) => {
      words.onMeet.mockClear();
      words.onBusy.mockClear();
      const { city: c, ctx } = city(motion, { visitors: [] });
      c.setFriends([dara], "Friend", words);
      expect(await play(c, c.walkTo("shop"))).toBe(true);
      run(c, 1.4);
      expect(ctx.host!.textContent).toContain("Oh! Hello, Dara!");
      expect(ctx.host!.textContent).toContain("Hi!");
      run(c, 10);
      expect(ctx.host!.textContent).not.toContain("Oh! Hello");
      expect(ctx.host!.textContent).not.toContain("Hi!");
      expect(words.onMeet).toHaveBeenCalledOnce();
      expect(words.onBusy.mock.calls).toEqual([[true], [false]]); // the "Go in?" card waits, then comes
      c.greet("one"); // the child taps the friend
      run(c, 1);
      expect(words.onMeet).toHaveBeenCalledTimes(2);
      c.dispose();
      expect(ctx.host!.childElementCount).toBe(0);
    });

    it("Koda and the friend turn to each other, both still showing the child the face", async () => {
      const { city: c, ctx, avatar } = city(true, { visitors: [] });
      c.setFriends([dara], "Friend", words);
      await play(c, c.walkTo("shop"));
      const shop = CITY_PLACES.find((p) => p.id === "shop")!;
      const eye = doorFront(shop, 12); // the view follows Koda from the street
      ctx.camera.position.set(eye.x, 6, eye.z);
      run(c, 2.4);
      const koda = avatar.root, friend = ctx.scene.getObjectByName("city-friend-a")!;
      for (const [one, other] of [[koda, friend], [friend, koda]]) {
        const facing = (at: { x: number; z: number }) => Math.cos(one.rotation.y - Math.atan2(at.x - one.position.x, at.z - one.position.z));
        expect(facing(other.position)).toBeGreaterThan(0);
        expect(facing(ctx.camera.position)).toBeGreaterThan(0.6);
      }
      c.dispose();
    });

    it("leaves a friend who is going in alone", async () => {
      words.onMeet.mockClear();
      const { city: c } = city(true, { visitors: [] });
      await play(c, c.walkTo("shop"));
      c.setFriends([dara], "Friend", words);
      c.setFriends([{ ...dara, revision: 2, state: "entered" }], "Friend", words);
      run(c, 3);
      expect(words.onMeet).not.toHaveBeenCalled();
      c.dispose();
    });
  });

  it("keeps lamps clear of every road and detours around a post on a shortcut", () => {
    const { city: c } = city();
    const { points, links, hazards = [] } = c.roads;
    expect(hazards.length).toBeGreaterThan(10);
    for (const lamp of hazards) {
      expect(Math.min(...links.map(([a, b]) => closest(points[a], points[b], lamp).d))).toBeGreaterThanOrEqual(1.2);
    }
    const lamp = hazards[0];
    const start = { x: lamp.x - 1.5, z: lamp.z };
    const end = { x: lamp.x + 1.5, z: lamp.z };
    const path = [start, ...roadRoute(c.roads, start, end)];
    for (let i = 1; i < path.length; i++) {
      expect(closest(path[i - 1], path[i], lamp).d).toBeGreaterThanOrEqual(lamp.r);
    }
    c.dispose();
  });

  it("positions the same friend at every City destination in reduced motion", () => {
    const { city: c, ctx } = city(false, { visitors: [] });
    const friend = { id: "pair", generation: "visit" };
    for (const [index, place] of CITY_PLACES.entries()) {
      c.setFriends([{ ...friend, revision: index, state: "arrived", place: place.id }], "Friend");
      c.update(1 / 60, index);
      const actor = ctx.scene.getObjectByName("city-friend-visit")!;
      const door = doorFront(place, 1.3);
      expect(Math.hypot(actor.position.x - door.x, actor.position.z - door.z), place.id).toBeLessThan(place.id === "home" ? 1.7 : 1.1);
    }
    c.dispose();
  });

  it("keeps a friend's own avatar when they go in, since going in carries no outfit", async () => {
    const { city: c, ctx } = city(true, { visitors: [] });
    const { KODA_AVATAR_IDS } = await import("../../lib/kodaAvatarIds");
    const state = { id: "pair", generation: "visit", nickname: "Nita" };
    const appearance = { avatar: KODA_AVATAR_IDS[0], items: [] };
    c.setFriends([{ ...state, revision: 1, state: "arrived", place: "shop", appearance }], "Friend");
    const friend = ctx.scene.getObjectByName("city-friend-visit")!;
    const nameHeight = () => Math.max(...friend.children.map((child) => child.position.y));
    expect(nameHeight()).toBeCloseTo(2.45);
    c.setFriends([{ ...state, revision: 2, state: "entered", place: "shop" }], "Friend");
    // Still dressed: the name stays above their avatar, not on a stand-in figure.
    expect(nameHeight()).toBeCloseTo(2.45);
    c.dispose();
  });

  it("reuses a friend's actor on redirect, stops it, and finishes only a confirmed entry", async () => {
    const { city: c, ctx, avatar } = city(true, { visitors: [] });
    const state = { id: "pair", generation: "visit" };
    const tagged = () => ctx.scene.getObjectByName("city-friend-visit");
    const step = async (frames: number) => {
      for (let i = 0; i < frames; i++) {
        c.update(1 / 60, i / 60);
        await Promise.resolve();
      }
    };
    c.setFriends([{ ...state, revision: 1, state: "walking", place: "school" }], "Friend");
    await step(90);
    const actor = tagged()!;
    expect(actor).toBeTruthy();
    const beforeRedirect = actor.position.clone();
    c.setFriends([{ ...state, revision: 2, state: "walking", place: "shop" }], "Friend");
    expect(tagged()).toBe(actor);
    expect(actor.position.distanceTo(beforeRedirect)).toBe(0);
    await step(150);
    expect(actor.position.distanceTo(beforeRedirect)).toBeGreaterThan(1);
    c.setFriends([{ ...state, revision: 3, state: "idle" }], "Friend");
    await step(1);
    const stopped = actor.position.clone();
    await step(120);
    expect(actor.position.distanceTo(stopped)).toBe(0);
    c.setFriends([{ ...state, revision: 4, state: "arrived", place: "shop" }], "Friend");
    await step(120);
    expect(tagged()).toBe(actor);
    const shop = doorFront(CITY_PLACES.find((p) => p.id === "shop")!, 1.3);
    expect(Math.hypot(actor.position.x - shop.x, actor.position.z - shop.z)).toBeCloseTo(0.95);
    const entry = { ...state, revision: 5, state: "entered", place: "shop" } as const;
    c.setFriends([entry], "Friend");
    await step(300);
    expect(tagged()).toBeUndefined();
    expect(avatar.root.visible).toBe(true);
    c.setFriends([entry], "Friend");
    expect(tagged()).toBeUndefined();
    c.setFriends([{ ...state, revision: 6, state: "idle" }], "Friend");
    expect(tagged()).toBeDefined();
    c.setFriends([], "Friend");
    expect(tagged()).toBeUndefined();
    /* Only what drives is left: no person. */
    expect(c.others().some(({ radius }) => radius === 0.35)).toBe(false);
    c.dispose();
  });

  it("keeps Koda on the paths all the way to the School: never across the grass", async () => {
    const { city: c, avatar } = city();
    const off: string[] = [];
    const onRoad = (x: number, z: number) =>
      c.roads.links.some(([i, j]) => {
        const a = c.roads.points[i];
        const b = c.roads.points[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)) < 1.3;
      });
    const door = doorFront(CITY_PLACES.find((p) => p.id === "school")!, 0);
    let settled = false;
    void c.walkTo("school").then(() => (settled = true));
    for (let i = 0; i < 4000 && !settled; i++) {
      c.update(1 / 60, i / 60);
      const { x, z } = avatar.root.position;
      if (avatar.root.visible && Math.hypot(x - door.x, z - door.z) > 3.5 && !onRoad(x, z)) off.push(`${x.toFixed(1)},${z.toFixed(1)}`);
      await Promise.resolve();
    }
    expect(settled).toBe(true);
    expect(off).toEqual([]);
  });

  it("never lets a neighbour walk through a building or the fountain", async () => {
    const { city: c } = city();
    let worst = Infinity;
    for (let i = 0; i < 3600; i++) {
      c.update(1 / 60, i / 60);
      if (i % 6) continue;
      for (const o of c.others().filter((o) => o.radius < 0.5)) {
        worst = Math.min(worst, Math.hypot(o.x, o.z) - 1.85 * 1.6);
        for (const p of CITY_PLACES) {
          if (p.style === "park" || p.style === "forest") continue;
          // Stepping through its doorway is allowed: the door is the way in.
          const door = doorFront(p, 0);
          if (Math.hypot(o.x - door.x, o.z - door.z) < 1.2) continue;
          // Deeper than half the building's narrow side = inside its walls.
          worst = Math.min(worst, Math.hypot(o.x - p.at.x, o.z - p.at.z) - Math.min(p.size.w, p.size.d) / 2);
        }
      }
      if (i % 30 === 0) await Promise.resolve();
    }
    expect(worst).toBeGreaterThan(0);
  });

  it("never walks Koda through another Koda or a car", async () => {
    const { city: c, avatar } = city();
    let closest = Infinity;
    for (const place of ["cityhall", "library"] as const) {
      let settled = false;
      void c.walkTo(place).then(() => (settled = true));
      for (let i = 0; i < 4000 && !settled; i++) {
        c.update(1 / 60, i / 60);
        const { x, z } = avatar.root.position;
        if (avatar.root.visible) for (const o of c.others()) closest = Math.min(closest, Math.hypot(o.x - x, o.z - z) - o.radius - 0.4);
        await Promise.resolve();
      }
      avatar.root.visible = true;
    }
    // Bodies are 0.3 across each way: touching is a gap of -0.15 here (fine); any deeper is walking into someone.
    expect(closest).toBeGreaterThan(-0.16);
  });

  it("changes course when the child taps somewhere else on the way", async () => {
    const { city: c, avatar } = city();
    let first = "";
    void c.walkTo("shop").then((r) => (first = r));
    for (let i = 0; i < 90; i++) {
      c.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(c.tapGround({ x: 10, y: 0, z: 20 })).toBe(true);
    for (let i = 0; i < 2400; i++) {
      c.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(first).toBe("changed");
    expect(avatar.root.visible).toBe(true);
    expect(Math.hypot(avatar.root.position.x - 10, avatar.root.position.z - 20)).toBeLessThan(0.3);
  });

  it("says when Koda is standing by a door, and when Koda walks away", async () => {
    const seen: (string | null)[] = [];
    const { city: c } = city(true, { onNear: (id) => seen.push(id) });
    expect(await play(c, c.walkTo("library"))).toBe(true);
    for (let i = 0; i < 30; i++) c.update(1 / 60, i / 60);
    expect(seen.at(-1)).toBe("library");
    c.tapGround({ x: 0, y: 0, z: 20 });
    for (let i = 0; i < 2400; i++) {
      c.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(seen.at(-1)).toBeNull();
  });

  it("frees everything on dispose", () => {
    const { city: c, avatar, ctx } = city();
    c.dispose();
    expect(avatar.root.parent).toBeNull();
    expect(ctx.scene.children).toHaveLength(0);
  });
});

/** The middle of the river: the bank tests are measured from it. */
const R = classic.terrain.river.x;

describe("Classic waterfront", () => {
  it("runs across the bridge, reverses midway, and returns from the far bank", async () => {
    const { city: c, avatar } = city(true, { visitors: [] });
    c.setRunning(true);
    const position = avatar.root.position;
    const travel = async (x: number, z: number, until: () => boolean) => {
      c.tapGround({ x, y: 0, z });
      for (let frame = 0; frame < 1800; frame++) {
        await Promise.resolve();
        c.update(1 / 30, frame / 30);
        if (position.x > R - 4 && position.x < R + 4) expect(Math.min(...classic.terrain.bridges.map((b) => Math.abs(position.z - b.z)))).toBeLessThan(0.7);
        if (until()) return;
      }
      throw new Error(`Stopped at ${position.x}, ${position.z} en route to ${x}, ${z}`);
    };
    await travel(R + 8, 15, () => position.x >= R);
    await travel(R - 8, 6, () => position.x <= R - 7.9);
    await travel(R + 8, 15, () => Math.hypot(position.x - R - 8, position.z - 15) < 0.1);
    await travel(R - 1, 15, () => Math.abs(position.x - R - 6.1) < 0.1);
    const home = c.walkTo("home");
    expect(await play(c, home)).toBe(true);
    expect(await home).toBe("there");
    c.dispose();
  });

  it("cancels a disconnected trip without an entry prompt or reduced-motion teleport", async () => {
    const onNear = vi.fn();
    const { city: c, avatar } = city(false, { visitors: [], onNear });
    c.tapGround({ x: R + 8, y: 0, z: 15 });
    await Promise.resolve();
    c.update(1 / 60, 0);
    c.roads.links = c.roads.links.filter(([i, j]) =>
      (c.roads.points[i].x < R) === (c.roads.points[j].x < R));
    expect(await c.walkTo("shop")).toBe("changed");
    expect(await c.goIn("shop")).toBe("changed");
    c.update(1 / 60, 1);
    expect(avatar.root.position.x).toBeCloseTo(R + 8);
    expect(onNear).not.toHaveBeenCalled();
    c.dispose();
  });

  it("projects water taps to the current bank in reduced motion", async () => {
    const { city: c, avatar } = city(false, { visitors: [] });
    for (const [x, expected] of [[R, R - 6.1], [R + 8, R + 8], [R, R + 6.1]]) {
      c.tapGround({ x, y: 0, z: 15 });
      await Promise.resolve();
      c.update(1 / 60, 0);
      expect(avatar.root.position.x).toBeCloseTo(expected);
    }
    c.dispose();
  });
});

describe("shared city kit", () => {
  it("walks to the Shop and in at its door", async () => {
    const layout = classic;
    const { city: c, ctx } = city(true, { layout, from: "home", visitors: [] });
    const trip = c.walkTo("shop");
    expect(await play(c, trip)).toBe(true);
    expect(await trip).toBe("there");
    expect(ctx.host!.querySelectorAll('[data-place="shop"]')).toHaveLength(1);
    expect(ctx.view.flyTo).toHaveBeenCalled();
    const enter = c.goIn("shop");
    expect(await play(c, enter)).toBe(true);
    expect(await enter).toBe("in");
    c.dispose();
    expect(ctx.scene.children).toHaveLength(0);
  });
});

it("crosses to Riverside and comes all the way back", async () => {
  const { city: c, avatar } = city(true, { from: "home", visitors: [] });
  for (const place of ["sports", "cityhall", "cafe", "home"] as const) {
    const trip = c.walkTo(place);
    expect(await play(c, trip), `${place}: at ${avatar.root.position.x.toFixed(1)}, ${avatar.root.position.z.toFixed(1)}`).toBe(true);
    expect(await trip, `${place}: at ${avatar.root.position.x.toFixed(1)}, ${avatar.root.position.z.toFixed(1)}`).toBe("there");
  }
  c.dispose();
});

it("walks to the waiting scooter before riding, and leaves it standing when getting off", async () => {
  const { city: c, avatar, ctx } = city(true, { from: "home", visitors: [] });
  const run = async (frames: number, until: () => boolean = () => false) => {
    for (let i = 0; i < frames && !until(); i++) {
      c.update(1 / 60, i / 60);
      await Promise.resolve();
    }
  };
  let out = false;
  void c.arrived.then(() => (out = true));
  await run(3000, () => out);
  avatar.setPose.mockClear();
  c.setRiding("#0284c7");
  await run(30);
  const scooter = ctx.scene.getObjectByName("scooter")!;
  const gap = () => Math.hypot(scooter.position.x - avatar.root.position.x, scooter.position.z - avatar.root.position.z);
  expect(scooter.visible).toBe(true);
  expect(gap()).toBeGreaterThan(0.4);
  expect(avatar.setPose.mock.calls.at(-1)![0].kick).toBeUndefined();
  const waits = scooter.position.clone();
  /* Up beside it, one paw on the bar, before it moves at all. */
  await run(1500, () => (avatar.setPose.mock.calls.at(-1)![0].armsBy ?? 0) > 0.9);
  expect(scooter.position.distanceTo(waits)).toBeLessThan(0.3);
  await run(900, () => (avatar.setPose.mock.calls.at(-1)![0].jump ?? 0) > 0.16);
  await run(40);
  expect(gap()).toBeLessThan(0.2);
  /* Backed out of the stand, not carried off. */
  expect(scooter.position.distanceTo(waits)).toBeLessThan(2.5);
  /* Off again: it stays beside Koda. */
  c.setRiding(null);
  await run(240);
  expect(scooter.visible).toBe(true);
  expect(gap()).toBeGreaterThan(0.4);
  c.dispose();
});

it.each([true, false])("keeps the child's one scooter in the stand at home until it is ridden (motion %s)", (motion) => {
  const { city: c, ctx } = city(motion, { from: "shop", visitors: [] });
  const scooters = () => {
    const found: three.Object3D[] = [];
    ctx.scene.traverse((o) => { if (o.name === "scooter") found.push(o); });
    return found;
  };
  const run = () => { for (let i = 0; i < 60; i++) c.update(1 / 60, i / 60); };
  run();
  expect(scooters()).toHaveLength(0);
  const home = doorFront(CITY_PLACES.find((p) => p.id === "home")!, 0);
  for (const tone of ["#0284c7", "#e11d48"]) {
    c.setScooter(tone);
    run();
    expect(scooters()).toHaveLength(1);
    const [own] = scooters();
    expect(own.visible).toBe(true);
    expect(Math.hypot(own.position.x - home.x, own.position.z - home.z)).toBeLessThan(9);
  }
  c.setScooter(null);
  expect(scooters()).toHaveLength(0);
  c.dispose();
});

it.each(["a place", "a sign"])("walks back to the scooter when the child asks for it on the way to %s, then rides on to where Koda was going", async (goal) => {
  const { city: c, avatar, ctx } = city(true, { from: "home", visitors: [] });
  const run = async (frames: number, until: () => boolean = () => false) => {
    for (let i = 0; i < frames && !until(); i++) {
      c.update(1 / 60, i / 60);
      await Promise.resolve();
    }
  };
  c.setScooter("#0284c7");
  await play(c, c.arrived);
  const own = ctx.scene.getObjectByName("scooter")!, home = own.position.clone();
  const away = () => avatar.root.position.distanceTo(home);
  let there: unknown;
  const signs = c.objects!.filter((o) => o.stand && Math.hypot(o.at.x - home.x, o.at.z - home.z) > 25);
  if (goal === "a sign") void c.lookAt!(objectPickId(signs[0])).then((ok) => (there = ok && "there"));
  else void c.walkTo("shop").then((status) => (there = status));
  await run(3000, () => away() > 14);
  expect(there).toBeUndefined();
  c.setRiding("#0284c7", true);
  /* It waits where it is; Koda comes to it. */
  await run(3000, () => away() < 1.5);
  expect(own.position.distanceTo(home)).toBeLessThan(0.3);
  await run(9000, () => there !== undefined);
  expect(there).toBe("there");
  expect(own.position.distanceTo(avatar.root.position)).toBeLessThan(9);
  expect(own.position.distanceTo(home)).toBeGreaterThan(9);
  c.dispose();
});

it("remembers where the scooter was left when the City is drawn again", async () => {
  const left = vi.fn();
  const { city: c, ctx, avatar } = city(true, { from: "library", visitors: [], scooterAt: "library", onScooterAt: left });
  const run = async (frames: number, until: () => boolean) => {
    for (let i = 0; i < frames && !until(); i++) {
      c.update(1 / 60, i / 60);
      await Promise.resolve();
    }
  };
  c.setScooter("#0284c7");
  for (let i = 0; i < 60; i++) c.update(1 / 60, i / 60);
  const own = ctx.scene.getObjectByName("scooter")!, door = doorFront(CITY_PLACES.find((p) => p.id === "library")!, 0);
  expect(own.visible).toBe(true);
  expect(Math.hypot(own.position.x - door.x, own.position.z - door.z)).toBeLessThan(9);
  expect(left).not.toHaveBeenCalled();
  /* Koda comes out, stays there, and gets on the one that waits. */
  const waits = own.position.clone();
  c.setRiding("#0284c7");
  expect(await play(c, c.arrived)).toBe(true);
  expect(Math.hypot(avatar.root.position.x - door.x, avatar.root.position.z - door.z)).toBeLessThan(6);
  expect(own.position.distanceTo(waits)).toBeLessThan(0.3);
  await run(1200, () => (avatar.setPose.mock.calls.at(-1)![0].jump ?? 0) > 0.16);
  expect(own.position.distanceTo(waits)).toBeLessThan(3);
  c.dispose();
});

it("rides a scooter: quicker, standing still on the deck, and parked by the door before going in", async () => {
  const time = async (ride: boolean) => {
    const { city: c, avatar, ctx } = city(true, { from: "home", visitors: [] });
    c.setRiding(ride ? "#0284c7" : null);
    let settled = false, frames = 0, on = 0, off = 0, gap = Infinity;
    void c.walkTo("shop").then(() => (settled = true));
    for (; frames < 6000 && !settled; frames++) {
      c.update(1 / 60, frames / 60);
      if ((avatar.setPose.mock.calls.at(-1)![0].jump ?? 0) > 0.16) {
        on ||= frames;
        off = frames;
        gap = Math.min(gap, ctx.scene.getObjectByName("scooter")!.position.distanceTo(avatar.root.position));
      }
      await Promise.resolve();
    }
    const scooter = ctx.scene.getObjectByName("scooter");
    const poses = avatar.setPose.mock.calls.map(([pose]) => pose);
    return { c, avatar, frames, on, off, gap, scooter, poses };
  };
  const feet = await time(false);
  expect(feet.scooter).toBeUndefined();
  feet.c.dispose();
  const wheels = await time(true);
  /* Getting on takes a moment; from there it is much quicker. */
  expect(wheels.on).toBeGreaterThan(60);
  expect(wheels.off - wheels.on).toBeLessThan(feet.frames * 0.7);
  expect(wheels.gap).toBeLessThan(0.2);
  /* At the door Koda is on foot, and the scooter already stands in its place. */
  expect(wheels.poses.at(-1)!.jump ?? 0).toBeLessThan(0.05);
  const parked = wheels.scooter!.position.clone();
  /* Both paws on the bar on the way (one lets go to wave at the door). */
  expect(Math.max(...wheels.poses.map((pose) => pose.armsBy ?? 0))).toBeGreaterThan(0.95);
  const entering = wheels.c.goIn("shop");
  expect(await play(wheels.c, entering)).toBe(true);
  expect(await entering).toBe("in");
  expect(wheels.avatar.root.visible).toBe(false);
  expect(wheels.scooter!.visible).toBe(true);
  const door = doorFront(CITY_PLACES.find((p) => p.id === "shop")!, 0);
  for (let i = 0; i < 90; i++) wheels.c.update(1 / 60, i / 60);
  expect(wheels.scooter!.position.distanceTo(parked)).toBeLessThan(0.2);
  /* In the stand beside the door, never in the way in. */
  expect(Math.abs(wheels.scooter!.position.x - door.x)).toBeGreaterThan(1.5);
  expect(Math.hypot(wheels.scooter!.position.x - door.x, wheels.scooter!.position.z - door.z)).toBeLessThan(9);
  wheels.c.setRiding(null);
  for (let i = 0; i < 60; i++) wheels.c.update(1 / 60, i / 60);
  /* On foot again: it stays where Koda left it. */
  expect(wheels.scooter!.visible).toBe(true);
  expect(wheels.scooter!.position.distanceTo(parked)).toBeLessThan(0.2);
  wheels.c.dispose();
}, 60_000);

it("links Home and Shop to the fountain promenade and the far garden", async () => {
  const { city: c, avatar } = city(true, { from: "home", visitors: [] });
  c.setRunning(true);
  const shop = c.walkTo("shop");
  expect(await play(c, shop)).toBe(true);
  expect(await shop).toBe("there");
  const position = avatar.root.position;
  for (const [x, z] of [[0, 6], [R - 7.1, 6], [classic.scenery.town!.lookout.x, 6]]) {
    c.tapGround({ x, y: 0, z });
    for (let frame = 0; frame < 1500; frame++) {
      await Promise.resolve();
      c.update(1 / 30, frame / 30);
      if (Math.hypot(position.x - x, position.z - z) < 0.15) break;
    }
    expect(Math.hypot(position.x - x, position.z - z), `Stopped at ${position.x}, ${position.z}`).toBeLessThan(0.15);
  }
  const home = c.walkTo("home");
  expect(await play(c, home)).toBe(true);
  expect(await home).toBe("there");
  c.dispose();
});

describe("learning trips in the City scene", () => {
  it.each(["school", "library"] as const)("rides from City Hall to %s with residents present", async destination => {
    const sounds = citySounds();
    const { city: c, avatar, ctx } = city(true, { to: "cityhall", residentSeed: 42, sounds });
    try {
      await play(c, c.arrived);
      const hall = c.walkTo("cityhall");
      expect(await play(c, hall)).toBe(true);
      expect(await hall).toBe("there");
      const request = { tripId: 1, destination };
      const phases: string[] = [];
      const report = vi.fn();
      expect(sounds.play.mock.calls.some(([id]) => id === "ride")).toBe(false);
      c.travel!.ride!(request, report, new AbortController().signal, phase => phases.push(phase));
      for (let i = 0; i < 14000 && !report.mock.calls.length; i++) {
        c.update(1 / 60, i / 60);
        await Promise.resolve();
      }
      expect(phases).toEqual(["toStop", "waitingBus", "riding", "toDoor"]);
      expect(report).toHaveBeenCalledExactlyOnceWith({ ...request, status: "arrived" });
      expect(sounds.play).toHaveBeenCalledWith("bell", expect.objectContaining({ x: expect.any(Number), z: expect.any(Number) }));
      expect(sounds.play).toHaveBeenCalledWith("ride", expect.objectContaining({ x: expect.any(Number), z: expect.any(Number) }));
      expect(sounds.stop).toHaveBeenCalledWith("ride");
      expect(avatar.root.visible).toBe(true);
      expect(ctx.scene.getObjectByName("city-bus-target")!.visible).toBe(false);
    } finally {
      c.dispose();
    }
  });

  it("omits bus rides when vehicles are parked", () => {
    const { city: c, ctx } = city(false);
    expect(ctx.scene.getObjectByName("city-bus-stops")).toBeUndefined();
    expect(c.travel!.ride).toBeUndefined();
    c.dispose();
  });

  it("restores Koda when cancelling aboard and suppresses late arrival", async () => {
    const { city: c, avatar, ctx } = city(true, { visitors: [] });
    const controller = new AbortController();
    const report = vi.fn();
    const phases: string[] = [];
    try {
      await play(c, c.arrived);
      const halo = ctx.scene.getObjectByName("city-bus-target")!;
      expect(halo.visible).toBe(false);
      const board = new three.Vector3();
      c.travel!.ride!({ destination: "school", tripId: 1 }, report, controller.signal, phase => {
        phases.push(phase);
        if (phase === "waitingBus") board.copy(halo.position);
      });
      for (let i = 0; i < 6000 && avatar.root.visible; i++) {
        c.update(1 / 60, i / 60);
        await Promise.resolve();
      }
      expect(phases).toEqual(["toStop", "waitingBus", "riding"]);
      expect(halo.visible).toBe(true);
      expect(halo.position.equals(board)).toBe(false);
      for (const point of [board, halo.position]) {
        expect(c.traffic.bus!.stops.some(s => s.wait.x === point.x && s.wait.z === point.z)).toBe(true);
      }
      expect(avatar.root.visible).toBe(false);
      expect(c.follow?.()).not.toBeNull();
      controller.abort();
      expect(halo.visible).toBe(false);
      expect(avatar.root.visible).toBe(true);
      for (let i = 0; i < 1800; i++) {
        c.update(1 / 30, i / 30);
        await Promise.resolve();
      }
      expect(report).not.toHaveBeenCalled();
      expect(phases).not.toContain("toDoor");
    } finally {
      c.dispose();
    }
  });

  it.each([true, false])("walks to School without entering, motion=%s", async motion => {
    const { city: c, avatar } = city(motion, { visitors: [] });
    await play(c, c.arrived);
    const seconds = c.travel!.seconds("school");
    if (motion) expect(seconds).toBeGreaterThan(0);
    else expect(seconds).toBe(0);
    const request = { tripId: 21, destination: "school" } as const;
    const result = new Promise(resolve => c.travel!.walk(request, resolve, new AbortController().signal));
    expect(await play(c, result)).toBe(true);
    expect(await result).toEqual({ ...request, status: "arrived" });
    const place = CITY_PLACES.find(p => p.id === "school")!;
    const front = doorFront(place, place.entrance.stop);
    expect(Math.hypot(avatar.root.position.x - front.x, avatar.root.position.z - front.z)).toBeLessThan(2.2);
    c.dispose();
  });

  it.each(["school", "library"] as const)("frames %s before a reduced-motion render tick", async id => {
    const { city: c, ctx } = city(false, { to: id, visitors: [] });
    await c.arrived;
    const done = c.walkTo(id);
    // No animation tick between placement and the distance check in a browser.
    await Promise.resolve();
    await Promise.resolve();
    expect(ctx.view.flyTo).toHaveBeenCalledOnce();
    await play(c, done);
    expect(await done).toBe("there");
    c.dispose();
  });

  it("stops the actor on cancel and ignores its late completion", async () => {
    const { city: c, avatar } = city(true, { visitors: [] });
    await play(c, c.arrived);
    const controller = new AbortController();
    const report = vi.fn();
    c.travel!.walk({ tripId: 1, destination: "school" }, report, controller.signal);
    for (let i = 0; i < 30; i++) c.update(1 / 60, i / 60);
    controller.abort();
    const stopped = avatar.root.position.clone();
    for (let i = 30; i < 180; i++) c.update(1 / 60, i / 60);
    await Promise.resolve();
    expect(avatar.root.position.x).toBeCloseTo(stopped.x);
    expect(avatar.root.position.z).toBeCloseTo(stopped.z);
    expect(report).not.toHaveBeenCalled();
    c.dispose();
  });

  it("distinguishes a redirect from an impassable route", async () => {
    const { city: c } = city(true, { visitors: [] });
    await play(c, c.arrived);
    const trip = { tripId: 4, destination: "school" } as const;
    const walk = () => new Promise(resolve => c.travel!.walk(trip, resolve, new AbortController().signal));
    const first = walk();
    const redirect = c.walkTo("library");
    expect(await play(c, redirect)).toBe(true);
    expect(await first).toEqual({ ...trip, status: "superseded" });
    c.roads.allows = () => false;
    expect(c.travel!.seconds("school")).toBeNull();
    const blocked = walk();
    expect(await play(c, blocked)).toBe(true);
    expect(await blocked).toEqual({ ...trip, status: "blocked" });
    c.dispose();
  });
});

it.each(["Walk", "Take the bus"])("%s from the controls through the real scene and wait for explicit study", async mode => {
  const { city: c } = city(true, { visitors: [] });
  const { learner, plan } = exampleSnapshot();
  const activity = selectActivity(learner, plan!, plan!.steps[0]);
  const onStart = vi.fn();
  const onArrival = vi.fn();
  await play(c, c.arrived);
  const view = render(createElement(CityTravelControls, {
    activity, title: "Count on", travel: c.travel, revision: 0, onStart, onArrival,
    destination: { status: "mapped", places: ["school"] },
  }));
  try {
    fireEvent.click(view.getByRole("button", { name: mode + " to Koda School" }));
    await act(async () => {
      for (let i = 0; i < 10000 && !onArrival.mock.calls.length; i++) {
        c.update(1 / 60, i / 60);
        await Promise.resolve();
      }
    });
    expect(onArrival).toHaveBeenCalledExactlyOnceWith(activity, "school");
    expect(onStart).not.toHaveBeenCalled();
    fireEvent.click(view.getByRole("button", { name: "Start here" }));
    expect(onStart).toHaveBeenCalledExactlyOnceWith(activity);
  } finally {
    view.unmount();
    c.dispose();
  }
});

describe("time of day in the City (SC10-01)", () => {
  it("lights the lamps and the stars at night, and says the phase", () => {
    const onPhase = vi.fn();
    const { city: c, ctx } = city(false, { phase: "night", onPhase, visitors: [] });
    c.update(0.1, 0);
    const bulbs = ctx.scene.getObjectByName("city-lamp-bulb") as three.Mesh;
    expect((bulbs.material as three.MeshStandardMaterial).emissiveIntensity).toBeGreaterThan(1.5);
    expect(ctx.scene.getObjectByName("sky-stars")!.visible).toBe(true);
    expect(onPhase).toHaveBeenCalledWith("night");
    c.dispose();
    expect(ctx.scene.getObjectByName("sky-stars")).toBeUndefined();
  });

  it("keeps the day sky by day, with lamps at rest", () => {
    const { city: c, ctx } = city(false, { phase: "day", visitors: [] });
    c.update(0.1, 0);
    expect(ctx.scene.getObjectByName("sky-stars")!.visible).toBe(false);
    expect(`#${(ctx.scene.background as three.Color).getHexString()}`).toBe(`#${new three.Color(OUTDOOR_SKY.day).getHexString()}`);
    c.dispose();
  });
});

describe("holidays in the City (SC10-03)", () => {
  it("hangs each event's look round the plaza once, and nothing on an ordinary day", async () => {
    const { CITY_EVENTS } = await import("../../skills/kit/world3d/time/events");
    const xmas = CITY_EVENTS.filter((e) => e.look === "tree");
    const { city: c, ctx } = city(false, { events: [...xmas, CITY_EVENTS.find((e) => e.id === "khmer-new-year")!], visitors: [] });
    expect(ctx.scene.getObjectsByProperty("name", "decor-tree")).toHaveLength(1);
    expect(ctx.scene.getObjectByName("decor-flags")).toBeTruthy();
    c.dispose();
    const plain = city(false, { visitors: [] });
    expect(plain.ctx.scene.getObjectByName("decor-flags")).toBeUndefined();
    plain.city.dispose();
  });
});

describe("residents and opening hours (SC10-08)", () => {
  it("asks whether each stop is open, so residents can skip closed places", () => {
    const asked: string[] = [];
    const { city: c, ctx } = city(true, { residentSeed: 7, isOpen: (place) => { asked.push(place); return true; } });
    /* Only neighbours near the camera move; how many there are depends on the computer. */
    overview(ctx.camera);
    for (let i = 0; i < 1800; i++) c.update(1 / 30, i / 30);
    expect(asked.length).toBeGreaterThan(0);
    c.dispose();
  });
});

it("updates all stage outlines and removes the visit without rebuilding or replacing the door", () => {
  const { city: c, ctx } = city(false, { visitors: [] });
  for (const id of ["library", "school", "science", "shop"] as const) {
    const door = ctx.scene.getObjectByName("place:" + id)!;
    const outlines = () => door.getObjectsByProperty("name", "next-stage").filter(o => o.visible);
    for (const stage of [0,1,2,3]) {
      c.showGrowth!(id,stage,false);
      expect(outlines()).toHaveLength(stage === 3 ? 0 : 1);
      expect(c.pickables().get("place:"+id)).toBe(door);
    }
  }
  c.showVisit!("shop", "event");
  expect(c.pickables().get("city-guest")?.visible).toBe(true);
  c.showVisit!();
  expect(c.pickables().has("city-guest")).toBe(false);
  c.dispose?.();
});
