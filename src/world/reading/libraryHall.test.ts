import * as three from "three";
import { describe, expect, it, vi } from "vitest";

const { readers, hellos } = vi.hoisted(() => ({ readers: [] as { avatar: string; standing?: boolean }[], hellos: [] as number[] }));
vi.mock("../../skills/kit/world3d/avatar/reader", async () => {
  const { Group } = await import("three");
  return { createReader: async (_: unknown, look: { avatar: string }) => (readers.push(look), { root: new Group(), lookUp() {}, hello(toward: number) { hellos.push(toward); }, update() {}, dispose() {} }) };
});
vi.mock("./covers", () => ({ coverImage: async () => null }));

import { LIBRARY_DEFAULTS, READING_PLACES, SHELF_SPOTS, sanitiseLibrary, shelvesFor, standShelves, type LibraryFloor } from "../../lib/libraryDesign";
import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import { buildOpenBook } from "../../skills/kit/world3d/props/readingNook";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { PER_CASE, buildLibraryHall, type HallShelf } from "./libraryHall";
import { LEVEL, cornersOf, kodaSeat, readerSeats } from "./libraryPlan";

const corners = cornersOf(LIBRARY_DEFAULTS);
const seatOf = (id: string) => kodaSeat(corners.find((c) => c.id === id)!);

const shelf = (id: string, count = 3, spot = 0, floor: LibraryFloor = 0): HallShelf => ({ id, name: id, colour: "#2563eb", floor, spot, books: Array.from({ length: count }, (_, i) => ({ id: `${id}-${i}`, title: `Book ${i}`, picture: "book" })) });

