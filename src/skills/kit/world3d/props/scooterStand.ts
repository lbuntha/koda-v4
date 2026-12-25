import type { Group } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { bake } from "../bake";
import { buildParkedScooter } from "./scooter";

/** The painted ground of a stand: across, and out from the wall behind it (at -depth / 2). */
export const STAND_SIZE = { w: 2.3, d: 1.75 } as const;
const SPOTS = [-0.7, 0, 0.7] as const;
/** How a scooter stands in it: pushed in, front wheel to the rail, a little turned. */
const NOSE = Math.PI - 0.12;
const STEEL = "#c9d1de", VIOLET = "#6d28d9";

export interface ScooterStand {
  root: Group;
  /** The free place, seen from the stand's own middle. */
  free: { x: number; z: number; yaw: number };
}

/**
 * Where scooters are left, for any street: painted ground, a rail with a hoop
 * for each, and a sign. `others`: the colours of the ones already standing
 * there; the last place stays free. Use `copy` for more: they share their shapes.
 */
export function scooterStands(three: typeof import("three")) {
  const { CylinderGeometry, Group: GroupOf, Mesh, MeshStandardMaterial, TorusGeometry } = three;
  const form = new GroupOf();
  const add = (geometry: import("three").BufferGeometry, color: string, x: number, y: number, z: number) => {
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ color }));
    mesh.position.set(x, y, z);
    form.add(mesh);
    return mesh;
  };
  const back = -STAND_SIZE.d / 2;
  add(new RoundedBoxGeometry(STAND_SIZE.w, 0.05, STAND_SIZE.d, 2, 0.02), "#a78bfa", 0, 0.02, 0);
  for (const x of [-1.12, -0.35, 0.35, 1.12]) add(new RoundedBoxGeometry(0.05, 0.02, STAND_SIZE.d - 0.2, 1, 0.005), "#ffffff", x, 0.045, 0);
  add(new CylinderGeometry(0.035, 0.035, 2, 10), STEEL, 0, 0.42, back + 0.16).rotation.z = Math.PI / 2;
  for (const x of [-1, 1]) add(new CylinderGeometry(0.035, 0.035, 0.42, 10), STEEL, x, 0.21, back + 0.16);
  for (const x of SPOTS) add(new TorusGeometry(0.13, 0.022, 8, 18, Math.PI), STEEL, x, 0.42, back + 0.16);
  /* The sign, high enough to see over the scooters. */
  add(new CylinderGeometry(0.035, 0.035, 1.75, 10), STEEL, -1.12, 0.87, back + 0.1);
  add(new RoundedBoxGeometry(0.62, 0.56, 0.06, 3, 0.03), VIOLET, -1.12, 1.72, back + 0.12);
  const rack = bake(form);
  const symbol = buildParkedScooter(three, "#ffffff");
  symbol.material = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 });
  symbol.castShadow = false;
  symbol.rotation.y = Math.PI / 2;
  symbol.scale.set(0.05, 0.3, 0.3);
  symbol.position.set(-1.12, 1.55, back + 0.18);
  const scooters = new Map<string, import("three").Mesh>();

  return (others: readonly string[]): ScooterStand => {
    const root = new GroupOf();
    root.name = "scooter-stand";
    root.add(rack.clone(), symbol.clone());
    others.slice(0, SPOTS.length - 1).forEach((tone, i) => {
      if (!scooters.has(tone)) scooters.set(tone, buildParkedScooter(three, tone));
      const one = scooters.get(tone)!.clone();
      one.position.set(SPOTS[i], 0.04, 0);
      one.rotation.y = NOSE;
      root.add(one);
    });
    return { root, free: { x: SPOTS[2], z: 0, yaw: NOSE } };
  };
}
