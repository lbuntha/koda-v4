import { expect, it } from "vitest";
import { cityObjects } from "./cityObjects";
import { kodaStreet as classic } from "./kodaStreet";

it("makes every bench on the map a seat a child can use (SC4-01)", () => {
  const objects = cityObjects(classic).filter((o) => o.kind === "bench");
  const benches = classic.scenery.town!.benches;
  expect(objects).toHaveLength(benches.length);
  expect(new Set(objects.map((o) => o.id)).size).toBe(objects.length);
  for (const [i, [x, z]] of benches.entries()) {
    const bench = objects[i];
    expect(bench).toMatchObject({ kind: "bench", at: { x, z } });
    expect(bench.seat!.at).toMatchObject({ x, z });
    expect(bench.seat!.approach!.z).toBeLessThan(z);
  }
});

it("puts a reading spot in front of every sign, facing the board (SC4-02)", () => {
  const signs = cityObjects(classic).filter((o) => o.kind === "sign");
  expect(signs).toHaveLength(classic.scenery.town!.signs!.length);
  for (const sign of signs) {
    expect(sign.stand!.z).toBeCloseTo(sign.at.z + 1.1);
    expect(sign.facing).toBeCloseTo(Math.PI);
  }
});

it("makes each flower bed a practice spot (SC4-03)", () => {
  const gardens = cityObjects(classic).filter((o) => o.kind === "garden");
  expect(gardens.map((g) => g.at)).toEqual(classic.scenery.town!.gardens);
  for (const garden of gardens) expect(garden.reach).toBeGreaterThan(5);
});

it("gives each playground four stepping stones on its pad (SC4-04)", () => {
  const parks = cityObjects(classic).filter((o) => o.kind === "playground");
  expect(parks).toHaveLength(classic.scenery.town!.playgrounds!.length);
  for (const park of parks) {
    expect(park.stones).toHaveLength(4);
    for (const stone of park.stones!) expect(Math.hypot(stone.x - park.at.x, stone.z - park.at.z)).toBeLessThan(3);
  }
});
