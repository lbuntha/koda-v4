import * as three from "three";
import { expect, it } from "vitest";
import { buildHarvestCart, buildLotusBasin, buildMangoPlanter, buildWeatherStation, type GrowthModelKit } from "./growthModels";

function kit(motion = false): GrowthModelKit {
  const mat = (color: string) => new three.MeshStandardMaterial({ color });
  return {
    three, mat, motion,
    add(parent, geometry, color, x = 0, y = 0, z = 0) {
      const mesh = new three.Mesh(geometry, mat(color));
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    },
  };
}

it.each([buildMangoPlanter, buildLotusBasin, buildHarvestCart, buildWeatherStation])(
  "%s shows four increasingly detailed stages when placed in a caller's scene",
  build => {
    const scene = new three.Group();
    const root = new three.Group();
    root.position.set(2, 0, 3);
    scene.add(root);
    const display = build(kit(), root);
    const visibleMeshes = [0, 1, 2, 3].map(stage => {
      display.show(stage, false);
      let count = 0;
      root.traverseVisible(object => {
        if (object instanceof three.Mesh && object.name !== "next-stage") count++;
      });
      return count;
    });
    expect(display.base.toArray()).toEqual([2, 0, 3]);
    expect(visibleMeshes[0]).toBeGreaterThan(0);
    expect(new Set(visibleMeshes).size).toBe(4);
  },
);

it.each([true, false])("moves the weather rotor only when unlocked and motion is %s", motion => {
  const root = new three.Group();
  const display = buildWeatherStation(kit(motion), root);
  const rotor = root.getObjectByName("weather-rotor")!;
  display.show(1, false);
  display.update(.5);
  expect(rotor.rotation.z).toBe(0);
  display.show(2, false);
  display.update(.5);
  expect(rotor.rotation.z).toBe(motion ? .45 : 0);
});
