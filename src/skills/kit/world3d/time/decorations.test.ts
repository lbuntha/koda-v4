import * as three from "three";
import { expect, it } from "vitest";
import { CITY_EVENTS } from "./events";
import { buildDecoration, DECORATIONS } from "./decorations";

it("has a recipe for every look the shipped events use", () => {
  for (const e of CITY_EVENTS) expect(DECORATIONS[e.look], e.id).toBeTruthy();
});

it("builds a named group round the spot, and nothing for an unknown look", () => {
  const flags = buildDecoration(three, "flags", { x: 0, z: 0, r: 4 })!;
  expect(flags.name).toBe("decor-flags");
  expect(flags.children.length).toBeGreaterThan(10);
  for (const look of Object.keys(DECORATIONS)) expect(buildDecoration(three, look, { x: 1, z: 2, r: 3 })!.children.length).toBeGreaterThan(0);
  expect(buildDecoration(three, "nope", { x: 0, z: 0, r: 1 })).toBeNull();
});

it("uses no yellow (house rule)", () => {
  const yellow = /^#(fde|fef|fcd|facc|eab3|ca8a|ffe|ff[cd])/i;
  for (const recipe of Object.values(DECORATIONS)) for (const color of recipe.colors) expect(color).not.toMatch(yellow);
});
