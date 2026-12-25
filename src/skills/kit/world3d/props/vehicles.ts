import type { BufferGeometry, Mesh } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Cars, vans, tuk-tuks and buses for any street. A model is one row of data:
 * its side view (the body and the windows, as points from nose to tail), its
 * wheels and a few extras. Each vehicle is one shape, so a busy road stays
 * light on a phone. Metres; the front is +z and the wheels stand on y = 0.
 */
type Side = readonly (readonly [z: number, y: number])[];
type Brick = readonly [paint: string, w: number, h: number, d: number, x: number, y: number, z: number];
interface VehicleModel {
  /** Half its length, and its width. */
  half: number;
  width: number;
  body: Side;
  /** The windows, a little narrower than the body. */
  glass: Side;
  /** Flat roof over the windows: height, front, back. */
  roof?: readonly [y: number, front: number, back: number];
  /** Posts between the windows. */
  posts?: readonly number[];
  wheels: { r: number; at: readonly number[]; /** One wheel in the middle at the front. */ front?: number };
  /** Height of the lamps. */
  lamps: number;
  /** "body" as paint takes the vehicle's own colour; `both`: the same on both sides. */
  bricks?: readonly Brick[];
  both?: readonly Brick[];
}

const GLASS = "#bfe3f7", DARK = "#31405e", WHITE = "#ffffff", STEEL = "#dfe4ee", TYRE = "#2a3142", LAMP = "#fff6ee", RED = "#e11d48";

