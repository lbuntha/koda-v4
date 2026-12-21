import { describe, expect, it } from "vitest";
import { validPath } from "../../skills/kit/world3d/activities/roads";
import { cityStreets } from "./cityStreets";
import { classic } from "./classic";
import { classicV2 } from "./classicV2";
import { cityPlaces, doorFront, facingOf } from "./places";
import { residentRoutes } from "./residentRoutes";

describe.each([classic, classicV2])("resident streets on Classic revision $revision", layout => {
  const { roads } = cityStreets(layout);
  const { CITY_PLACES, visitablePlaces } = cityPlaces(layout);
  const routes = residentRoutes(roads, CITY_PLACES);

  it("connects a complete loop outside the learner lanes", () => {
    const places = visitablePlaces();
    let from = routes.spots.get(places.at(-1)!.id)![0];
    for (const place of places) {
      const leg = routes.route(from, place.id, []);
      expect(leg, place.id).not.toBeNull();
      expect(validPath(from, leg!.path, roads.allows!)).toBe(true);
      const front = doorFront(place, place.entrance.stop);
      const yaw = facingOf(place);
      const lateral = (leg!.at.x - front.x) * Math.cos(yaw) - (leg!.at.z - front.z) * Math.sin(yaw);
      expect(Math.abs(lateral)).toBeGreaterThan(place.entrance.waitingOffset + 1.15);
      from = leg!.at;
    }
  });

  it("assigns separate destinations and does not fall back to a full doorway", () => {
    const from = routes.spots.get("library")![0];
    const a = routes.route(from, "school", [])!;
    const b = routes.route(from, "school", [a.at])!;
    expect(Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z)).toBeGreaterThan(1.15);
    expect(routes.route(from, "school", routes.spots.get("school")!)).toBeNull();
  });
});

it("follows the bridge surface and refuses a closed crossing without changing shared roads", () => {
  const { roads, surface } = cityStreets(classic);
  const { CITY_PLACES } = cityPlaces(classic);
  const from = classic.scenery.town!.lookout;
  const routes = residentRoutes(roads, CITY_PLACES);
  const leg = routes.route(from, "school", [])!;
  expect(leg.path.some(p => p.y > 0)).toBe(true);
  expect(leg.path.every(p => p.y === surface.height(p))).toBe(true);
  const closed = residentRoutes({ ...roads, allows: (a, b) =>
    (a.x > surface.west) === (b.x > surface.west) && roads.allows!(a, b) }, CITY_PLACES);
  expect(closed.route(from, "school", [])).toBeNull();
  expect(routes.route(from, "school", [])).toEqual(leg);
});
