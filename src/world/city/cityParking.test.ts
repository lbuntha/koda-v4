import * as three from "three";
import { expect, it } from "vitest";
import { cityParking, standBeside } from "./cityParking";
import { standSize } from "../../skills/kit/world3d/props/scooterStand";
import { CITY, CITY_PLACES, doorFront } from "./places";

const open = CITY_PLACES.filter((p) => p.opens.kind !== "soon");

it("gives every open place a stand by its door, clear of the way in and off the road", () => {
  const parking = cityParking({ three, root: new three.Group() }, open, []);
  expect(parking.stands).toHaveLength(open.length);
  for (const place of open) {
    const door = doorFront(place, 1.3), spot = parking.near(door)!;
    expect(spot, place.id).not.toBeNull();
    expect(Math.hypot(spot.x - door.x, spot.z - door.z), place.id).toBeGreaterThan(1);
    for (const a of CITY.scenery.town!.avenues) {
      expect(Math.abs(spot.x - a.x) < a.w / 2 && Math.abs(spot.z - a.z) < a.d / 2, place.id).toBe(false);
    }
  }
});

it("moves along the wall when something stands there, and gives up when there is no room", () => {
  const [place] = open;
  const first = standBeside(place, [])!;
  const next = standBeside(place, [{ x: first.x, z: first.z, r: 0.5 }])!;
  expect(Math.hypot(next.x - first.x, next.z - first.z)).toBeGreaterThan(1);
  expect(standBeside(place, [{ x: place.at.x, z: place.at.z, r: 40 }])).toBeNull();
});

it("leaves a path between the stand and a board in front of the building", () => {
  const home = CITY_PLACES.find((p) => p.id === "home")!;
  const board = { x: home.at.x + 2.35, z: home.at.z + 4.5, w: 1.9, d: 0.35 };
  const at = standBeside(home, [board])!;
  expect(Math.abs(at.x - board.x) - board.w / 2 - standSize(1).w / 2).toBeGreaterThan(1);
});

it("keeps the stand at home for the child's own scooter; others park at the other doors", () => {
  const root = new three.Group();
  cityParking({ three, root }, open, []);
  /* Rack and sign, then the scooters of others. */
  const others = root.children.map((stand) => stand.children.length - 2);
  expect(others).toEqual(open.map((p) => (p.id === "home" ? 0 : 2)));
});

it("knows no stand when none is close", () => {
  expect(cityParking({ three, root: new three.Group() }, open, []).near({ x: 500, z: 500 })).toBeNull();
});
