import * as three from "three";
import { expect, it } from "vitest";
import { buildVehicle, seatsOf, VEHICLES, VEHICLE_KINDS } from "./vehicles";

it.each(VEHICLE_KINDS)("the %s stands on its wheels, fits its lane, and is one light shape", (kind) => {
  const { geometry } = buildVehicle(three, kind, "#3b82f6");
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const { half, width } = VEHICLES[kind];
  expect(min.y).toBeCloseTo(0, 1);
  expect(max.z).toBeLessThan(half + 0.1);
  expect(min.z).toBeGreaterThan(-half - 0.1);
  expect(max.x - min.x).toBeLessThan(width + 0.4);
  expect(max.x).toBeCloseTo(-min.x);
  expect(geometry.getAttribute("position").count / 3).toBeLessThan(1000);
});

it.each(VEHICLE_KINDS)("the %s has a driver's seat under its roof, behind windows to look through", (kind) => {
  const car = buildVehicle(three, kind, "#3b82f6");
  car.geometry.computeBoundingBox();
  const { half, width } = VEHICLES[kind];
  expect(seatsOf(kind).length).toBeGreaterThan(0);
  for (const [x, y, z, size] of seatsOf(kind)) {
    expect(Math.abs(x)).toBeLessThan(width / 2 - 0.1);
    expect(Math.abs(z)).toBeLessThan(half);
    expect(y + size * 1.5).toBeLessThan(car.geometry.boundingBox!.max.y);
  }
  const panes = car.getObjectByName("windows") as three.Mesh<three.BufferGeometry, three.Material>;
  expect(panes.material.transparent).toBe(true);
});
