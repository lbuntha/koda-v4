import { closest } from "../../skills/kit/world3d/activities/route";
import type { Roads } from "../../skills/kit/world3d/activities/roads";
import type { CityKit } from "./cityKit";
import type { crossingSignals } from "./crossingSignals";

/** Zebra stripes and paired vehicle lamps. Position as well as colour marks
 * the active lens. Share the meshes across all approaches on the phone. */
export function crossingView(kit: CityKit, roads: Roads, lights: ReturnType<typeof crossingSignals>["lights"]) {
  if (!lights.length) return () => {};
  const { three, instances, CITY } = kit;
  const { ring } = CITY.paths;
  function transform(index: number, radial: number, along: number, height: number) {
    const { angle, at } = lights[index];
    const x = Math.cos(angle), z = Math.sin(angle);
    return new three.Matrix4().makeRotationY(-angle)
      .setPosition(at.x + x * radial - z * along, height, at.z + z * radial + x * along);
  }
  instances(new three.BoxGeometry(ring.w * 2, 0.016, 1.84), "#605d81",
    lights.map((_, i) => transform(i, 0, 0, 0.083)));
  const stripes = lights.flatMap((_, i) => [-3, -2, -1, 0, 1, 2, 3].map(n => transform(i, n * ring.w / 3.5, 0, 0.102)));
  instances(new three.BoxGeometry(ring.w / 6, 0.018, 1.65), "#fffdf5", stripes).name = "city-crosswalks";
  // Prefer the approach side, but keep poles out of walkways and away from lamps.
  const poles = lights.map((_, i) => {
    const choices = [-1.36, 1.36, -1.85, 1.85].map(side => transform(i, ring.w + 0.28, side, 0));
    return choices.find(matrix => {
      const point = new three.Vector3().setFromMatrixPosition(matrix);
      return !roads.hazards?.some(h => Math.hypot(point.x - h.x, point.z - h.z) < 1) &&
        !roads.links.some(([a, b]) => closest(roads.points[a], roads.points[b], point).d < 0.65);
    }) ?? choices[0];
  });
  const raised = (height: number) => poles.map(p => p.clone().multiply(new three.Matrix4().makeTranslation(0, height, 0)));
  instances(new three.CylinderGeometry(0.055, 0.085, 1.55, 8), "#38445d", raised(0.78));
  instances(new three.BoxGeometry(0.44, 0.84, 0.44), "#172038", raised(1.85));
  const lenses = poles.flatMap(pole => [2.04, 1.68].flatMap(y =>
    [[0.21, 0], [-0.21, 0], [0, 0.21], [0, -0.21]].map(([x, z]) =>
      pole.clone().multiply(new three.Matrix4().makeTranslation(x, y, z)))));
  const bulbs = instances(new three.SphereGeometry(0.145, 10, 8), "#ffffff", lenses);
  bulbs.name = "city-traffic-lights";
  const off = new three.Color("#374258"), red = new three.Color("#ff334d"), green = new three.Color("#19e594");
  const previous: boolean[] = [];
  function draw() {
    lights.forEach((light, i) => {
      const stop = light.phase !== "drive";
      if (previous[i] === stop) return;
      previous[i] = stop;
      for (let side = 0; side < 4; side++) {
        bulbs.setColorAt(i * 8 + side, stop ? red : off);
        bulbs.setColorAt(i * 8 + 4 + side, stop ? off : green);
      }
      bulbs.instanceColor!.needsUpdate = true;
    });
  }
  draw();
  return draw;
}
