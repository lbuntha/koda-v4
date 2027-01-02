import type { BufferGeometry, Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import { FIND_TINT, FINDS, type FindKind, type Part } from "./finds";
import type { AnyKind, Thing, ThingKind, Tint } from "./types";

type Three = typeof import("three");

/** Main colour and its lighter mate. */
const COLOURS: Record<Tint, readonly [string, string]> = {
  blue: ["#3f97e0", "#6dbdf5"],
  red: ["#dd4538", "#f0786a"],
  green: ["#45a25a", "#7ccc7f"],
  pink: ["#dd5f95", "#f59fc3"],
  purple: ["#8159d3", "#b193f0"],
  white: ["#f4f0f5", "#ffffff"],
  brown: ["#a06a48", "#c08a64"],
};
const USUAL = { bird: "blue", snail: "pink", rabbit: "white", ...FIND_TINT } as Partial<Record<AnyKind, Tint>>;
const INK = "#1f2933";
const SIDES = [-1, 1] as const;

/** How big the animals stand in a place. */
export const ANIMAL_SCALE = 1.15;

const PINK = "#f7a8c0";

const isFind = (kind: AnyKind): kind is FindKind => kind in FINDS;

/** Anything that can hide, feet at the origin, facing +z. */
export const buildThing = (three: Three, thing: Thing): Group => (isFind(thing.kind) ? buildFind(three, FINDS[thing.kind], COLOURS[thing.tint ?? USUAL[thing.kind] ?? "green"]) : buildAnimal(three, thing));

function buildFind(three: Three, parts: readonly Part[], [main, light]: readonly [string, string]): Group {
  const g = new three.Group();
  const paints = new Map<string, MeshStandardMaterial>();
  for (const [shape, named, at, [w, h, d], turn] of parts) {
    const color = named === "main" ? main : named === "light" ? light : named;
    let paint = paints.get(color);
    if (!paint) paints.set(color, (paint = new three.MeshStandardMaterial({ color, roughness: color === INK ? 0.15 : 0.55 })));
    const geometry =
      shape === "ball" ? new three.SphereGeometry(1, 20, 14)
      : shape === "cone" ? new three.ConeGeometry(1, 1, 14)
      : shape === "rod" ? new three.CylinderGeometry(1, 1, 1, 20)
      : shape === "box" ? new three.BoxGeometry(1, 1, 1)
      : shape === "ring" ? new three.TorusGeometry(w, Math.max(0.014, w * 0.25 * d), 8, 26)
      // A closed half ball: round on top, flat underneath.
      : new three.LatheGeometry([new three.Vector2(0, 0), ...Array.from({ length: 9 }, (_, i) => new three.Vector2(Math.sin((i / 8) * Math.PI / 2), Math.cos((i / 8) * Math.PI / 2))).reverse()], 24);
    const mesh = new three.Mesh(geometry, paint);
    if (shape !== "ring") mesh.scale.set(w, h, d);
    else mesh.scale.y = h / w;
    mesh.position.set(...at);
    if (turn) mesh.rotation.set(...turn);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
  g.scale.setScalar(ANIMAL_SCALE);
  return g;
}

/**
 * One of the hiding animals, feet at the origin, facing +z: a big round head,
 * shiny eyes, and one part that gives it away. Smooth, unlike the faceted
 * scenery, so the eye can tell a friend from a stone.
 */
export function buildAnimal(three: Three, thing: Thing): Group {
  const { CapsuleGeometry, ConeGeometry, CylinderGeometry, Mesh: MeshCtor, MeshStandardMaterial, SphereGeometry, TorusGeometry } = three;
  const g = new three.Group();
  const [main, light] = COLOURS[thing.tint ?? USUAL[thing.kind] ?? "green"];
  const paints = new Map<string, MeshStandardMaterial>();
  const add = (geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0, parent: Object3D = g): Mesh => {
    let paint = paints.get(color);
    if (!paint) paints.set(color, (paint = new MeshStandardMaterial({ color, roughness: color === INK ? 0.15 : 0.62 })));
    const mesh = new MeshCtor(geometry, paint);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const ball = (r: number, color: string, x: number, y: number, z: number, stretch?: readonly [number, number, number]): Mesh => {
    const mesh = add(new SphereGeometry(r, 22, 16), color, x, y, z);
    if (stretch) mesh.scale.set(...stretch);
    return mesh;
  };
  /** Big dark eyes with a spark of light, and pink cheeks. */
  const face = (gap: number, y: number, z: number, r = 0.046, cheeks = true) =>
    SIDES.forEach((s) => {
      ball(r, INK, s * gap, y, z, [0.9, 1.15, 0.6]);
      ball(r * 0.36, "#ffffff", s * gap + r * 0.3, y + r * 0.45, z + r * 0.5);
      if (cheeks) ball(r * 0.8, PINK, s * (gap + r * 1.25), y - r * 1.5, z - r * 0.35, [1, 0.65, 0.5]);
    });
  const smile = (y: number, z: number, r = 0.035) => void (add(new TorusGeometry(r, r * 0.26, 6, 14, Math.PI), INK, 0, y, z).rotation.z = Math.PI);

  const build: Record<ThingKind, () => void> = {
    turtle() {
      add(new SphereGeometry(0.31, 26, 12, 0, Math.PI * 2, 0, 1.6), "#2f9a68", 0, 0.13, -0.05).scale.y = 0.92;
      add(new TorusGeometry(0.3, 0.045, 10, 28), "#bfe6a0", 0, 0.14, -0.05).rotation.x = Math.PI / 2;
      ball(0.1, "#86d8a0", 0, 0.38, -0.05, [1, 0.5, 1]);
      for (let i = 0; i < 6; i++) ball(0.075, "#62c187", Math.cos(i * 1.047) * 0.2, 0.31, -0.05 + Math.sin(i * 1.047) * 0.2, [1, 0.55, 1]);
      ball(0.17, "#bfe6a0", 0, 0.28, 0.3);
      face(0.08, 0.31, 0.435, 0.04);
      smile(0.245, 0.455, 0.03);
      SIDES.forEach((s) => [-0.22, 0.14].forEach((z) => ball(0.095, "#a9d98a", s * 0.24, 0.07, z, [1, 0.8, 1.1])));
    },
    frog() {
      ball(0.27, "#5cc24a", 0, 0.22, 0, [1.08, 0.86, 0.95]);
      ball(0.2, "#c9f0a8", 0, 0.17, 0.1, [1.05, 0.75, 0.85]);
      SIDES.forEach((s) => {
        ball(0.11, "#5cc24a", s * 0.14, 0.45, 0.06);
        ball(0.085, "#ffffff", s * 0.14, 0.46, 0.115);
        ball(0.055, INK, s * 0.135, 0.465, 0.175, [0.95, 1.1, 0.6]);
        ball(0.019, "#ffffff", s * 0.135 + 0.018, 0.492, 0.2);
        ball(0.042, PINK, s * 0.205, 0.27, 0.185, [1, 0.7, 0.5]);
        ball(0.12, "#46a838", s * 0.26, 0.09, 0.06, [0.8, 0.75, 1.3]);
        ball(0.06, "#46a838", s * 0.17, 0.03, 0.24, [1.2, 0.5, 1.2]);
      });
      smile(0.3, 0.245, 0.06);
    },
    bird() {
      ball(0.25, main, 0, 0.28, 0, [1, 1.05, 1]);
      ball(0.19, light, 0, 0.22, 0.1, [0.95, 0.95, 0.85]);
      add(new ConeGeometry(0.055, 0.13, 12), "#f0703c", 0, 0.34, 0.29).rotation.x = Math.PI / 2;
      face(0.095, 0.4, 0.2, 0.044);
      SIDES.forEach((s) => (ball(0.15, main, s * 0.24, 0.27, -0.03, [0.35, 1, 1.25]).rotation.x = 0.5));
      [-0.22, 0, 0.22].forEach((turn) => (ball(0.1, turn ? main : light, turn * 0.5, 0.3, -0.33, [0.5, 0.35, 1.9]).rotation.set(0.5, turn, 0)));
      [-0.1, 0, 0.1].forEach((x) => (ball(0.05, main, x * 0.5, 0.58, 0.02, [0.5, 1.5, 0.5]).rotation.z = -x * 5));
    },
    monkey() {
      ball(0.19, "#a86a42", 0, 0.19, -0.02);
      ball(0.13, "#f6d3b5", 0, 0.18, 0.09, [0.9, 1, 0.7]);
      ball(0.24, "#a86a42", 0, 0.52, 0.02);
      SIDES.forEach((s) => {
        ball(0.1, "#a86a42", s * 0.25, 0.53, -0.01, [0.8, 1, 0.5]);
        ball(0.066, "#f4b9a6", s * 0.26, 0.53, 0.03, [0.8, 1, 0.4]);
        ball(0.1, "#f6d3b5", s * 0.075, 0.56, 0.155, [1, 1.1, 0.75]);
        ball(0.075, "#8d5532", s * 0.16, 0.06, 0.1, [0.9, 0.8, 1.3]);
      });
      ball(0.135, "#f6d3b5", 0, 0.44, 0.15, [1.15, 0.8, 0.8]);
      face(0.08, 0.565, 0.225, 0.042);
      smile(0.44, 0.255, 0.04);
      add(new TorusGeometry(0.15, 0.032, 10, 26, 4.4), "#a86a42", 0.2, 0.3, -0.17).rotation.z = -1.2;
    },
    snail() {
      const skin = "#f3c4ae";
      add(new CapsuleGeometry(0.1, 0.42, 8, 16), skin, 0, 0.09, 0.05).rotation.x = Math.PI / 2;
      ball(0.13, skin, 0, 0.24, 0.3);
      ball(0.23, main, 0, 0.31, -0.07, [0.72, 1, 1]);
      SIDES.forEach((s) => {
        add(new TorusGeometry(0.13, 0.034, 10, 26), light, s * 0.145, 0.31, -0.07).rotation.y = Math.PI / 2;
        ball(0.05, light, s * 0.165, 0.31, -0.07);
        add(new CylinderGeometry(0.018, 0.022, 0.18, 8), skin, s * 0.065, 0.4, 0.31).rotation.z = -s * 0.2;
        ball(0.056, "#ffffff", s * 0.085, 0.5, 0.315);
        ball(0.036, INK, s * 0.085, 0.505, 0.355, [0.95, 1.1, 0.6]);
        ball(0.036, PINK, s * 0.085, 0.22, 0.4, [1, 0.7, 0.5]);
      });
      smile(0.235, 0.425, 0.028);
    },
    rabbit() {
      ball(0.19, main, 0, 0.18, -0.03);
      ball(0.13, light, 0, 0.17, 0.08, [0.95, 1, 0.7]);
      ball(0.21, light, 0, 0.46, 0.04);
      SIDES.forEach((s) => {
        ball(0.07, light, s * 0.09, 0.77, 0, [0.85, 2.7, 0.6]).rotation.z = -s * 0.16;
        ball(0.042, PINK, s * 0.093, 0.77, 0.03, [0.8, 2.9, 0.45]).rotation.z = -s * 0.16;
        ball(0.075, light, s * 0.12, 0.05, 0.12, [0.9, 0.7, 1.3]);
      });
      ball(0.08, "#ffffff", 0, 0.17, -0.22);
      face(0.085, 0.49, 0.22, 0.045);
      ball(0.024, "#ef6f9c", 0, 0.445, 0.25, [1.2, 0.9, 0.8]);
      smile(0.415, 0.235, 0.026);
    },
  };
  build[thing.kind as ThingKind]();
  g.scale.setScalar(ANIMAL_SCALE);
  return g;
}

/** Used by a place to put a finished prop where it stands. */
export function stand<T extends Object3D>(parent: Object3D, object: T, x: number, z: number, scale = 1, turn = 0): T {
  object.position.set(x, 0, z);
  object.scale.setScalar(scale);
  object.rotation.y = turn;
  parent.add(object);
  return object;
}
