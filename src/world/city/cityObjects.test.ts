import { expect, it } from "vitest";
import { cityObjects } from "./cityObjects";
import { classic } from "./classic";

it("makes every bench on the map a seat a child can use (SC4-01)", () => {
  const objects = cityObjects(classic);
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
