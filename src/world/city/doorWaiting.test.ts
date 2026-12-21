import { describe, expect, it } from "vitest";
import { doorWaiting } from "./doorWaiting";
import { doorFront, facingOf, placeById, type CityPlaceId } from "./places";

/* SC3-01: walkers wait beside a door and the entrance stays clear for whoever goes in or out. */

const frontOf = (id: CityPlaceId) => {
  const place = placeById(id);
  const f = doorFront(place, place.entrance.stop);
  return { x: f.x, y: 0, z: f.z };
};

/** Sideways distance from the line straight out of the door: 0 is right in the doorway. */
function offLane(id: CityPlaceId, at: { x: number; z: number }) {
  const place = placeById(id);
  const yaw = facingOf(place);
  const front = frontOf(id);
  const dx = at.x - front.x, dz = at.z - front.z;
  return Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
}

const LANE = 0.5;
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe("door waiting (SC3-01)", () => {
  it("gives two walkers at one door their own spots, both clear of the entrance", () => {
    const waiting = doorWaiting(frontOf);
    const koda = waiting.reserve("koda", "school", [])!;
    const friend = waiting.reserve("friend", "school", [])!;
    expect(apart(koda, friend)).toBeGreaterThan(1.1);
    expect(offLane("school", koda)).toBeGreaterThan(LANE);
    expect(offLane("school", friend)).toBeGreaterThan(LANE);
  });

  it("keeps a walker's spot while they stay, and frees it when they go elsewhere", () => {
    const waiting = doorWaiting(frontOf);
    const first = waiting.reserve("koda", "school", [])!;
    expect(waiting.reserve("koda", "school", [])).toEqual(first);
    // Redirected to the Library: the School spot is free for the next walker.
    waiting.reserve("koda", "library", []);
    expect(waiting.reserve("friend", "school", [])).toEqual(first);
  });

  it("frees a spot when the walker leaves or goes in", () => {
    const waiting = doorWaiting(frontOf);
    const first = waiting.reserve("koda", "school", [])!;
    waiting.release("koda");
    expect(waiting.reserve("friend", "school", [])).toEqual(first);
  });

  it("steps around people already standing there", () => {
    const waiting = doorWaiting(frontOf);
    const free = waiting.reserve("probe", "school", [])!;
    waiting.release("probe");
    const spot = waiting.reserve("koda", "school", [free])!;
    expect(apart(spot, free)).toBeGreaterThan(1.1);
    expect(offLane("school", spot)).toBeGreaterThan(LANE);
  });

  it("never sends a walker into the doorway when no safe spot is left", () => {
    const waiting = doorWaiting(frontOf, () => false);
    expect(waiting.reserve("koda", "school", [])).toBeNull();
  });

  it("keeps many walkers clear of the entrance and of each other", () => {
    const waiting = doorWaiting(frontOf);
    const spots = Array.from({ length: 8 }, (_, i) => waiting.reserve(`walker-${i}`, "library", [])!);
    for (const [i, a] of spots.entries()) {
      expect(offLane("library", a)).toBeGreaterThan(LANE);
      for (const b of spots.slice(i + 1)) expect(apart(a, b)).toBeGreaterThan(1.1);
    }
  });
});

it("protects a spot while the learner is still travelling and frees it on redirect", () => {
  const waiting = doorWaiting(frontOf);
  const school = waiting.reserve("koda", "school", [])!;
  expect(waiting.reserved()).toEqual([{ x: school.x, z: school.z }]);
  const library = waiting.reserve("koda", "library", [])!;
  expect(waiting.reserved()).toEqual([{ x: library.x, z: library.z }]);
  waiting.release("koda");
  expect(waiting.reserved()).toEqual([]);
});