export const VEHICLES = {
  /** Small and round, for the town. */
  mini: {
    half: 1.08, width: 1.34, body: [[1.08, 0.3], [1.06, 0.66], [0.72, 0.84], [-1, 0.9], [-1.08, 0.6], [-1.06, 0.3]],
    glass: [[0.72, 0.8], [0.3, 1.3], [-0.78, 1.32], [-1, 0.86]], roof: [1.33, 0.26, -0.8], posts: [-0.2], wheels: { r: 0.27, at: [0.68, -0.66] }, lamps: 0.62,
  },
  /** A family car, with a boot. */
  saloon: {
    half: 1.45, width: 1.4, body: [[1.45, 0.3], [1.42, 0.62], [0.7, 0.8], [-0.95, 0.82], [-1.42, 0.76], [-1.45, 0.32]],
    glass: [[0.72, 0.76], [0.22, 1.24], [-0.6, 1.25], [-1.02, 0.78]], roof: [1.26, 0.18, -0.6], posts: [-0.2], wheels: { r: 0.28, at: [0.9, -0.88] }, lamps: 0.58,
  },
  /** The saloon with a lit sign on its roof and a white stripe. */
  taxi: {
    half: 1.45, width: 1.4, body: [[1.45, 0.3], [1.42, 0.62], [0.7, 0.8], [-0.95, 0.82], [-1.42, 0.76], [-1.45, 0.32]],
    glass: [[0.72, 0.76], [0.22, 1.24], [-0.6, 1.25], [-1.02, 0.78]], roof: [1.26, 0.18, -0.6], posts: [-0.2], wheels: { r: 0.28, at: [0.9, -0.88] }, lamps: 0.58,
    bricks: [[WHITE, 0.62, 0.2, 0.24, 0, 1.4, -0.2], [DARK, 0.5, 0.08, 0.26, 0, 1.4, -0.2]], both: [[WHITE, 0.03, 0.12, 2.1, 0.7, 0.62, -0.1]],
  },
  /** High wheels, a spare on the back, bags on the roof. */
  jeep: {
    half: 1.35, width: 1.46, body: [[1.3, 0.42], [1.3, 0.9], [0.55, 0.98], [-1.2, 0.98], [-1.2, 0.42]],
    glass: [[0.52, 0.94], [0.34, 1.52], [-1.16, 1.52], [-1.18, 0.94]], roof: [1.54, 0.42, -1.22], posts: [-0.28, -0.8], wheels: { r: 0.36, at: [0.84, -0.78] }, lamps: 0.74,
    bricks: [[DARK, 1.2, 0.06, 1.3, 0, 1.64, -0.4], ["#a9713f", 0.6, 0.26, 0.5, -0.2, 1.78, -0.6], ["#3fae7f", 0.4, 0.2, 0.7, 0.36, 1.76, -0.3], [TYRE, 0.56, 0.56, 0.16, 0, 0.86, -1.28], [STEEL, 0.24, 0.24, 0.18, 0, 0.86, -1.29], [DARK, 1.2, 0.14, 0.1, 0, 0.5, 1.33]],
  },
  /** A tall van that brings parcels. */
  van: {
    half: 1.7, width: 1.56, body: [[1.7, 0.34], [1.68, 0.84], [1.42, 0.98], [1.0, 1.82], [-1.64, 1.86], [-1.7, 0.34]],
    glass: [[1.44, 1], [1.06, 1.68], [0.36, 1.68], [0.36, 1]], posts: [0.86], wheels: { r: 0.32, at: [1.1, -1.05] }, lamps: 0.7,
    both: [[WHITE, 0.03, 0.62, 1.5, 0.78, 1.16, -0.72], ["#a9713f", 0.04, 0.34, 0.4, 0.79, 1.16, -0.72], [WHITE, 0.05, 0.34, 0.06, 0.79, 1.16, -0.72]],
  },
  /** An open back full of fruit for the market. */
  pickup: {
    half: 1.65, width: 1.48, body: [[1.65, 0.38], [1.62, 0.8], [0.95, 0.94], [0.94, 0.94], [-0.22, 0.94], [-0.24, 0.62], [-1.6, 0.62], [-1.62, 0.38]],
    glass: [[0.92, 0.9], [0.5, 1.44], [-0.16, 1.44], [-0.2, 0.9]], roof: [1.46, 0.5, -0.2], posts: [0.12], wheels: { r: 0.33, at: [1.02, -1] }, lamps: 0.7,
    bricks: [["body", 1.48, 0.38, 0.08, 0, 0.78, -1.58], ...[[-0.4, -0.55, "#3fae7f"], [0.02, -0.7, "#ef6f6c"], [0.4, -0.5, "#3fae7f"], [-0.3, -1.1, "#ef6f6c"], [0.12, -1.2, "#3fae7f"], [0.45, -1, "#f08a6c"]].map(([x, z, c]) => [c as string, 0.38, 0.34, 0.4, x as number, 0.84, z as number] as const)],
    both: [["body", 0.08, 0.38, 1.36, 0.7, 0.78, -0.92]],
  },
  /** A Cambodian tuk-tuk: one wheel in front, open sides, a roof with a fringe. */
  tuktuk: {
    half: 1.2, width: 1.24, body: [[1.16, 0.4], [1.1, 0.86], [0.86, 0.96], [0.62, 0.5], [-0.3, 0.48], [-0.42, 0.84], [-1.14, 0.88], [-1.18, 0.36]],
    glass: [[1.04, 0.92], [0.72, 1.5], [0.66, 1.5], [0.94, 0.92]], roof: [1.58, 0.84, -1.2], wheels: { r: 0.25, at: [-0.72], front: 0.84 }, lamps: 0.7,
    bricks: [["#a9713f", 0.9, 0.12, 0.4, 0, 0.94, -0.62], ["#a9713f", 0.9, 0.44, 0.1, 0, 1.12, -0.9], [WHITE, 1.2, 0.1, 0.03, 0, 1.5, 0.82]],
    both: [[DARK, 0.05, 1.06, 0.05, 0.54, 1.06, 0.6], [DARK, 0.05, 0.72, 0.05, 0.54, 1.2, -1.1], [WHITE, 0.03, 0.1, 1.9, 0.58, 1.5, -0.2]],
  },
  bus: {
    half: 2.3, width: 1.74, body: [[2.3, 0.36], [2.28, 1.24], [2.2, 1.28], [-2.26, 1.28], [-2.3, 0.36]],
    glass: [[2.26, 1.24], [2.12, 2.06], [-2.2, 2.06], [-2.26, 1.24]], roof: [2.14, 2.12, -2.24], posts: [1.32, 0.44, -0.44, -1.32], wheels: { r: 0.36, at: [1.3, -1.35] }, lamps: 0.72,
    /* Its doors, on the pavement's side, and the board over the windscreen. */
    bricks: [[DARK, 0.06, 1.42, 0.74, -0.87, 1.16, 1.78], [GLASS, 0.08, 1.2, 0.28, -0.87, 1.2, 1.6], [GLASS, 0.08, 1.2, 0.28, -0.87, 1.2, 1.94], [DARK, 1.1, 0.24, 0.08, 0, 2.02, 2.18], [WHITE, 0.8, 0.08, 0.1, 0, 2.02, 2.18]],
    both: [[WHITE, 0.03, 0.12, 4.3, 0.87, 1.08, 0], [DARK, 0.12, 0.34, 0.1, 0.98, 1.62, 2.06]],
  },
} as const satisfies Record<string, VehicleModel>;
export type VehicleKind = keyof typeof VEHICLES;
export const VEHICLE_KINDS = Object.keys(VEHICLES) as VehicleKind[];