function hall({ motion = true, ...design }: Partial<typeof LIBRARY_DEFAULTS> & { motion?: boolean } = {}) {
  readers.length = 0;
  const avatar = { root: new three.Group(), setPose: vi.fn(), dispose: vi.fn() };
  const scene = new three.Scene();
  const flyTo = vi.fn();
  const ctx = { three, scene, camera: new three.PerspectiveCamera(), motion, avatar, motions: createMotions(motion), view: { flyTo } } as unknown as PlaceContext;
  const place = buildLibraryHall({ ...LIBRARY_DEFAULTS, readers: 0, ...design })(ctx);
  let now = 0;
  /** Frames and promises together, as in the app. */
  const run = async (seconds: number) => {
    for (let i = 0; i < seconds * 30; i++) {
      place.update(1 / 30, (now += 1 / 30));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  const pose = () => avatar.setPose.mock.lastCall![0];
  return { place, avatar, scene, run, pose, flyTo, at: () => avatar.root.getWorldPosition(new three.Vector3()) };
}

describe("the library hall", () => {
  it.each(READING_PLACES)("Koda goes to the %s, whatever floor it is on, sits there and reads", async (where) => {
    const { place, run, pose, at } = hall();
    await run(1);
    const sat = vi.fn();
    void place.sitAt(where).then(sat);
    await run(24);
    expect(sat).toHaveBeenCalled();
    expect(pose().sit).toBeCloseTo(1);
    expect(pose().landing).toBeGreaterThan(2); // chin down, to the page
    const seat = seatOf(where);
    expect(Math.hypot(at().x - seat.x, at().z - seat.z)).toBeLessThan(0.15);
    expect(at().y).toBeGreaterThan(LEVEL[seat.floor] - 0.1);
    expect(at().y).toBeLessThan(LEVEL[seat.floor] + 0.9);
  });

  it("takes the stairs to the next floor, step by step, and the lift past it or when asked", async () => {
    const { place, run, at } = hall();
    await run(3);
    const trip = async (to: Parameters<typeof place.goFloor>[0]) => {
      const floor = place.goFloor(to);
      let left = 0;
      let most = 0;
      let y = at().y;
      for (let i = 0; i < 120; i++) {
        await run(0.1);
        left = Math.min(left, at().x);
        most = Math.max(most, Math.abs(at().y - y));
        y = at().y;
      }
      expect(at().y).toBeCloseTo(LEVEL[floor], 1);
      expect(most).toBeLessThan(0.5); // never a jump
      return [floor, left < -4.5 ? "stairs" : "lift"];
    };
    expect(await trip(1)).toEqual([1, "stairs"]);
    expect(await trip("lift")).toEqual([2, "lift"]);
    expect(await trip("stairs")).toEqual([1, "stairs"]);
    expect(await trip(0)).toEqual([0, "stairs"]);
    expect(await trip(2)).toEqual([2, "lift"]);
  });

  it("puts covers out only on Koda's floor", async () => {
    const { place, run } = hall({ motion: false });
    place.setShelves([shelf("Down"), shelf("Up", 3, 6, 2)]);
    const books = () => [...place.pickables().keys()].filter((id) => id.startsWith("book:"));
    await run(1);
    expect(books()).toEqual(["book:Down-0", "book:Down-1", "book:Down-2"]);
    place.visit("Up");
    await run(1);
    expect(books()).toEqual(["book:Up-0", "book:Up-1", "book:Up-2"]);
  });

  it("gets up again and walks to a shelf, and the view goes there", async () => {
    const { place, run, pose, flyTo } = hall();
    place.setShelves([shelf("Animals"), shelf("Science", 3, 1)]);
    void place.sitAt("table");
    await run(12);
    place.visit("Science");
    expect(flyTo.mock.lastCall![1]).toBeGreaterThan(1.5);
    await run(10);
    expect(pose().sit).toBeLessThan(0.05);
  });

  it("stands each category's books on its own bookcase; tapped, a book or a shelf says which", async () => {
    const { place, run } = hall();
    place.setShelves([shelf("Animals", 12), shelf("Science", 2, 1)]);
    await run(1);
    const ids = [...place.pickables().keys()];
    expect(ids).toEqual(expect.arrayContaining(["shelf:Animals", "shelf:Science", "book:Science-1", "place:tree"]));
    expect(ids.filter((id) => id.startsWith("book:Animals"))).toHaveLength(PER_CASE);
    place.setShelves([shelf("Math", 1)]);
    await run(1);
    expect([...place.pickables().keys()].filter((id) => /^(shelf|book):/.test(id))).toEqual(["shelf:Math", "book:Math-0"]);
  });

  it("takes the chosen book off the shelf, and puts it back for another", async () => {
    const { place, run } = hall({ motion: false });
    place.setShelves([shelf("Animals")]);
    await run(1);
    const book = (id: string) => place.pickables().get(`book:${id}`)!;
    await place.take("Animals-1");
    expect(book("Animals-1").visible).toBe(false);
    await place.take("Animals-2");
    expect([book("Animals-1").visible, book("Animals-2").visible]).toEqual([true, false]);
  });

  it("carries the book back from another floor and stands it on its shelf again", async () => {
    const { place, run, at } = hall();
    place.setShelves([shelf("Animals")]);
    await run(2);
    const book = () => place.pickables().get("book:Animals-1");
    void place.take("Animals-1").then(() => place.sitAt("pod"));
    await run(24);
    expect(at().y).toBeGreaterThan(5);
    const back = vi.fn();
    void place.returnBook().then(back);
    await run(20);
    expect(back).toHaveBeenCalled();
    expect(at().y).toBeCloseTo(0, 1);
    expect(book()!.visible).toBe(true);
  });

  it("a real buddy takes a seat from the company beside mine, stands while looking around, and gives it back", async () => {
    const { place, run } = hall({ readers: 9 });
    await run(1);
    const company = () => [...place.pickables().keys()].filter((id) => id.startsWith("reader:")).length;
    const all = company();
    const dara = { id: "dara", name: "Dara", avatar: "fox" as const, items: [], place: "tree" as const };
    place.setFriends([dara]);
    await run(1);
    const at = () => place.pickables().get("friend:dara")!.getWorldPosition(new three.Vector3());
    const tree = corners.find((c) => c.id === "tree")!;
    expect(Math.hypot(at().x - tree.x, at().z - tree.z)).toBeLessThan(1);
    expect(company()).toBe(all - 1);
    expect(readers.at(-1)).toMatchObject({ avatar: "fox", standing: false });
    place.setFriends([{ ...dara, place: null as never }]);
    await run(1);
    expect(company()).toBe(all);
    expect(readers.at(-1)).toMatchObject({ standing: true });
    place.setFriends([]);
    await run(0.2);
    expect(place.pickables().has("friend:dara")).toBe(false);
  });

  it("Koda and a buddy greet each other on meeting, and again beside them, but never while reading", async () => {
    const { place, run } = hall();
    hellos.length = 0;
    const greeting = { one: (name: string) => `Hello, ${name}!`, all: "all", back: "Hello!", onMeet: vi.fn() };
    place.setFriends([{ id: "dara", name: "Dara", avatar: "fox", items: [], place: "tree" }], greeting);
    await run(9);
    expect(greeting.onMeet).toHaveBeenCalledTimes(1);
    expect(hellos).toHaveLength(1);
    await place.take("nothing");
    void place.sitAt("tree");
    await run(14);
    const met = greeting.onMeet.mock.calls.length;
    expect(met).toBe(2);
    await run(70);
    expect(greeting.onMeet).toHaveBeenCalledTimes(met);
  });

  it("steps back to the whole library, stays there while Koda changes floor, and says so to the page", async () => {
    const { place, run, flyTo } = hall();
    await run(2);
    place.onWhole = vi.fn();
    place.seeAll(true);
    const out = flyTo.mock.lastCall![1];
    expect(out).toBeLessThan(0.5);
    place.onView!({ zoom: out, target: { x: 0, y: 0, z: 0 } });
    expect(place.onWhole).toHaveBeenLastCalledWith(true);
    const looks = flyTo.mock.calls.length;
    place.goFloor(1);
    expect(flyTo.mock.calls.length).toBe(looks);
    place.seeAll(false);
    expect(flyTo.mock.lastCall![1]).toBe(1);
    place.onView!({ zoom: 1, target: { x: 0, y: 0, z: 0 } });
    expect(place.onWhole).toHaveBeenLastCalledWith(false);
  });

  it("turns Koda's page only with the child's while they read together", async () => {
    const { place, run, pose } = hall();
    place.readAlong(true);
    void place.sitAt("table");
    await run(14);
    const steady = pose().arms[0].z;
    await run(12);
    expect(pose().arms[0].z).toBeCloseTo(steady);
    place.turnPage();
    await run(0.4);
    expect(pose().arms[0].z).toBeGreaterThan(steady + 0.15);
  });

  it("rests in a seat with eyes shut, then wakes", async () => {
    const { place, run, pose } = hall();
    place.setRest(() => 1);
    await run(14);
    expect(pose().sit).toBeCloseTo(1);
    expect(pose().blink).toBeGreaterThan(0.9);
    place.setRest(null);
    await run(3);
    expect(pose().blink).toBeLessThan(0.95 * 0.9);
  });

  it("with less motion asked for: there at once, and still", async () => {
    const { place, run, pose } = hall({ motion: false });
    await place.sitAt("window");
    await run(1);
    expect(pose()).toMatchObject({ sit: 1, armsBy: 1 });
    const still = () => JSON.stringify([pose().headTurn, pose().landing, pose().point]);
    const before = still();
    await run(10);
    expect(still()).toBe(before);
  });

  it("has the librarian and as many readers as the owner says, never in Koda's seats", async () => {
    const { run } = hall({ readers: 5 });
    await run(1);
    expect(readers.filter((r) => r.standing)).toHaveLength(1);
    expect(readers.filter((r) => !r.standing)).toHaveLength(5);
    const spot = (s: { x: number; z: number; floor: number }) => `${s.floor} ${s.x} ${s.z}`;
    const kodas = corners.map((c) => spot(kodaSeat(c)));
    expect(readerSeats(corners, 9)).toHaveLength(9);
    expect(readerSeats(corners, 9).some((s) => kodas.includes(spot(s)))).toBe(false);
  });

  it("a place the owner took away is not there; Koda sits where there is one", async () => {
    const { place, run, at } = hall({ places: LIBRARY_DEFAULTS.places.map((p) => ({ ...p, floor: 0, hidden: p.id !== "cushions" })) });
    expect([...place.pickables().keys()].filter((id) => id.startsWith("place:"))).toEqual(["place:cushions"]);
    void place.sitAt("window");
    await run(14);
    expect(at().x).toBeCloseTo(2.2, 1);
  });

  it("rains only with the rain sound, stays light on a phone, and leaves nothing behind", async () => {
    const { place, run, scene, avatar } = hall();
    place.setRaining(false);
    await run(3);
    expect(scene.getObjectByName("window-rain")!.visible).toBe(false);
    let meshes = 0;
    scene.traverse((o) => void (o instanceof three.Mesh && meshes++));
    expect(meshes).toBeLessThan(260);
    place.dispose();
    expect(scene.children).toHaveLength(0);
    expect(avatar.root.parent).toBeNull(); // Koda is lent, not thrown away
  });
});

describe("the owner's design", () => {
  it("is made whole from anything saved", () => {
    expect(sanitiseLibrary(null)).toEqual(LIBRARY_DEFAULTS);
    expect(sanitiseLibrary({ look: "gold", readers: 40, places: [{ id: "tree", floor: 2 }, { id: "roof" }, "window"], shelves: [{ category: "Math", colour: "red", floor: 7 }, { category: "Math" }, null] }))
      .toMatchObject({ look: "wood", readers: 9, places: [{ id: "tree", floor: 2 }, { id: "table", floor: 0 }, {}, {}, {}, {}], shelves: [{ category: "Math", colour: "#2563eb", floor: 0 }] });
    expect(sanitiseLibrary({ places: READING_PLACES.map((id) => ({ id, floor: 0, hidden: true })) }).places).toEqual(LIBRARY_DEFAULTS.places);
  });

  it("keeps the owner's order and floors, and gives a new category the emptiest floor", () => {
    const design = { ...LIBRARY_DEFAULTS, shelves: [{ category: "Science", colour: "#7c3aed", floor: 0 as const }, { category: "Gone", colour: "#7c3aed", floor: 1 as const }] };
    expect(shelvesFor(design, ["Animals", "Science", "Animals"]).map((s) => [s.category, s.floor])).toEqual([["Science", 0], ["Animals", 1]]);
  });

  it("has a bookcase for each category, over to the next floor when one is full; past the last, one holds the rest", () => {
    const all = Array.from({ length: SHELF_SPOTS + 3 }, (_, i) => ({ category: `C${i}`, colour: "#7c3aed", floor: 1 as const }));
    const stood = standShelves({ shelves: all }, all.map((s) => s.category));
    expect(new Set(stood.map((s) => `${s.floor} ${s.spot}`)).size).toBe(SHELF_SPOTS);
    expect(stood[7]).toMatchObject({ category: "C7", floor: 0, spot: 0 });
    expect(stood.at(-1)).toMatchObject({ category: null, holds: ["C20", "C21", "C22", "C23"] });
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

  it("turns back from the reader's left to their right, also in the middle of a page", () => {
    const book = buildOpenBook(createRoomKit(three, new three.Group(), true, createMotions(true)));
    const edge = () => {
      let page: three.Object3D | undefined;
      book.root.traverse((o) => { if ((o as three.Mesh).geometry?.type === "PlaneGeometry" && o.parent !== book.root && o.parent!.children.length === 1) page = o; });
      return page!.parent!.rotation.z;
    };
    const path = (back: boolean) => {
      expect(book.turn(back)).toBe(true);
      const seen = [0.2, 0.2, 0.2, 0.2].map((dt) => (book.update(dt), edge()));
      book.update(1);
      return seen;
    };
    const next = path(false), before = path(true);
    expect(next).toEqual([...next].sort((a, b) => b - a));
    expect(before).toEqual([...before].sort((a, b) => a - b));
    book.turn();
    book.update(0.3);
    const at = edge();
    expect(book.turn(true)).toBe(true);
    book.update(0.0001);
    expect(edge()).toBeCloseTo(at, 2);
    book.update(0.31);
    expect(book.turning()).toBeNull();
  });
});
