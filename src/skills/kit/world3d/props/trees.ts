import type { BufferGeometry, Group, InstancedMesh, Mesh, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Trees for every outdoor place. A kind of tree is one row of data: its trunk
 * and branches, its balls of leaves (or tiers of needles), its flowers and its
 * colours. All trees of a kind are drawn in one go, however many there are.
 * A tree of size 1 is about three units tall and stands on y = 0.
 */
type Spot = readonly [x: number, y: number, z: number];
interface TreeKind {
  trunk: string;
  /** Trunk and branches: from, to, and how thick at each end. */
  wood: readonly (readonly [from: Spot, to: Spot, r0: number, r1: number])[];
  /** Under-side, middle, and the leaves that catch the light. */
  leaves: readonly [dark: string, main: string, light: string];
  /** Balls of leaves: middle and radius. */
  crown?: readonly (readonly [...Spot, r: number])[];
  /** Tiers of needles, from the ground up: height of the hem, height of the tip, radius. */
  tiers?: readonly (readonly [hem: number, tip: number, r: number])[];
  /** Flowers on each ball. */
  flowers?: { color: string; heart: string; each: number };
}

const ROUND = [[0, 2.2, 0, 0.84], [-0.66, 1.78, 0.06, 0.56], [0.68, 1.82, -0.06, 0.58], [0.06, 1.82, 0.5, 0.52]] as const;
const ROUND_WOOD = [[[0, 0, 0], [0, 1.5, 0], 0.24, 0.15], [[0, 1, 0], [-0.55, 1.6, 0.04], 0.1, 0.07], [[0, 1.05, 0], [0.56, 1.62, -0.04], 0.1, 0.07]] as const;

export const TREES = {
  /** A Christmas-card pine, faceted like folded paper. */
  pine: {
    trunk: "#a8683f", wood: [[[0, 0, 0], [0, 0.9, 0], 0.2, 0.16]], leaves: ["#256b46", "#358a58", "#58a86c"],
    tiers: [[0.55, 1.5, 1], [1.05, 2, 0.82], [1.55, 2.5, 0.64], [2.05, 2.95, 0.46], [2.5, 3.4, 0.28]],
  },
  /** Round and full, every leaf to be seen. */
  leafy: { trunk: "#96603c", wood: ROUND_WOOD, leaves: ["#4b9445", "#74b64c", "#a3d36a"], crown: ROUND },
  /** A forked tree with big rose flowers. */
  flower: {
    trunk: "#a5654a", wood: [[[0, 0, 0], [0.02, 0.85, 0], 0.27, 0.19], [[0, 0.75, 0], [-0.62, 1.5, 0], 0.16, 0.1], [[0, 0.75, 0], [0.7, 1.4, 0], 0.16, 0.1]],
    leaves: ["#5f9c4b", "#86bb5c", "#b0d882"], crown: [[-0.52, 2.12, 0, 0.72], [0.78, 1.78, 0, 0.6], [0.16, 1.5, 0.34, 0.46]],
    flowers: { color: "#ec5f86", heart: "#ffe3d3", each: 5 },
  },
  /** A cloud of pink. */
  blossom: { trunk: "#8d6150", wood: ROUND_WOOD, leaves: ["#e08fb6", "#f2accb", "#fbd3e4"], crown: ROUND },
  /** A twisted old tree in its autumn coat. */
  autumn: {
    trunk: "#74432f", wood: [[[0, 0, 0], [0.23, 0.62, 0], 0.27, 0.19], [[0.2, 0.44, 0], [-0.08, 1.2, 0.05], 0.2, 0.14], [[-0.06, 1.1, 0.04], [-0.6, 1.6, 0], 0.12, 0.07], [[-0.06, 1.1, 0.04], [0.56, 1.7, 0], 0.12, 0.07]],
    leaves: ["#c04a4a", "#e2705a", "#f59a7f"], crown: [[-0.1, 2.24, 0, 0.72], [-0.74, 1.82, 0.05, 0.54], [0.66, 1.94, 0, 0.6], [1.1, 1.6, 0.05, 0.36]],
  },
  /** Slim and tall, with a pale trunk. */
  birch: {
    trunk: "#e6e1dc", wood: [[[0, 0, 0], [0, 2.4, 0], 0.13, 0.07], [[0, 1.2, 0], [0.42, 1.7, 0], 0.06, 0.04]],
    leaves: ["#3f9a6a", "#5cb87d", "#92d9a0"], crown: [[0, 2.9, 0, 0.5], [-0.22, 2.3, 0.06, 0.56], [0.36, 1.92, 0, 0.44]],
  },
} as const satisfies Record<string, TreeKind>;
export type TreeKindId = keyof typeof TREES;
export const TREE_KINDS = Object.keys(TREES) as TreeKindId[];

/** Leaves on each ball. */
const LEAVES = 40;

/** One tree of a kind in one shape, its colours in its corners. */
export function treeShape(three: typeof import("three"), id: TreeKindId): BufferGeometry {
  const kind: TreeKind = TREES[id];
  const V = three.Vector3;
  const [dark, main, light] = kind.leaves.map((c) => new three.Color(c));
  const parts: BufferGeometry[] = [];
  /* Loose triangles (leaves, petals, needles): corners, the way they face, colours. */
  const at: number[] = [], facing: number[] = [], colours: number[] = [];
  /** `n`: smooth like the ball under it; without it the triangle is a flat facet. */
  const tri = (corners: readonly [Vector3, Vector3, Vector3], tints: readonly (typeof main)[], out: Vector3, n?: Vector3) => {
    const [a, b, c] = corners;
    const flat = new V().crossVectors(new V().subVectors(b, a), new V().subVectors(c, a)).normalize();
    const turned = flat.dot(out) < 0;
    if (turned) flat.negate();
    for (const i of turned ? [0, 2, 1] : [0, 1, 2]) {
      at.push(...corners[i].toArray());
      facing.push(...(n ?? flat).toArray());
      const tint = tints[i] ?? tints[0];
      colours.push(tint.r, tint.g, tint.b);
    }
  };
  /** A leaf or a petal: a diamond on a ball, from `from` along `way`. */
  const petal = (from: Vector3, way: Vector3, n: Vector3, long: number, wide: number, lift: number, tints: readonly [typeof main, typeof main]) => {
    const side = new V().crossVectors(n, way).multiplyScalar(wide / 2);
    const tip = from.clone().addScaledVector(way, long).addScaledVector(n, lift);
    const mid = from.clone().addScaledVector(way, long * 0.5).addScaledVector(n, lift * 0.8);
    const left = mid.clone().add(side), right = mid.clone().sub(side);
    tri([from, left, right], tints, n, n);
    tri([tip, left, right], [tints[1], tints[0], tints[0]], n, n);
  };
  const painted = (geometry: BufferGeometry, tint: (y: number) => typeof main) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute("uv");
    const p = g.getAttribute("position");
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) tint(p.getY(i)).toArray(c, i * 3);
    g.setAttribute("color", new three.BufferAttribute(c, 3));
    parts.push(g);
  };

  const wood = new three.Color(kind.trunk);
  for (const [from, to, r0, r1] of kind.wood) {
    const a = new V(...from), b = new V(...to), way = new V().subVectors(b, a);
    const limb = new three.CylinderGeometry(r1, r0, way.length(), 7, 1, true);
    limb.applyQuaternion(new three.Quaternion().setFromUnitVectors(new V(0, 1, 0), way.clone().normalize()));
    painted(limb.translate(...a.add(b).multiplyScalar(0.5).toArray()), () => wood);
  }

  /* Directions spread evenly over a ball. */
  const spread = (i: number, n: number, turn = 0) => {
    const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996 + turn;
    return new V(Math.cos(a) * r, y, Math.sin(a) * r);
  };
  (kind.crown ?? []).forEach(([x, y, z, r], ball) => {
    const middle = new V(x, y, z);
    const puff = new three.IcosahedronGeometry(r, 1);
    /* A ball's own directions: smooth, not its flat faces. */
    const p = puff.getAttribute("position"), n = puff.getAttribute("normal");
    for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r);
    const mix = new three.Color();
    painted(puff, (h) => mix.lerpColors(dark, main, Math.min(1, 0.5 + h / r * 0.7)));
    parts.at(-1)!.translate(x, y, z);
    for (let i = 0; i < LEAVES; i++) {
      const out = spread(i, LEAVES, ball);
      if (out.y < -0.45 || out.y > 0.97) continue;
      const down = new V(0, -1, 0).addScaledVector(out, out.y).normalize();
      petal(middle.clone().addScaledVector(out, r * 0.99).addScaledVector(down, -r * 0.22), down, out, r * 0.62, r * 0.58, r * 0.14, i % 3 ? [main, light] : [light, light]);
    }
    const { color, heart, each } = kind.flowers ?? { color: "", heart: "", each: 0 };
    for (let i = 0; i < each; i++) {
      const out = spread(i, each + 1, ball * 1.7).setY(0.15 + (i / each) * 0.7).normalize();
      const from = middle.clone().addScaledVector(out, r * 1.14);
      const up = new V(0, 1, 0).addScaledVector(out, -out.y).normalize();
      for (let k = 0; k < 5; k++) petal(from, up.clone().applyAxisAngle(out, (k / 5) * Math.PI * 2), out, 0.24, 0.2, 0.03, [new three.Color(color), new three.Color(color)]);
      const eye = new three.Color(heart), side = new V().crossVectors(out, up);
      const corner = (k: number) => from.clone().addScaledVector(out, 0.045).addScaledVector(up, Math.cos((k / 5) * Math.PI * 2) * 0.07).addScaledVector(side, Math.sin((k / 5) * Math.PI * 2) * 0.07);
      for (const k of [1, 2, 3]) tri([corner(0), corner(k), corner(k + 1)], [eye], out, out);
    }
  });

  (kind.tiers ?? []).forEach(([hem, tip, r], tier) => {
    const n = 14, top = new V(0, tip, 0), under = new V(0, hem + 0.12, 0);
    const edge = (k: number) => {
      const a = ((k % n) / n) * Math.PI * 2 + tier * 0.4, long = k % 2 === 0;
      return new V(Math.cos(a) * r * (long ? 1 : 0.8), hem + (long ? 0 : 0.14), Math.sin(a) * r * (long ? 1 : 0.8));
    };
    for (let k = 0; k < n; k++) {
      const a = edge(k), b = edge(k + 1), out = new V().addVectors(a, b).setY(0).normalize();
      tri([top, a, b], [k % 2 ? main : light, main, main], out);
      tri([under, a, b], [dark], new V(0, -1, 0));
    }
  });

  if (at.length) {
    const loose = new three.BufferGeometry();
    loose.setAttribute("position", new three.Float32BufferAttribute(at, 3));
    loose.setAttribute("normal", new three.Float32BufferAttribute(facing, 3));
    loose.setAttribute("color", new three.Float32BufferAttribute(colours, 3));
    parts.push(loose);
  }
  const whole = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  return whole;
}