export function buildVehicle(three: typeof import("three"), kind: VehicleKind, color: string): Mesh {
  const model: VehicleModel = VEHICLES[kind];
  const { width } = model;
  const parts: BufferGeometry[] = [];
  const put = (geometry: BufferGeometry, paint: string, x = 0, y = 0, z = 0) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute("uv");
    const tint = new three.Color(paint === "body" ? color : paint), n = g.getAttribute("position").count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) tint.toArray(c, i * 3);
    g.setAttribute("color", new three.BufferAttribute(c, 3));
    parts.push(g.translate(x, y, z));
  };
  const box = (paint: string, w: number, h: number, d: number, x: number, y: number, z: number) => put(new three.BoxGeometry(w, h, d), paint, x, y, z);
  /** A side view, made as wide as `w`, its edges softened. */
  const across = (side: Side, w: number, soft: number, paint: string) => {
    const shape = new three.Shape(side.map(([z, y]) => new three.Vector2(z, y)));
    const g = new three.ExtrudeGeometry(shape, { depth: w - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 2 });
    put(g.translate(0, 0, soft).rotateY(-Math.PI / 2), paint, w / 2);
  };
  /* The windows a hair inside the body, posts and a roof over them. */
  across(model.body, width, 0.07, color);
  across(model.glass, width - 0.14, 0.04, GLASS);
  const top = Math.max(...model.glass.map(([, y]) => y)), foot = Math.min(...model.glass.map(([, y]) => y));
  for (const z of model.posts ?? []) box("body", width - 0.12, top - foot, 0.09, 0, (top + foot) / 2, z);
  if (model.roof) {
    const [y, front, back] = model.roof;
    box("body", width - 0.12, 0.07, front - back, 0, y, (front + back) / 2);
  }
  const wheel = (x: number, z: number) => {
    const { r } = model.wheels;
    put(new three.CylinderGeometry(r, r, 0.2, 14).rotateZ(Math.PI / 2), TYRE, x, r, z);
    put(new three.CylinderGeometry(r * 0.5, r * 0.5, 0.22, 10).rotateZ(Math.PI / 2), STEEL, x, r, z);
  };
  for (const side of [-1, 1]) {
    for (const z of model.wheels.at) wheel(side * (width / 2 - 0.06), z);
    box(LAMP, 0.26, 0.17, 0.06, side * width * 0.32, model.lamps, model.half - 0.02);
    box(RED, 0.24, 0.13, 0.06, side * width * 0.34, model.lamps, 0.02 - model.half);
    for (const [paint, w, h, d, x, y, z] of model.both ?? []) box(paint, w, h, d, side * x, y, z);
  }
  if (model.wheels.front) wheel(0, model.wheels.front);
  for (const brick of model.bricks ?? []) box(...brick);
  const mesh = new three.Mesh(mergeGeometries(parts)!, new three.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  parts.forEach((g) => g.dispose());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
