import * as three from "three";
import { describe, expect, it, vi } from "vitest";
import { buildOpenBook } from "../../skills/kit/world3d/props/readingNook";
import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { buildReadingRoom } from "./readingRoom";

function room(motion = true) {
  const avatar = { root: new three.Group(), setPose: vi.fn(), dispose: vi.fn() };
  const scene = new three.Scene();
  const ctx = { three, scene, camera: new three.PerspectiveCamera(), motion, avatar, motions: createMotions(motion), view: { flyTo: vi.fn() } } as unknown as PlaceContext;
  const place = buildReadingRoom(ctx);
  let now = 0;
  const run = (seconds: number, each?: () => void) => {
    for (let i = 0; i < seconds * 30; i++) {
      place.update(1 / 30, (now += 1 / 30));
      each?.();
    }
  };
  const pose = () => avatar.setPose.mock.lastCall![0];
  return { place, avatar, scene, run, pose };
}

describe("the Reading Room", () => {
  it("sits Koda in the chair with the book up", () => {
    const { run, pose, avatar } = room();
    run(3);
    expect(pose().sit).toBeCloseTo(1);
    expect(pose().hold).toBeCloseTo(1);
    expect(pose().landing).toBeGreaterThan(2); // chin down, to the page
    expect(Math.abs(avatar.root.position.z)).toBeLessThan(0.3);
  });

  it("turns pages now and then, a paw reaching for each one", () => {
    const { run, pose } = room();
    let turns = 0, was = 0;
    run(40, () => {
      const reach = pose().point > 0.1 ? 1 : 0;
      if (reach > was) turns++;
      was = reach;
    });
    expect(turns).toBeGreaterThanOrEqual(3);
    expect(turns).toBeLessThanOrEqual(5);
  });

  it("looks up and smiles when tapped, then goes back to reading by itself", () => {
    const { place, run, pose } = room();
    run(3);
    place.tapKoda!();
    run(1);
    expect(pose().delight).toBeGreaterThan(0.2);
    run(3);
    expect(pose().landing).toBeGreaterThan(2);
  });

  it("puts the book in the lap and stops turning pages when not reading", () => {
    const { place, run, pose } = room();
    run(2);
    place.setReading(false);
    run(2);
    expect(pose().landing).toBeLessThan(0.5);
    let reached = false;
    run(20, () => (reached ||= pose().point > 0.1));
    expect(reached).toBe(false);
  });

  it("rests with eyes shut, breathing with the breath it is given, then reads again", () => {
    const { place, run, pose } = room();
    run(3);
    let full = 0;
    place.setRest(() => full);
    run(2);
    const empty = pose().stretch;
    expect(pose().blink).toBeGreaterThan(0.9);
    expect(pose().landing).toBeLessThan(0.5);
    full = 1;
    run(0.1);
    expect(pose().stretch).toBeGreaterThan(empty + 0.04);
    place.tapKoda!();
    run(0.5);
    expect(pose().delight).toBeGreaterThan(0.1);
    place.setRest(null);
    run(3);
    expect(pose().landing).toBeGreaterThan(2);
  });

  it("with less motion asked for: already sitting and reading, and quite still", () => {
    const { run, pose, scene } = room(false);
    run(1);
    expect(pose()).toMatchObject({ sit: 1, hold: 1 });
    const still = () => JSON.stringify([pose().headTurn, pose().landing, pose().point]);
    const before = still();
    run(20);
    expect(still()).toBe(before);
    expect(scene.children.length).toBeGreaterThan(0);
  });

  it.each([true, false])("the window rains only with the rain sound, motion=%s", (motion) => {
    const { place, run, scene } = room(motion);
    const rain = scene.getObjectByName("window-rain");
    run(1);
    expect(rain!.visible).toBe(true);
    place.setRaining(false);
    run(2);
    expect(rain!.visible).toBe(false);
    place.setRaining(true);
    run(2);
    expect(rain!.visible).toBe(true);
  });

  it("dims at night with the lamp lit, and leaves nothing behind", () => {
    const { place, run, scene, avatar } = room();
    const lights = () => {
      let hemi = 0, lamp = 0;
      scene.traverse((o) => {
        if (o instanceof three.HemisphereLight) hemi = o.intensity;
        if (o instanceof three.PointLight) lamp = o.intensity;
      });
      return { hemi, lamp };
    };
    place.holdPhase("day");
    run(4);
    const day = lights();
    place.holdPhase("night");
    run(4);
    expect(lights().hemi).toBeLessThan(day.hemi);
    expect(lights().lamp).toBeGreaterThan(day.lamp + 1);
    place.dispose();
    expect(scene.children).toHaveLength(0);
    expect(avatar.root.parent).toBeNull(); // Koda is lent, not thrown away
  });

  it("stays light on a phone", () => {
    const { scene } = room();
    let meshes = 0;
    scene.traverse((o) => void (o instanceof three.Mesh && meshes++));
    expect(meshes).toBeLessThan(140);
  });
});

describe("an open book", () => {
  it("turns one page at a time, from the reader's right to their left", () => {
    const book = buildOpenBook(createRoomKit(three, new three.Group(), true, createMotions(true)));
    expect(book.turn()).toBe(true);
    expect(book.turn()).toBe(false);
    book.update(0.5);
    expect(book.turning()).toBeGreaterThan(0);
    book.update(0.6);
    expect(book.turning()).toBeNull();
  });
});