export interface TreeSpot { x: number; z: number; /** Its size; 1 is about three units tall. */ s: number; kind: TreeKindId }

/** How a tree stands on its spot: turned its own way, only a little, so a forked tree shows its fork. */
const standing = (three: typeof import("three")) => {
  const spot = new three.Object3D();
  return ({ x, z, s }: TreeSpot) => {
    spot.position.set(x, 0, z);
    spot.rotation.y = Math.sin(x * 12.9 + z * 7.7) * 0.6;
    spot.scale.setScalar(s);
    spot.updateMatrix();
    return spot.matrix;
  };
};
const treePaint = (three: typeof import("three")) => new three.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });

/** A few trees beside a house: all of them, of every kind, in one single drawing. For a wood, `plantTrees`. */
export function gardenTrees(three: typeof import("three"), parent: Group, spots: readonly TreeSpot[]): Mesh {
  const stand = standing(three);
  const shapes = new Map([...new Set(spots.map((t) => t.kind))].map((kind) => [kind, treeShape(three, kind)]));
  const trees = spots.map((t) => shapes.get(t.kind)!.clone().applyMatrix4(stand(t)));
  const mesh = new three.Mesh(mergeGeometries(trees)!, treePaint(three));
  for (const g of [...shapes.values(), ...trees]) g.dispose();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Plants a whole wood, every tree on its spot: one drawing a kind. */
export function plantTrees(three: typeof import("three"), parent: Group, spots: readonly TreeSpot[], { shadow = true } = {}): InstancedMesh[] {
  const paint = treePaint(three), stand = standing(three);
  return TREE_KINDS.flatMap((kind) => {
    const here = spots.filter((t) => t.kind === kind);
    if (!here.length) return [];
    const mesh = new three.InstancedMesh(treeShape(three, kind), paint, here.length);
    here.forEach((t, i) => mesh.setMatrixAt(i, stand(t)));
    mesh.name = `trees:${kind}`;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return [mesh];
  });
}

/** A mix of trees for a wood: `random` from 0 to 1. Far back it is mostly pines, as on a hill. */
export function treeFor(random: number, far = false): TreeKindId {
  const mix: readonly (readonly [TreeKindId, number])[] = far
    ? [["pine", 0.7], ["leafy", 0.85], ["birch", 1]]
    : [["leafy", 0.3], ["pine", 0.52], ["birch", 0.68], ["flower", 0.8], ["blossom", 0.91], ["autumn", 1]];
  return mix.find(([, upTo]) => random < upTo)?.[0] ?? "leafy";
}
