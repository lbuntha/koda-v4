import { describe, expect, it } from "vitest";
import { validPath } from "../../../skills/kit/world3d/activities/roads";
import { cityStreets } from "../cityStreets";
import { citySurface } from "../citySurface";
import { kodaStreet as classic } from "../kodaStreet";
import { cityPlaces, doorFront } from "../places";
import { exampleTrips } from "./trip";
import { tripRouter } from "./tripRoute";

const { roads, surface } = cityStreets(classic);
const plan = tripRouter(classic, roads);
const { placeById } = cityPlaces(classic);
const home = doorFront(placeById("home"), 1.3);
const lookout = classic.scenery.town!.lookout;
const [east] = classic.terrain.bridges;
const closed = new Set([east.id]);

describe.each(exampleTrips)("Classic travel to $destination", (trip) => {
  it("walks to the door on the same bank even when the bridge closes", () => {
    const route = plan(trip, home, closed);
    if (route.status !== "ready") throw new Error("Expected a mainland route");
    const place = placeById(trip.destination);
    expect(route.path.at(-1)).toMatchObject(doorFront(place, place.entrance.stop));
    expect(validPath(home, route.path, roads.allows!)).toBe(true);
    expect(route.path.every(p => p.x <= surface.west)).toBe(true);
  });

  it("takes another mainland street when a segment becomes impassable", () => {
    const from = { x: -12, z: 18 };
    const open = plan(trip, from);
    if (open.status !== "ready") throw new Error("Expected a street route");
    // Close the northbound block between two Classic intersections in both directions.
    const allows: NonNullable<typeof roads.allows> = (a, b) =>
      !(a.x === -12 && b.x === -12 && Math.min(a.z, b.z) < 12 && Math.max(a.z, b.z) > 12)
      && roads.allows!(a, b);
    expect(validPath(from, open.path, allows)).toBe(false);
    const route = tripRouter(classic, { ...roads, allows })(trip, from);
    if (route.status !== "ready") throw new Error("Expected a street detour");
    expect(validPath(from, route.path, allows)).toBe(true);
    expect(route.path.at(-1)).toEqual(open.path.at(-1));
  });

  it("blocks the only crossing without changing other trips or the shared map", () => {
    const route = plan(trip, lookout);
    if (route.status !== "ready") throw new Error("Expected a bridge route");
    expect(route.path.some(p => surface.height(p) > 0)).toBe(true);
    expect(plan(trip, lookout, closed)).toEqual({ ...trip, status: "blocked" });
    expect(plan(trip, lookout)).toEqual(route);
  });

  it("reroutes from the east approach via a second open bridge when available", () => {
    const north = { ...east, id: "north", z: -19 };
    const city = { ...classic, terrain: { ...classic.terrain, bridges: [east, north] } };
    const network = cityStreets(city);
    const replan = tripRouter(city, network.roads);
    const from = { x: network.surface.east, z: east.z };
    const initial = replan(trip, from);
    if (initial.status !== "ready") throw new Error("Expected an initial route");
    expect(initial.path.some(p => p.z === east.z && network.surface.height(p) > 0)).toBe(true);
    const route = replan(trip, from, closed);
    if (route.status !== "ready") throw new Error("Expected a detour");
    expect(route).toMatchObject(trip);
    const open = citySurface({ ...city, terrain: { ...city.terrain, bridges: [north] } });
    expect(validPath(from, route.path, open.allows)).toBe(true);
    expect(validPath(from, route.path, network.roads.allows!)).toBe(true);
    expect(route.path.some(p => p.z === north.z && open.height(p) > 0)).toBe(true);
    expect(replan(trip, from, new Set([east.id, north.id])).status).toBe("blocked");
  });
});
