/*
 * The Pre-K pictures: simple 3D models, rendered once to small WebP files.
 *
 *   node scripts/prek-pictures/render.mjs
 *
 * A new thing is one entry in `things` here, one in `THINGS`
 * (src/skills/prek-math/internal/questions.ts) and its word in `locales/`.
 */
import { science } from "./science.js";
import { english } from "./english.js";
import { community } from "./community.js";
import { explorers } from "./explorers.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { letterModel, wordModels } from "./words.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const mat = (color, more = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, side: THREE.DoubleSide, ...more });
const soft = (color) => mat(color, { roughness: 0.75, clearcoat: 0 });
const mesh = (geo, m, at = [0, 0, 0], size = [1, 1, 1], turn = [0, 0, 0]) => {
  const o = new THREE.Mesh(geo, typeof m === "object" ? m : mat(m));
  o.position.set(...at); o.scale.set(...size); o.rotation.set(...turn);
  return o;
};
const ball = (r, m, at, size, turn) => mesh(new THREE.SphereGeometry(r, 64, 48), m, at, size, turn);
const box = (w, h, d, r, m, at, turn) => mesh(new RoundedBoxGeometry(w, h, d, 6, r), m, at, [1, 1, 1], turn);
const rod = (r, h, m, at, turn, r2 = r) => mesh(new THREE.CylinderGeometry(r2, r, h, 40), m, at, [1, 1, 1], turn);
const lathe = (points, m, at) => mesh(new THREE.LatheGeometry(new THREE.SplineCurve(points.map((p) => new THREE.Vector2(...p))).getPoints(80), 72), m, at);
const group = (...parts) => { const g = new THREE.Group(); g.add(...parts.flat(Infinity)); return g; };
const leaf = (at, turn, s = 1) => ball(0.3 * s, "#3fae4a", at, [1, 0.16, 0.5], turn);
const DARK = "#20242e";
const eye = (x, y, z, r = 0.1) => [ball(r, mat(DARK, { roughness: 0.15 }), [x, y, z]), ball(r * 0.34, mat("#fff", { emissive: "#fff", emissiveIntensity: 0.6 }), [x + r * 0.3, y + r * 0.4, z + r * 0.85])];

/** A sitting pet, front on: `ears` is what makes it a dog or a cat. */
const pet = (fur, light, ears, more) => group(
  ball(0.62, soft(fur), [0, -0.62, -0.05], [1, 1.12, 0.9]), ball(0.4, soft(light), [0, -0.62, 0.28], [0.95, 1.2, 0.7]),
  ball(0.24, soft(fur), [-0.34, -1.22, 0.36], [1, 0.7, 1.35]), ball(0.24, soft(fur), [0.34, -1.22, 0.36], [1, 0.7, 1.35]),
  ball(0.78, soft(fur), [0, 0.42, 0.1], [1.06, 0.95, 0.92]),
  eye(-0.3, 0.52, 0.74, 0.115), eye(0.3, 0.52, 0.74, 0.115), ears, more,
);
const smile = (y, z) => [-1, 1].map((s) => mesh(new THREE.TorusGeometry(0.09, 0.022, 12, 24, Math.PI), mat(DARK), [s * 0.09, y, z], [1, 1, 1], [0, 0, Math.PI]));

export const things = {
  ball() {
    const colours = ["#ef3340", "#ffffff", "#1e90e8", "#ffffff", "#2fb457", "#ffffff"];
    const g = group(colours.map((c, i) => mesh(new THREE.SphereGeometry(1.2, 24, 48, (i * Math.PI) / 3, Math.PI / 3), mat(c, { roughness: 0.25, clearcoat: 0.8 }))), ball(0.2, "#ffffff", [0, 1.08, 0], [1, 0.6, 1]));
    g.rotation.set(0.75, 0.3, -0.35);
    return g;
  },
  cup() {
    const c = mat("#17b3c9", { roughness: 0.25, clearcoat: 0.8 });
    const g = group(
      lathe([[0, -0.95], [0.55, -0.95], [0.74, -0.8], [0.82, 0], [0.86, 0.9], [0.8, 0.94], [0.76, 0.86], [0.72, 0], [0.6, -0.74], [0, -0.76]], c, [-0.2, 0, 0]),
      mesh(new THREE.TorusGeometry(0.42, 0.12, 24, 48), c, [0.72, 0.05, 0], [1, 1.1, 1]),
    );
    g.rotation.set(0.42, -0.35, 0);
    return g;
  },
  car() {
    const red = mat("#e5282f", { roughness: 0.2, clearcoat: 1 });
    const glass = mat("#bfe6fb", { roughness: 0.08 });
    const wheel = (x, z) => [rod(0.36, 0.3, soft("#2b2f38"), [x, -0.42, z], [Math.PI / 2, 0, 0]), rod(0.17, 0.32, "#e6eaf0", [x, -0.42, z], [Math.PI / 2, 0, 0])];
    const g = group(
      box(2.7, 0.66, 1.2, 0.26, red), box(1.5, 0.72, 1.04, 0.28, red, [-0.1, 0.52, 0]),
      box(0.56, 0.4, 1.1, 0.1, glass, [-0.42, 0.52, 0]), box(0.56, 0.4, 1.1, 0.1, glass, [0.24, 0.52, 0]), box(0.2, 0.42, 0.84, 0.09, glass, [0.6, 0.5, 0]),
      ball(0.13, mat("#fff6d8", { emissive: "#fff6d8", emissiveIntensity: 0.3 }), [1.3, 0.06, 0.36]), ball(0.13, mat("#fff6d8", { emissive: "#fff6d8", emissiveIntensity: 0.3 }), [1.3, 0.06, -0.36]),
      wheel(-0.78, 0.5), wheel(0.8, 0.5), wheel(-0.78, -0.5), wheel(0.8, -0.5),
    );
    g.rotation.set(0.2, -0.5, 0);
    return g;
  },
  hat() {
    const straw = soft("#8a63d8");
    const g = group(
      lathe([[0, 0.98], [0.42, 0.95], [0.66, 0.72], [0.74, 0.2], [0.8, -0.28], [1.1, -0.4], [1.45, -0.36], [1.47, -0.42], [1.1, -0.48], [0.76, -0.4]], straw),
      lathe([[0.8, -0.3], [0.815, -0.2], [0.795, -0.02], [0.775, 0.06]], soft("#f0569f")),
    );
    g.rotation.set(0.28, 0, -0.1);
    return g;
  },
  book() {
    const blue = mat("#2467d6");
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i += 1) { const r = i % 2 ? 0.17 : 0.4; const a = Math.PI / 2 + (i * Math.PI) / 5; star[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); }
    const g = group(
      box(1.66, 2.1, 0.09, 0.04, blue, [0, 0, 0.23]), box(1.66, 2.1, 0.09, 0.04, blue, [0, 0, -0.23]), box(0.12, 2.1, 0.54, 0.05, blue, [-0.8, 0, 0]),
      box(1.52, 1.96, 0.38, 0.02, soft("#fffdf6"), [0.02, 0, 0]),
      mesh(new THREE.ExtrudeGeometry(star, { depth: 0.04, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), "#ffffff", [0.06, 0.2, 0.28]),
    );
    g.rotation.set(0.16, -0.58, 0.05);
    return g;
  },
  apple() {
    const g = group(
      lathe([[0, 0.62], [0.12, 0.66], [0.38, 0.9], [0.78, 0.82], [1.06, 0.4], [1.04, -0.2], [0.78, -0.76], [0.42, -1], [0.16, -0.94], [0, -0.88]], mat("#dc2430", { roughness: 0.22, clearcoat: 0.9 })),
      rod(0.05, 0.62, soft("#6d4326"), [0.04, 0.98, 0], [0, 0, -0.14], 0.07), leaf([0.36, 1.12, 0], [0.5, 0, 0.35], 1.25),
    );
    g.rotation.set(0.32, 0, 0.06);
    return g;
  },
  mango() {
    const geo = new THREE.SphereGeometry(1, 96, 72);
    const p = geo.attributes.position;
    const colours = [];
    const [a, b, c] = ["#ff9418", "#f0592f", "#79b63c"].map((x) => new THREE.Color(x));
    for (let i = 0; i < p.count; i += 1) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const one = a.clone().lerp(b, THREE.MathUtils.smoothstep(x, 0.05, 1) * 0.75).lerp(c, THREE.MathUtils.smoothstep(y - x * 0.7, 0.35, 1.25) * 0.9);
      colours.push(one.r, one.g, one.b);
      p.setXYZ(i, x * 0.86 + 0.2 * (1 - y * y) * 0.6 - 0.12 * y, y * 1.16, z * 0.78);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    geo.computeVertexNormals();
    const g = group(mesh(geo, mat("#ffffff", { vertexColors: true, roughness: 0.34 })), rod(0.05, 0.4, soft("#6d4326"), [-0.13, 1.28, 0], [0, 0, 0.1]), leaf([0.22, 1.36, 0], [0.5, 0, 0.12], 1.3));
    g.rotation.set(0.12, 0, -0.42);
    return g;
  },
  dog: () => pet("#c98a4b", "#fff1df",
    [-1, 1].map((s) => ball(0.34, soft("#7a4a26"), [s * 0.84, 0.36, 0.1], [0.5, 1.35, 0.8], [0, 0, s * 0.22])),
    [ball(0.36, soft("#fff1df"), [0, 0.2, 0.72], [1.1, 0.78, 0.8]), ball(0.13, mat(DARK, { roughness: 0.15 }), [0, 0.36, 1], [1.25, 0.85, 0.8]), smile(0.17, 1.02), ball(0.4, soft("#c98a4b"), [0.68, -0.72, -0.25], [1, 0.3, 0.3], [0, 0, 0.85]), mesh(new THREE.TorusGeometry(0.44, 0.07, 20, 60), mat("#e5282f"), [0, -0.2, 0.08], [1, 1, 1], [Math.PI / 2 - 0.2, 0, 0])]),
  cat: () => pet("#8f9bb0", "#ffffff",
    [-1, 1].map((s) => [mesh(new THREE.ConeGeometry(0.32, 0.6, 40), soft("#8f9bb0"), [s * 0.47, 1.1, 0.08], [1, 1, 0.55], [0, 0, -s * 0.26]), mesh(new THREE.ConeGeometry(0.19, 0.4, 40), soft("#f6a5bd"), [s * 0.46, 1.06, 0.2], [1, 1, 0.45], [0, 0, -s * 0.26])]).flat(),
    [ball(0.2, soft("#ffffff"), [-0.13, 0.21, 0.78], [1, 0.8, 0.7]), ball(0.2, soft("#ffffff"), [0.13, 0.21, 0.78], [1, 0.8, 0.7]), ball(0.075, "#f0668f", [0, 0.31, 0.93], [1.3, 0.8, 0.8]), smile(0.19, 0.93),
      [-1, 1].map((s) => [0.09, -0.09].map((t) => rod(0.014, 0.62, "#ffffff", [s * 0.72, 0.22 + t * 0.8, 0.72], [0, s * 0.3, Math.PI / 2 + s * t * 1.6]))).flat(),
      mesh(new THREE.TorusGeometry(0.42, 0.1, 20, 40, Math.PI * 1.1), soft("#8f9bb0"), [0.74, -0.72, -0.2], [1, 1, 1], [0, 0, -1.55])]),
  fish() {
    const fin = "#f05a28";
    const g = group(
      ball(1, mat("#ff8a1f", { roughness: 0.25, clearcoat: 0.8 }), [-0.2, 0, 0], [1.18, 0.82, 0.6]),
      mesh(new THREE.TorusGeometry(0.7, 0.09, 24, 64), "#ffffff", [-0.42, 0, 0], [1, 1.12, 0.82], [0, Math.PI / 2, 0]),
      ball(0.5, fin, [1.12, 0.36, 0], [0.95, 0.5, 0.16], [0, 0, 0.75]), ball(0.5, fin, [1.12, -0.36, 0], [0.95, 0.5, 0.16], [0, 0, -0.75]),
      ball(0.45, fin, [-0.05, 0.86, 0], [1.1, 0.5, 0.16], [0, 0, -0.2]), ball(0.32, fin, [0.12, -0.12, 0.62], [1, 0.55, 0.2], [0.3, -0.3, -0.4]),
      ball(0.2, "#ffffff", [-0.96, 0.2, 0.4]), eye(-1.03, 0.21, 0.55, 0.11),
      mesh(new THREE.TorusGeometry(0.13, 0.026, 12, 24, Math.PI), mat(DARK), [-1.17, -0.17, 0.32], [1, 1, 1], [0, -0.7, Math.PI]),
    );
    g.rotation.set(0.1, 0.32, 0);
    return g;
  },
  bird() {
    const blue = soft("#2fa4ee");
    const g = group(
      ball(0.92, blue, [0, -0.12, 0], [1.08, 0.98, 0.9]), ball(0.66, blue, [-0.42, 0.66, 0.05]), ball(0.62, soft("#eaf7ff"), [-0.44, -0.26, 0.34], [0.9, 0.95, 0.8]),
      ball(0.5, soft("#1579c4"), [0.34, -0.06, 0.74], [1.2, 0.72, 0.3], [0, 0.35, -0.35]), ball(0.5, soft("#1579c4"), [1.12, 0.1, 0], [1.05, 0.26, 0.55], [0, 0, 0.5]),
      mesh(new THREE.ConeGeometry(0.16, 0.42, 40), "#ff8a1f", [-1.12, 0.6, 0.28], [1, 1, 1], [0, -0.5, Math.PI / 2]), eye(-0.72, 0.8, 0.55, 0.11),
      [-0.2, 0.22].map((x) => [rod(0.045, 0.42, "#ff8a1f", [x, -1.12, 0.1]), ball(0.17, "#ff8a1f", [x - 0.05, -1.32, 0.18], [1.2, 0.3, 1])]).flat(),
    );
    g.rotation.set(0.06, 0.18, 0);
    return g;
  },
  flower() {
    const g = group(
      Array.from({ length: 7 }, (_, i) => { const t = (i * Math.PI * 2) / 7; return ball(0.4, soft("#f0569f"), [Math.cos(t) * 0.6, 0.55 + Math.sin(t) * 0.6, 0], [1.05, 0.72, 0.4], [0, 0, t]); }),
      ball(0.34, soft("#fff4e0"), [0, 0.55, 0.16], [1, 1, 0.6]), rod(0.07, 1.5, soft("#2f9a3f"), [0, -0.62, -0.1]),
      ball(0.42, soft("#3fae4a"), [0.4, -0.72, 0], [1, 0.34, 0.2], [0, 0, 0.6]), ball(0.42, soft("#3fae4a"), [-0.4, -0.92, 0], [1, 0.34, 0.2], [0, 0, -0.6]),
    );
    g.rotation.set(-0.08, -0.22, 0);
    return g;
  },
};

/** The open toy box, in two halves: things stand between its back and its front. */
const crate = (half) => {
  const wood = (c) => soft(c);
  const W = 5.2, H = 2.1, D = 1.9, T = 0.16;
  const front = [box(W, H * 0.42, T, 0.07, wood("#d49a5c"), [0, -H * 0.29, D / 2]), box(W + 0.12, 0.2, T + 0.1, 0.08, wood("#e8b67c"), [0, -H * 0.08, D / 2])];
  const back = [
    box(W, H, T, 0.07, wood("#b87c43"), [0, 0, -D / 2]), box(T, H, D, 0.07, wood("#c48a4e"), [-W / 2 + T / 2, 0, 0]), box(T, H, D, 0.07, wood("#c48a4e"), [W / 2 - T / 2, 0, 0]),
    box(W, T, D, 0.05, wood("#9c6636"), [0, -H / 2 + T / 2, 0]), box(W + 0.12, 0.18, T + 0.1, 0.07, wood("#dba768"), [0, H / 2, -D / 2]),
  ];
  const g = group(half === "front" ? front : half === "back" ? back : [...front, ...back]);
  g.rotation.x = 0.3;
  return g;
};

/*
 * Shapes as thick wooden tiles, seen from the front: solid to look at, and
 * still a circle and a square. (A ball and a cube are other words.)
 */
const outline = (Kind, shape, r) => {
  const p = new Kind();
  if (shape === "circle") p.absarc(0, 0, r, 0, Math.PI * 2);
  else if (shape === "triangle") p.moveTo(-r * 1.08, -r * 0.92).lineTo(r * 1.08, -r * 0.92).lineTo(0, r * 0.95).closePath();
  else if (shape === "rectangle") p.moveTo(-r * 1.15, -r * 0.66).lineTo(r * 1.15, -r * 0.66).lineTo(r * 1.15, r * 0.66).lineTo(-r * 1.15, r * 0.66).closePath();
  else p.moveTo(-r, -r).lineTo(r, -r).lineTo(r, r).lineTo(-r, r).closePath();
  return p;
};
const slab = (face, depth, m, at, bevel = 0.09) => mesh(new THREE.ExtrudeGeometry(face, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 8, curveSegments: 96 }), m, at);
export const PAINTS = { red: "#ee2f4d", blue: "#1f95ea", green: "#25b06b", purple: "#8458dd", orange: "#ff8a1f" };
const tile = (shape, paint) => {
  const g = group(slab(outline(THREE.Shape, shape, 0.9), 0.3, mat(PAINTS[paint], { roughness: 0.3, clearcoat: 0.7 })));
  g.rotation.set(0.13, -0.13, 0);
  return g;
};
/** A wooden box with one hole, and a ledge below it where the tiles collect. */
const sorter = (shape, paint) => {
  const W = 1.9, H = 2.2;
  const face = new THREE.Shape();
  const r = 0.35;
  face.moveTo(-W + r, -H).lineTo(W - r, -H).quadraticCurveTo(W, -H, W, -H + r).lineTo(W, H - r).quadraticCurveTo(W, H, W - r, H).lineTo(-W + r, H).quadraticCurveTo(-W, H, -W, H - r).lineTo(-W, -H + r).quadraticCurveTo(-W, -H, -W + r, -H);
  const lid = paint ? mat(PAINTS[paint], { roughness: 0.4 }) : soft("#eab676");
  const hole = outline(THREE.Path, shape, 1.05);
  hole.curves.forEach((c) => { if (c.aX !== undefined) c.aY += 0.72; else { c.v1.y += 0.72; c.v2.y += 0.72; } });
  face.holes.push(hole);
  const g = group(slab(face, 0.5, lid, [0, 0, 0], 0.08), box(W * 1.9, H * 1.9, 0.1, 0.04, soft(paint ? "#3a3f4b" : "#7b4a24"), [0, 0, -0.1]));
  g.rotation.set(0.2, -0.12, 0); // Enough to see into the hole.
  return g;
};

/** Everyday things with a clear shape, seen from the front. */
const alike = {
  plate() {
    const g = group(
      rod(1.15, 0.14, mat("#ffffff", { roughness: 0.2, clearcoat: 0.8 }), [0, 0, 0], [Math.PI / 2, 0, 0], 1.02),
      mesh(new THREE.TorusGeometry(1.06, 0.08, 24, 96), "#2f9be8", [0, 0, 0.06]), mesh(new THREE.TorusGeometry(0.68, 0.025, 16, 96), "#b9d9f2", [0, 0, 0.09]),
    );
    g.rotation.set(0.14, -0.14, 0);
    return g;
  },
  gift() {
    const ribbon = "#ffffff";
    const g = group(box(2, 2, 1, 0.08, mat("#8458dd")), box(0.32, 2.04, 1.04, 0.03, ribbon), box(2.04, 0.32, 1.04, 0.03, ribbon));
    g.rotation.set(0.13, -0.16, 0);
    return g;
  },
  pizza() {
    const face = new THREE.Shape();
    face.moveTo(0, -1.15).lineTo(0.98, 0.72).lineTo(-0.98, 0.72).closePath();
    const g = group(
      slab(face, 0.12, mat("#ffc65c", { roughness: 0.5 }), [0, 0, 0], 0.07), mesh(new THREE.CapsuleGeometry(0.17, 1.95, 16, 40), soft("#c9813c"), [0, 0.84, 0.08], [1, 1, 1], [0, 0, Math.PI / 2]),
      [[-0.4, 0.38], [0.38, 0.3], [0, -0.32]].map(([x, y]) => rod(0.23, 0.08, "#d63a2f", [x, y, 0.22], [Math.PI / 2, 0, 0])),
      [[0.02, 0.52], [-0.12, 0.04], [0.26, -0.1]].map(([x, y]) => ball(0.08, "#3fae4a", [x, y, 0.22], [1.3, 0.7, 0.5], [0, 0, x * 4])),
    );
    g.rotation.set(0.12, -0.12, 0);
    return g;
  },
  door() {
    const g = group(
      box(1.42, 2.4, 0.2, 0.05, soft("#c98a4b")), box(1.2, 2.2, 0.1, 0.04, mat("#2f9be8"), [0, 0, 0.1]),
      box(0.86, 0.72, 0.06, 0.03, mat("#1f7cc4"), [0, 0.54, 0.15]), box(0.86, 0.8, 0.06, 0.03, mat("#1f7cc4"), [0, -0.52, 0.15]), ball(0.09, "#ffffff", [0.46, -0.02, 0.24]),
    );
    g.rotation.set(0.1, -0.16, 0);
    return g;
  },
};
const table = () => {
  const g = group(box(4.6, 0.24, 1.7, 0.1, soft("#dca066"), [0, 1.1, 0]), [[-2, 0.6], [2, 0.6], [-2, -0.6], [2, -0.6]].map(([x, z]) => box(0.24, 2.2, 0.24, 0.08, soft(z > 0 ? "#c48a4e" : "#a56f3a"), [x, 0, z])));
  g.rotation.x = 0.2;
  return g;
};
const shelf = () => {
  const wood = "#dca066";
  const g = group(
    box(4.2, 4.3, 0.12, 0.05, soft("#a97340"), [0, 0, -0.6]), [-2.05, 2.05].map((x) => box(0.2, 4.4, 1.3, 0.08, soft(wood), [x, 0, 0])),
    [-2.1, 0, 2.1].map((y) => box(4.2, 0.2, 1.3, 0.08, soft(wood), [0, y, 0])),
  );
  g.rotation.x = 0.1;
  return g;
};

/*
 * The same thing in three sizes, all drawn in one frame so the difference on
 * screen is the real one. Long things lie down, tall things stand on the floor.
 */
const SIZES = { small: 1.5, middle: 2.5, big: 3.7 };
const FLOOR = -1.85;
const long = {
  pencil(n) {
    const g = group(
      rod(0.3, n - 0.95, mat("#8458dd"), [0.1, 0, 0], [0, 0, Math.PI / 2]), rod(0.31, 0.18, "#cfd6e2", [n / 2 - 0.46, 0, 0], [0, 0, Math.PI / 2]), rod(0.3, 0.3, soft("#f58fb8"), [n / 2 - 0.22, 0, 0], [0, 0, Math.PI / 2]),
      mesh(new THREE.ConeGeometry(0.3, 0.5, 40), soft("#f0cf9c"), [-n / 2 + 0.33, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]), mesh(new THREE.ConeGeometry(0.12, 0.2, 40), DARK, [-n / 2 + 0.17, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]),
    );
    g.rotation.x = 0.2;
    return g;
  },
  snake(n) {
    const end = n / 2 - 0.42;
    const waves = Math.max(1, Math.round(n / 1.2));
    const path = new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => { const t = i / 40; return new THREE.Vector3(-end + t * (n - 0.46), Math.sin(t * waves * Math.PI * 2) * 0.24, 0); }));
    const green = mat("#25b06b", { roughness: 0.35 });
    return group(
      mesh(new THREE.TubeGeometry(path, 160, 0.2, 28), green), ball(0.2, green, path.getPoint(1).toArray()), ball(0.36, green, [-end, 0.06, 0.08], [1.12, 0.9, 0.95]),
      eye(-end - 0.12, 0.18, 0.36, 0.075), eye(-end + 0.16, 0.18, 0.38, 0.075),
    );
  },
  carrot(n) {
    const g = group(
      mesh(new THREE.ConeGeometry(0.42, n - 0.6, 48), mat("#ff8a1f"), [-0.3, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]), ball(0.42, mat("#ff8a1f"), [n / 2 - 0.6, 0, 0], [0.5, 1, 1]),
      [0.45, 0, -0.45].map((t) => ball(0.3, soft("#3fae4a"), [n / 2 - 0.28, t * 0.45, 0], [1, 0.34, 0.34], [0, 0, t])),
    );
    return g;
  },
};
const tall = {
  tree(n) {
    const g = group(rod(0.2, n * 0.5, soft("#9c6636"), [0, FLOOR + n * 0.25, 0], [0, 0, 0], 0.15));
    const crown = soft("#3fae4a");
    const top = FLOOR + n;
    for (let y = FLOOR + n * 0.42 + 0.3; y < top - 0.3; y += 0.5) g.add(ball(0.62, crown, [0, Math.min(y, top - 0.6), 0], [1.08, 0.95, 0.9]));
    g.add(ball(0.5, crown, [0, top - 0.5, 0]));
    return g;
  },
  tower(n) {
    const many = Math.round(n / 0.74);
    const colours = Object.values(PAINTS);
    const g = group(Array.from({ length: many }, (_, i) => box(0.98, 0.7, 0.98, 0.09, mat(colours[i % 5]), [i % 2 ? 0.05 : -0.05, FLOOR + 0.37 + i * 0.73, 0], [0, 0.5, 0])));
    return g;
  },
  flower(n) {
    const y = FLOOR + n - 0.72;
    return group(
      Array.from({ length: 7 }, (_, i) => { const t = (i * Math.PI * 2) / 7; return ball(0.3, soft("#f0569f"), [Math.cos(t) * 0.42, y + Math.sin(t) * 0.42, 0], [1.05, 0.72, 0.4], [0, 0, t]); }),
      ball(0.24, soft("#fff4e0"), [0, y, 0.14], [1, 1, 0.6]), rod(0.07, n - 0.75, soft("#2f9a3f"), [0, FLOOR + (n - 0.75) / 2, -0.1]),
      ball(0.32, soft("#3fae4a"), [0.3, FLOOR + 0.35, 0], [1, 0.34, 0.2], [0, 0, 0.6]), ball(0.32, soft("#3fae4a"), [-0.3, FLOOR + 0.25, 0], [1, 0.34, 0.2], [0, 0, -0.6]),
    );
  },
};
const egg = () => { const g = group(ball(0.95, soft("#e9b98c"), [0, 0, 0], [0.8, 1.05, 0.8])); g.rotation.z = -0.25; return g; };

/** Thick painted numbers, 1 to 10, in the plain shapes a teacher writes. Each stroke is a list of points. */
const arc = (x, y, rx, ry, from, to) => Array.from({ length: 33 }, (_, i) => { const t = ((from + ((to - from) * i) / 32) * Math.PI) / 180; return [x + Math.cos(t) * rx, y + Math.sin(t) * ry]; });
const STROKES = {
  0: [arc(0, 0, 0.6, 1, 90, 450)],
  1: [[[-0.36, 0.66], [0, 1], [0, -1]]],
  2: [[...arc(0, 0.45, 0.56, 0.55, 165, -35), [-0.6, -1], [0.62, -1]]],
  3: [[...arc(-0.05, 0.48, 0.54, 0.52, 150, -85), ...arc(-0.05, -0.48, 0.62, 0.52, 85, -150)]],
  4: [[[0.24, 1], [-0.66, -0.35], [0.68, -0.35]], [[0.3, 0.3], [0.3, -1]]],
  5: [[[0.52, 1], [-0.42, 1], [-0.5, 0.12], ...arc(-0.02, -0.36, 0.62, 0.64, 118, -145)]],
  6: [[[0.36, 1], ...arc(0.1, -0.1, 0.72, 0.95, 125, 180), ...arc(0, -0.42, 0.6, 0.58, 180, 540)]],
  7: [[[-0.58, 1], [0.58, 1], [-0.16, -1]]],
  8: [arc(0, 0.5, 0.48, 0.5, -90, 270), arc(0, -0.5, 0.6, 0.5, 90, 450)],
  9: [[...arc(0, 0.42, 0.58, 0.58, 0, 360), [0.5, -0.3], [0.2, -1]]],
};
const digit = (n, m, x = 0) => STROKES[n].flatMap((points) => points.flatMap(([a, b], i) => {
  const dot = ball(0.21, m, [a + x, b, 0]);
  if (!i) return [dot];
  const [c, d] = points[i - 1];
  return [dot, rod(0.21, Math.hypot(a - c, b - d), m, [(a + c) / 2 + x, (b + d) / 2, 0], [0, 0, Math.atan2(b - d, a - c) - Math.PI / 2])];
}));
const number = (n) => {
  const m = mat(Object.values(PAINTS)[(n + 4) % 5], { roughness: 0.3, clearcoat: 0.7 });
  const g = group(n < 10 ? digit(n, m) : [digit(1, m, -0.72), digit(0, m, 0.52)].flat());
  g.rotation.set(0.1, -0.18, 0);
  return g;
};

/** Things of the day and of the night. */
const starShape = (r) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i += 1) { const a = Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? r * 0.5 : r; s[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } return s.closePath(); };
const tiltBack = (g, x = 0.12, y = -0.2) => { g.rotation.set(x, y, 0); return g; };
const day = {
  sun: () => tiltBack(group(
    ball(0.85, mat("#ff9d1f"), [0, 0, 0], [1, 1, 0.6]), eye(-0.27, 0.12, 0.44, 0.09), eye(0.27, 0.12, 0.44, 0.09), smile(-0.08, 0.52),
    Array.from({ length: 10 }, (_, i) => { const t = (i * Math.PI) / 5; return mesh(new THREE.ConeGeometry(0.17, 0.42, 32), "#ff7a1f", [Math.cos(t) * 1.2, Math.sin(t) * 1.2, 0], [1, 1, 0.7], [0, 0, t - Math.PI / 2]); }))),
  bag: () => tiltBack(group(
    box(1.9, 2.1, 0.8, 0.32, mat("#1f95ea")), box(1.5, 0.85, 0.3, 0.14, mat("#1577c0"), [0, -0.42, 0.45]), box(1.94, 0.75, 0.86, 0.28, mat("#1577c0"), [0, 0.7, 0.02]), box(0.26, 0.42, 0.1, 0.05, "#ffffff", [0, 0.3, 0.5]),
    mesh(new THREE.TorusGeometry(0.3, 0.07, 16, 40, Math.PI), soft("#0f5a94"), [0, 1.04, 0]))),
  kite: () => {
    const face = new THREE.Shape(); face.moveTo(0, 1.25).lineTo(0.85, 0.3).lineTo(0, -1.05).lineTo(-0.85, 0.3).closePath();
    const tail = new THREE.CatmullRomCurve3([[0, -1.05], [0.25, -1.35], [-0.1, -1.65], [0.2, -1.95]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const g = group(slab(face, 0.06, mat("#ee2f4d"), [0, 0, 0], 0.03), box(0.07, 2.3, 0.05, 0.02, "#ffffff", [0, 0.1, 0.12]), box(1.7, 0.07, 0.05, 0.02, "#ffffff", [0, 0.3, 0.12]), mesh(new THREE.TubeGeometry(tail, 60, 0.04, 12), soft("#5b6475")),
      [[0.2, -1.33], [-0.05, -1.65]].map(([x, y]) => [-1, 1].map((s) => ball(0.13, "#1f95ea", [x + s * 0.12, y, 0], [1.2, 0.7, 0.4]))).flat());
    g.rotation.set(0.1, -0.15, -0.3); return g;
  },
};
const night = {
  moon: () => {
    const s = new THREE.Shape(); s.absarc(0, 0, 1.15, Math.PI * 0.32, Math.PI * 1.68, false); s.absarc(0.62, 0, 0.98, -Math.PI * 0.6, Math.PI * 0.6, true);
    const g = group(slab(s, 0.3, mat("#c9d6f5"), [0, 0, 0], 0.1)); return tiltBack(g);
  },
  star: () => tiltBack(group(slab(starShape(1.15), 0.3, mat("#9db8f7"), [0, 0, 0], 0.12), eye(-0.22, 0.1, 0.45, 0.08), eye(0.22, 0.1, 0.45, 0.08), smile(-0.1, 0.45))),
  bed: () => {
    const wood = soft("#c48a4e");
    const g = group(box(0.2, 1.5, 1.6, 0.09, wood, [-1.5, 0.15, 0]), box(0.2, 1, 1.6, 0.09, wood, [1.5, -0.1, 0]), box(3, 0.3, 1.5, 0.08, wood, [0, -0.3, 0]), box(2.8, 0.34, 1.42, 0.14, soft("#ffffff"), [0, -0.02, 0]),
      box(1.85, 0.36, 1.5, 0.15, soft("#8458dd"), [0.45, 0.06, 0]), box(0.62, 0.26, 1.1, 0.12, soft("#d9e6fb"), [-1.02, 0.24, 0]));
    g.rotation.set(0.45, -0.4, 0); return g;
  },
};

/** One thing that changes: eaten, or hatching. */
const RED = "#dc2430", CREAM = "#fff0cf";
const appleProfile = [[0, 0.62], [0.12, 0.66], [0.38, 0.9], [0.78, 0.82], [1.06, 0.4], [1.04, -0.2], [0.78, -0.76], [0.42, -1], [0.16, -0.94], [0, -0.88]];
const stalk = () => [rod(0.05, 0.62, soft("#6d4326"), [0.04, 0.98, 0], [0, 0, -0.14], 0.07), leaf([0.36, 1.12, 0], [0.5, 0, 0.35], 1.25)];
const painted = (geo, colourAt) => {
  const p = geo.attributes.position; const out = [];
  for (let i = 0; i < p.count; i += 1) { const c = new THREE.Color(colourAt(p, i)); out.push(c.r, c.g, c.b); }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(out, 3)); geo.computeVertexNormals();
  return mesh(geo, mat("#ffffff", { vertexColors: true, roughness: 0.3 }));
};
const chick = (at = [0, 0, 0]) => group(ball(0.62, soft("#ffb52e"), at), eye(at[0] - 0.2, at[1] + 0.12, at[2] + 0.53, 0.08), eye(at[0] + 0.2, at[1] + 0.12, at[2] + 0.53, 0.08), mesh(new THREE.ConeGeometry(0.12, 0.26, 32), "#ff7a1f", [at[0], at[1] - 0.06, at[2] + 0.68], [1, 1, 1], [Math.PI / 2, 0, 0]));
const stories = {
  "apple-bitten"() {
    const c = new THREE.Vector3(1.05, 0.12, 0.72), r = 0.74, d = new THREE.Vector3();
    const geo = new THREE.LatheGeometry(new THREE.SplineCurve(appleProfile.map((p) => new THREE.Vector2(...p))).getPoints(260), 300);
    const g = group(painted(geo, (p, i) => {
      d.fromBufferAttribute(p, i).sub(c);
      if (d.length() >= r) return RED;
      d.setLength(r).add(c); p.setXYZ(i, d.x, d.y, d.z);
      return CREAM;
    }), stalk());
    g.rotation.set(0.25, -0.1, 0.06); return g;
  },
  "apple-core"() {
    const geo = new THREE.LatheGeometry(new THREE.SplineCurve([[0, 0.66], [0.3, 0.88], [0.66, 0.78], [0.62, 0.55], [0.28, 0.3], [0.22, 0], [0.28, -0.35], [0.56, -0.66], [0.5, -0.88], [0.2, -0.98], [0, -0.9]].map((p) => new THREE.Vector2(...p))).getPoints(200), 96);
    const g = group(painted(geo, (p, i) => (Math.abs(p.getY(i) + 0.05) > 0.62 ? RED : CREAM)), stalk(), [-0.07, 0.09].map((x) => ball(0.07, "#6d4326", [x, 0.02 + x, 0.24], [0.7, 1.2, 0.5])));
    g.rotation.set(0.2, 0, 0.1); return g;
  },
  "egg-cracked"() {
    const shell = soft("#e9b98c");
    const teeth = Array.from({ length: 12 }, (_, i) => { const t = (i * Math.PI) / 6; return mesh(new THREE.ConeGeometry(0.21, 0.32, 4), shell, [Math.cos(t) * 0.84, 0.1, Math.sin(t) * 0.84], [1, 1, 0.4], [0, -t + Math.PI / 2, 0]); });
    const cap = mesh(new THREE.SphereGeometry(0.62, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.42), shell, [0.04, 0.68, 0], [1, 0.95, 1], [0, 0, -0.18]);
    const g = group(mesh(new THREE.SphereGeometry(0.9, 64, 32, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), shell, [0, 0, 0], [1, 1.1, 1]), teeth, chick([0, 0.42, 0]), cap);
    g.rotation.x = 0.15; return g;
  },
  chick: () => { const g = group(ball(0.8, soft("#ffb52e"), [0, -0.75, 0], [1.05, 0.9, 1]), chick([0, 0.2, 0.15]), [-1, 1].map((s) => ball(0.34, soft("#f79a1c"), [s * 0.78, -0.7, 0.1], [0.4, 0.8, 0.9], [0, 0, s * 0.35])), [-1, 1].map((s) => ball(0.2, "#ff7a1f", [s * 0.3, -1.45, 0.3], [1, 0.35, 1.4]))); g.rotation.set(0.1, -0.15, 0); return g; },
};

/** `render.mjs` with names: only `explorers.js` pictures named there are drawn, so one new picture takes seconds. */
let drawing = !window.ONLY;
function shot(object, width, height, frame, sky) {
  if (!drawing) return "";
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(width * 2, height * 2);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  const sun = new THREE.DirectionalLight("#ffffff", 2.1);
  sun.position.set(-3, 5, 6);
  scene.add(sun, object);
  object.updateMatrixWorld(true);
  const area = frame ?? new THREE.Box3().setFromObject(object, true);
  const size = area.getSize(new THREE.Vector3());
  const mid = area.getCenter(new THREE.Vector3());
  const k = Math.max(size.x / width, size.y / height) * 1.04;
  const cam = new THREE.OrthographicCamera((-width * k) / 2, (width * k) / 2, (height * k) / 2, (-height * k) / 2, 0.1, 100);
  cam.position.set(mid.x, mid.y, 30);
  renderer.render(scene, cam);
  const out = document.createElement("canvas");
  out.width = width; out.height = height;
  const pen = out.getContext("2d");
  pen.imageSmoothingQuality = "high";
  if (sky) {
    const shade = pen.createLinearGradient(0, 0, 0, height);
    sky.forEach(([at, colour]) => shade.addColorStop(at, colour));
    pen.fillStyle = shade;
    pen.fillRect(0, 0, width, height);
  }
  pen.drawImage(renderer.domElement, 0, 0, width, height);
  renderer.dispose();
  renderer.forceContextLoss();
  return out.toDataURL("image/webp", 0.9);
}

/* ---------- part 2: more numbers, places, shapes, sizes and money ---------- */

/** Wide things stand on one floor; only the width changes. */
const wide = {
  door(n) {
    const w = n * 0.82;
    const g = group(box(w + 0.24, 2.9, 0.2, 0.05, soft("#c98a4b"), [0, 0, 0]), box(w, 2.7, 0.12, 0.04, mat("#2f9be8"), [0, 0, 0.1]), ball(0.11, "#ffffff", [w / 2 - 0.24, -0.05, 0.26]),
      [0.62, -0.68].map((y) => box(w * 0.66, 0.92, 0.06, 0.03, mat("#1f7cc4"), [-0.06, y, 0.16])));
    return g;
  },
  ladder(n) {
    const w = n * 0.8, wood = soft("#dca066");
    return group([-1, 1].map((s) => box(0.2, 3.3, 0.2, 0.07, wood, [(s * w) / 2, 0, 0])), [-1.2, -0.6, 0, 0.6, 1.2].map((y) => rod(0.09, w, soft("#b87c43"), [0, y, 0], [0, 0, Math.PI / 2])));
  },
  sofa(n) {
    const w = n - 0.55, c = soft("#8458dd"), many = Math.max(1, Math.round(w));
    const g = group(box(w + 0.1, 1.5, 0.5, 0.22, c, [0, 0.35, -0.4]), box(w, 0.6, 1.1, 0.16, c, [0, -0.45, 0.1]), [-1, 1].map((s) => box(0.34, 1.05, 1.2, 0.16, soft("#6d43c4"), [s * (w / 2 + 0.08), -0.2, 0.1])),
      Array.from({ length: many }, (_, i) => box((w - 0.3) / many - 0.05, 0.28, 0.95, 0.12, soft("#a98aec"), [((i + 0.5) / many - 0.5) * (w - 0.3), -0.08, 0.2])), [-1, 1].map((s) => rod(0.07, 0.3, soft("#9c6636"), [s * (w / 2 - 0.1), -0.85, 0.5])));
    g.rotation.x = 0.2;
    return g;
  },
};
/** Ball, box, can and cone shapes, turned a little so they are clearly not flat. */
const SOLIDS = {
  sphere: (m) => group(ball(1.05, m)),
  cube: (m) => { const g = group(box(1.6, 1.6, 1.6, 0.07, m)); g.rotation.set(0.42, -0.62, 0); return g; },
  cylinder: (m) => { const g = group(rod(0.8, 1.85, m)); g.rotation.set(0.5, 0, 0); return g; },
  cone: (m) => { const g = group(mesh(new THREE.ConeGeometry(0.95, 2, 72), m)); g.rotation.set(0.32, 0, 0); return g; },
};
/** A shape printed on a sheet of paper: as flat as a picture can show. */
const paper = (shape, colour) => {
  const g = group(box(2.5, 2.5, 0.03, 0.01, soft("#ffffff")), mesh(new THREE.ShapeGeometry(outline(THREE.Shape, shape, 0.78), 64), new THREE.MeshBasicMaterial({ color: colour }), [0, 0, 0.03]));
  g.rotation.set(-0.5, 0.35, 0.1);
  return g;
};
const numerals = (text, m) => [...text].flatMap((c, i) => digit(Number(c), m, (i - (text.length - 1) / 2) * 1.45));
const small = (parts, k, at) => { const g = group(parts); g.scale.setScalar(k); g.position.set(...at); return g; };
const more = {
  rabbit: () => pet("#e9dfd6", "#ffffff",
    [-1, 1].map((s) => [ball(0.24, soft("#e9dfd6"), [s * 0.32, 1.5, 0.05], [0.85, 2.6, 0.6], [0, 0, -s * 0.12]), ball(0.13, soft("#f6a5bd"), [s * 0.32, 1.48, 0.17], [0.8, 3.2, 0.5], [0, 0, -s * 0.12])]),
    [ball(0.18, soft("#ffffff"), [-0.12, 0.22, 0.8], [1, 0.8, 0.7]), ball(0.18, soft("#ffffff"), [0.12, 0.22, 0.8], [1, 0.8, 0.7]), ball(0.075, "#f0668f", [0, 0.32, 0.92], [1.3, 0.8, 0.8]), smile(0.19, 0.93)]),
  cloud: () => group([[0, 0, 0.75], [-0.9, -0.15, 0.55], [0.9, -0.12, 0.6], [-0.45, 0.35, 0.6], [0.5, 0.32, 0.55], [-1.4, -0.3, 0.35], [1.45, -0.28, 0.36]].map(([x, y, r]) => ball(r, soft("#eef4fd"), [x, y, 0], [1, 0.85, 0.7]))),
  elephant() {
    const skin = soft("#8f9bb8"), dark = soft("#7683a3");
    const trunk = new THREE.CatmullRomCurve3([[-1.15, 0.35, 0.5], [-1.62, 0, 0.62], [-1.72, -0.6, 0.62], [-1.5, -0.95, 0.62], [-1.85, -1.05, 0.66]].map((a) => new THREE.Vector3(...a)));
    const g = group(ball(1.15, skin, [0.35, 0.1, 0], [1.15, 0.95, 0.85]), ball(0.72, skin, [-0.85, 0.55, 0.2]), ball(0.62, dark, [-0.3, 0.6, 0.62], [0.85, 1.05, 0.2], [0, 0.35, 0]), mesh(new THREE.TubeGeometry(trunk, 60, 0.2, 24), skin), ball(0.2, skin, [-1.85, -1.05, 0.66]),
      [[-0.45, 0.4], [1.1, 0.4], [-0.2, -0.45], [1.3, -0.45]].map(([x, z]) => rod(0.3, 1, z > 0 ? skin : dark, [x, -1, z])), eye(-1.2, 0.72, 0.78, 0.09), rod(0.05, 0.7, dark, [1.75, 0, 0], [0, 0, 0.35]));
    g.rotation.set(0.1, 0.15, 0);
    return g;
  },
  rock() {
    const geo = new THREE.IcosahedronGeometry(1.15, 1); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const k = 1 + 0.12 * Math.sin(x * 4.1 + y * 3) * Math.cos(z * 3.7 + y); p.setXYZ(i, x * k * 1.2, y * k * 0.85, z * k); }
    geo.computeVertexNormals();
    return group(mesh(geo, mat("#8a94a6", { roughness: 0.9, clearcoat: 0, flatShading: true })));
  },
  balloon: () => group(ball(1, mat("#f0569f", { roughness: 0.15, clearcoat: 1 }), [0, 0.4, 0], [0.9, 1.08, 0.9]), mesh(new THREE.ConeGeometry(0.15, 0.2, 24), "#d63f86", [0, -0.72, 0]),
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.8], [0.12, -1.15], [-0.1, -1.5], [0.05, -1.9]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 40, 0.03, 10), soft("#5b6475"))),
  bucket() {
    const c = mat("#ee2f4d", { roughness: 0.3, clearcoat: 0.7 });
    const g = group(lathe([[0, -1], [0.7, -1], [0.74, -0.95], [0.98, 0.85], [1.04, 0.9], [1, 0.96], [0.92, 0.88], [0.68, -0.86], [0, -0.88]], c), mesh(new THREE.TorusGeometry(1, 0.05, 16, 60, Math.PI), soft("#5b6475"), [0, 0.85, 0], [1, 0.75, 1]));
    g.rotation.set(0.38, 0, 0);
    return g;
  },
  bowl() {
    const g = group(lathe([[0, -0.6], [0.45, -0.62], [0.5, -0.5], [0.95, -0.1], [1.25, 0.5], [1.22, 0.56], [1.16, 0.5], [0.86, -0.04], [0.4, -0.4], [0, -0.44]], mat("#25b06b", { roughness: 0.2, clearcoat: 0.8 })));
    g.rotation.set(0.45, 0, 0);
    return g;
  },
  orange: () => tiltBack(group(ball(1.05, mat("#ff8a1f", { roughness: 0.55 })), rod(0.06, 0.14, soft("#4d7a2a"), [0, 1.06, 0]), leaf([0.34, 1.12, 0], [0.4, 0, 0.3], 1.2)), 0.3),
  dice() {
    const dot = (x, y, z) => ball(0.15, DARK, [x, y, z], [Math.abs(x) > 0.8 ? 0.2 : 1, Math.abs(y) > 0.8 ? 0.2 : 1, Math.abs(z) > 0.8 ? 0.2 : 1]);
    const g = group(box(1.7, 1.7, 1.7, 0.2, mat("#ffffff", { roughness: 0.25 })), [[-0.42, 0.42], [0.42, -0.42], [0, 0]].map(([x, y]) => dot(x, y, 0.85)), [[-0.4, -0.4], [0.4, 0.4]].map(([x, z]) => dot(x, 0.85, z)), dot(0.85, 0, 0));
    g.rotation.set(0.42, -0.6, 0);
    return g;
  },
  can() {
    const steel = mat("#cfd6e2", { roughness: 0.2, metalness: 0.5 });
    const g = group(rod(0.8, 1.7, mat("#ee2f4d", { roughness: 0.25 })), rod(0.82, 0.12, steel, [0, 0.88, 0]), rod(0.82, 0.12, steel, [0, -0.88, 0]), rod(0.81, 0.5, "#ffffff", [0, 0, 0]), rod(0.22, 0.03, soft("#98a3b5"), [0, 0.95, 0.2]));
    g.rotation.x = 0.5;
    return g;
  },
  drum() {
    const g = group(rod(1.05, 1.15, mat("#1f95ea")), rod(1.1, 0.16, "#ffffff", [0, 0.56, 0]), rod(1.1, 0.16, "#ffffff", [0, -0.56, 0]), rod(0.98, 0.05, soft("#fff4e0"), [0, 0.65, 0]), [-1, 1].map((s) => [rod(0.05, 1.5, soft("#c48a4e"), [s * 0.4, 1, 0.1], [0, 0, s * 1.1]), ball(0.13, soft("#c48a4e"), [-s * 0.27, 0.72, 0.1])]));
    g.rotation.x = 0.5;
    return g;
  },
  "party-hat"() {
    const g = group(mesh(new THREE.ConeGeometry(0.9, 2, 72), mat("#8458dd")), ball(0.24, soft("#f0569f"), [0, 1.05, 0]), [[0.1, -0.5, 0.68], [-0.4, -0.75, 0.68], [0.55, -0.75, 0.55], [-0.12, 0.1, 0.4], [0.25, 0.3, 0.22]].map(([x, y, z]) => ball(0.12, "#ffffff", [x, y, z], [1, 1, 0.4])), mesh(new THREE.TorusGeometry(0.9, 0.08, 16, 64), "#ffffff", [0, -1, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
    g.rotation.x = 0.28;
    return g;
  },
  "ice-cream"() {
    return tiltBack(group(mesh(new THREE.ConeGeometry(0.68, 1.8, 64), soft("#d99a55"), [0, -0.6, 0], [1, 1, 1], [Math.PI, 0, 0]), ball(0.74, soft("#f7a8c6"), [0, 0.55, 0]), mesh(new THREE.TorusGeometry(0.64, 0.12, 20, 48), soft("#f7a8c6"), [0, 0.3, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), ball(0.15, "#dc2430", [0, 1.36, 0])));
  },
};
/** The left end is down; the page turns it round for the other side. */
const seesaw = () => {
  const g = group(mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.9, 3), soft("#1f95ea"), [0, -0.5, 0], [1, 1, 1], [Math.PI / 2, Math.PI, 0]), box(7.6, 0.2, 1.1, 0.09, soft("#eab676"), [0, 0.12, 0], [0, 0, 0.16]), [-1, 1].map((s) => box(0.14, 0.42, 0.9, 0.06, soft("#c48a4e"), [s * 2.05, 0.4 + s * 0.33, 0], [0, 0, 0.16])));
  g.rotation.x = 0.22;
  return g;
};
/** A tray of ten places, and the counter that goes in one. */
const tray = () => { const g = group(box(5.3, 2.3, 0.2, 0.12, soft("#eab676")), Array.from({ length: 10 }, (_, i) => box(0.92, 0.96, 0.1, 0.1, soft("#fff6e8"), [(i % 5) - 2, i < 5 ? 0.52 : -0.52, 0.08]))); return g; };
const counter = () => tiltBack(group(rod(0.9, 0.3, mat("#ee2f4d", { roughness: 0.25 }), [0, 0, 0], [Math.PI / 2, 0, 0]), rod(0.62, 0.34, mat("#ff6f86"), [0, 0, 0], [Math.PI / 2, 0, 0])));
/** Cubes on top of each other: as many as the number. */
const stack = (n) => { const g = group(Array.from({ length: n }, (_, i) => box(0.9, 0.86, 0.9, 0.09, mat(PAINTS[Object.keys(PAINTS)[i % 5]]), [0, i * 0.9, 0], [0, 0.5, 0]))); g.rotation.x = 0.12; return g; };
/** Play money: a size, a colour and a number. Not a picture of a real note. */
const note = (text, colour) => { const white = mat("#ffffff"); const g = group(box(3.9, 1.85, 0.08, 0.04, soft(colour)), box(3.5, 1.45, 0.1, 0.04, soft("#ffffff")), box(3.36, 1.31, 0.12, 0.04, soft(colour)), small(numerals(text, white), text.length > 3 ? 0.42 : 0.5, [0, 0, 0.14])); g.rotation.set(0.1, -0.12, 0.04); return g; };
const coin = (text, colour, r) => { const metal = mat(colour, { roughness: 0.3, metalness: 0.35 }); const g = group(rod(r, 0.18, metal, [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.TorusGeometry(r * 0.94, 0.06, 16, 80), metal, [0, 0, 0.09]), small(numerals(text, mat(DARK)), text.length > 1 ? 0.34 : 0.42, [0, 0, 0.12])); g.rotation.set(0.14, -0.2, 0); return g; };

const pictures = {};
const widths = {};
const brushes = { mat, soft, mesh, ball, box, rod, lathe, group, eye, smile, slab, tiltBack, pet, leaf, things, more, DARK };
for (const [id, make] of Object.entries(wordModels(brushes))) pictures[id] = shot(make(), 224, 224);
[..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"].forEach((c) => {
  // One colour for all: a child should know a letter by its shape, not as "the blue one".
  const model = letterModel(brushes, c, "#5a46d6");
  // How wide it is, so words can be set from these pictures without gaps.
  const { min, max } = new THREE.Box3().setFromObject(model, true);
  widths[c] = [Math.round(((min.x + max.x) / 2) * 1000) / 1000, Math.round((max.x - min.x) * 1000) / 1000];
  // One size for every letter, so a small one looks small and g hangs below the line.
  const frame = new THREE.Box3(new THREE.Vector3(-1.45, -2.2, -1), new THREE.Vector3(1.45, 1.3, 1));
  pictures[`letter-${c === c.toUpperCase() ? "big" : "small"}-${c.toLowerCase()}`] = shot(model, 160, 192, frame);
});
for (const [id, make] of Object.entries(more)) pictures[id] = shot(make(), 224, 224);
const wideFrame = new THREE.Box3(new THREE.Vector3(-1.95, -1.95, -1), new THREE.Vector3(1.95, 1.95, 1));
for (const [id, make] of Object.entries(wide)) for (const [size, n] of Object.entries(SIZES)) pictures[`${id}-${size}`] = shot(make(n), 256, 256, wideFrame);
for (const [id, make] of Object.entries(SOLIDS)) for (const [paint, colour] of Object.entries(PAINTS)) pictures[`${id}-${paint}`] = shot(make(mat(colour, { roughness: 0.3, clearcoat: 0.7 })), 192, 192);
["circle", "square", "triangle", "rectangle"].forEach((shape, i) => { pictures[`paper-${shape}`] = shot(paper(shape, Object.values(PAINTS)[i]), 192, 192); });
for (let n = 11; n <= 20; n += 1) { const g = group(numerals(String(n), mat(Object.values(PAINTS)[(n - 1) % 5], { roughness: 0.3, clearcoat: 0.7 }))); g.rotation.set(0.1, -0.18, 0); pictures[`number-${n}`] = shot(g, 192, 192); }
const stackFrame = new THREE.Box3(new THREE.Vector3(-0.75, -0.55, -1), new THREE.Vector3(0.75, 4.2, 1));
for (let n = 1; n <= 5; n += 1) pictures[`stack-${n}`] = shot(stack(n), 96, 304, stackFrame);
pictures.tray = shot(tray(), 480, 210);
pictures.counter = shot(counter(), 96, 96);
pictures.seesaw = shot(seesaw(), 560, 180);
for (const [text, colour] of [["100", "#8458dd"], ["500", "#e0375a"], ["1000", "#2467d6"]]) pictures[`note-${text}`] = shot(note(text, colour), 288, 160);
for (const [id, text, colour, r] of [["penny", "1", "#d0794a", 1.05], ["nickel", "5", "#c3cad6", 1.18], ["dime", "10", "#c3cad6", 1], ["quarter", "25", "#c3cad6", 1.35]]) pictures[id] = shot(coin(text, colour, r), 192, 192, new THREE.Box3(new THREE.Vector3(-1.4, -1.4, -1), new THREE.Vector3(1.4, 1.4, 1)));
for (const [id, make] of Object.entries(things)) pictures[id] = shot(make(), 256, 256);
for (const [id, make] of Object.entries(alike)) pictures[id] = shot(make(), 224, 224);
for (const paint of Object.keys(PAINTS)) pictures[`bin-${paint}`] = shot(sorter("circle", paint), 380, 436);
const same = new THREE.Box3(new THREE.Vector3(-1.95, -1.95, -1), new THREE.Vector3(1.95, 1.95, 1));
for (const [id, make] of Object.entries({ ...long, ...tall })) for (const [size, n] of Object.entries(SIZES)) pictures[`${id}-${size}`] = shot(make(n), 256, 256, same);
for (let n = 0; n <= 10; n += 1) pictures[`number-${n}`] = shot(number(n), 192, 192);
for (const [id, make] of Object.entries({ ...day, ...night, ...stories })) pictures[id] = shot(make(), 224, 224);
pictures.egg = shot(egg(), 160, 160);
pictures.table = shot(table(), 640, 380);
pictures.shelf = shot(shelf(), 560, 590);
for (const shape of ["circle", "square", "triangle", "rectangle"]) {
  for (const paint of Object.keys(PAINTS)) pictures[`${shape}-${paint}`] = shot(tile(shape, paint), 192, 192);
  pictures[`hole-${shape}`] = shot(sorter(shape), 380, 436);
}
const whole = crate();
whole.updateMatrixWorld(true);
const frame = new THREE.Box3().setFromObject(whole, true);
for (const half of ["back", "front"]) pictures[`box-${half}`] = shot(crate(half), 720, 344, frame);

const cover = new THREE.Group();
const put = (o, x, y, z, s) => { const g = new THREE.Group(); g.add(o); g.position.set(x, y, z); g.scale.setScalar(s); cover.add(g); };
put(crate(), 0, -0.75, 0, 0.6); put(things.ball(), -0.95, 0.2, 0, 0.5); put(tile("triangle", "green"), 0, 0.3, 0, 0.62); put(things.car(), 1, 0.12, 0, 0.42);
[1, 2, 3].forEach((n, i) => put(number(n), (i - 1) * 1.15, 1.35 + (i === 1 ? 0.12 : 0), 0.5, 0.48));
put(things.dog(), -2.85, -0.3, 1, 0.88); put(things.cat(), 2.85, -0.3, 1, 0.88);
put(tile("circle", "orange"), -3.3, 1.35, 0, 0.42); put(tile("square", "purple"), 3.3, 1.35, 0, 0.42);
pictures.cover = shot(cover, 800, 400, new THREE.Box3(new THREE.Vector3(-4, -1.95, 0), new THREE.Vector3(4, 2, 1)),
  [[0, "#cfeafe"], [0.74, "#eaf6ff"], [0.75, "#b9ecc8"], [1, "#93dcaa"]]);

// Pre-K: a ring stacker, a toy every small child knows.
const stacker = group(
  rod(1.2, 0.3, mat(PAINTS.blue, { roughness: 0.25 }), [0, -1.3, 0], [0, 0, 0], 1.05), rod(0.2, 2.3, soft("#f6ead8"), [0, -0.1, 0]),
  [["purple", 0.86], ["green", 0.7], ["orange", 0.54]].map(([paint, r], i) => mesh(new THREE.TorusGeometry(r, 0.34, 32, 96), mat(PAINTS[paint], { roughness: 0.25, clearcoat: 0.8 }), [0, -0.84 + i * 0.6, 0], [1, 1, 0.95], [Math.PI / 2, 0, 0])),
  ball(0.46, mat(PAINTS.red, { roughness: 0.2, clearcoat: 0.9 }), [0, 1.12, 0]),
);
stacker.rotation.set(0.36, 0, -0.1);
pictures["grade-pre-k"] = shot(stacker, 128, 128);
// Every grade its own picture (`UIGradeIcon`): a school bag for Kindergarten, then a tile with the number.
pictures["grade-k"] = shot(day.bag(), 128, 128);
["red", "blue", "green", "purple", "orange"].forEach((_, i, all) => { for (let n = i + 1; n <= 12; n += all.length) {
  const face = group(numerals(String(n), soft("#ffffff")));
  face.scale.setScalar(n > 9 ? 0.5 : 0.62);
  face.position.z = 0.42;
  pictures[`grade-${n}`] = shot(group(box(2.5, 2.5, 0.6, 0.3, mat(PAINTS[all[i]])), face), 128, 128);
} });
const every = new THREE.Group();
["red", "blue", "green", "purple"].forEach((c, i) => every.add(box(1.15, 1.15, 0.5, 0.2, mat(PAINTS[c]), [(i % 2) * 1.35 - 0.68, 0.68 - Math.floor(i / 2) * 1.35, 0])));
pictures["grade-all"] = shot(every, 128, 128);

// The five colour words, each written in its own colour.
for (const [word, colour] of Object.entries(PAINTS)) for (const c of new Set(word)) {
  pictures[`letter-small-${c}-${word}`] = shot(letterModel(brushes, c, colour), 160, 192, new THREE.Box3(new THREE.Vector3(-1.45, -2.2, -1), new THREE.Vector3(1.45, 1.3, 1)));
}

// Words for Little Ones.
const shelfOf = new THREE.Group();
const stand = (o, x, y, z, s) => { const g = new THREE.Group(); g.add(o); g.position.set(x, y, z); g.scale.setScalar(s); shelfOf.add(g); };
const cast = wordModels(brushes);
["A", "b", "c"].forEach((c, i) => stand(letterModel(brushes, c, [PAINTS.red, PAINTS.blue, PAINTS.green][i]), (i - 1) * 1.25, 1.28, 0.5, 0.5));
stand(cast.read(), 0, -0.92, 1, 0.64); stand(cast.fox(), -2.75, -0.45, 1, 0.86); stand(cast.frog(), 2.7, -0.6, 1, 0.8); stand(things.apple(), -1.45, -1.25, 1, 0.42); stand(things.ball(), 1.4, -1.25, 1, 0.38); stand(cast.bee(), 3.1, 1.2, 1, 0.42);
pictures["cover-words"] = shot(shelfOf, 800, 400, new THREE.Box3(new THREE.Vector3(-4, -1.95, 0), new THREE.Vector3(4, 2, 1)), [[0, "#e6e0ff"], [0.74, "#f5f1ff"], [0.75, "#b9ecc8"], [1, "#93dcaa"]]);

// Art for Little Ones: a rabbit with a pencil, pots of paint and a rainbow.
const studio = new THREE.Group();
const show = (o, x, y, z, s) => { const g = new THREE.Group(); g.add(o); g.position.set(x, y, z); g.scale.setScalar(s); studio.add(g); };
const pot = (c) => group(rod(0.6, 0.9, mat("#ffffff", { roughness: 0.2 }), [0, -0.1, 0]), rod(0.52, 0.12, mat(c, { roughness: 0.15, clearcoat: 1 }), [0, 0.36, 0]), rod(0.62, 0.34, mat(c), [0, -0.1, 0]), ball(0.16, mat(c, { roughness: 0.15 }), [0.5, 0.2, 0.32], [0.7, 1.7, 0.5]));
["#ef4453", "#ff8f3d", "#ffd23f", "#2fbf71", "#2f8fe8", "#8b5cf6"].forEach((c, i) => show(mesh(new THREE.TorusGeometry(2.95 - i * 0.22, 0.125, 20, 90, Math.PI), mat(c)), 0, -0.95, -1.5, 1));
show(more.rabbit(), 0, -0.5, 0.8, 0.95);
["#ef4453", "#ffd23f", "#2f8fe8"].forEach((c, i) => { const o = pot(c); o.rotation.x = 0.55; show(o, [-2.75, -1.65, 1.75][i], -1.15, 1.4, 0.72); });
{ const o = pot("#8b5cf6"); o.rotation.x = 0.55; show(o, 2.85, -1.15, 1.4, 0.72); }
pictures["cover-art"] = shot(studio, 800, 400, new THREE.Box3(new THREE.Vector3(-4, -1.8, 0), new THREE.Vector3(4, 2.2, 1)), [[0, "#cfeaff"], [0.74, "#eef8ff"], [0.75, "#ffd9ea"], [1, "#fbb9d6"]]);

// Kindergarten Math uses the same models as the boards and a crate of fruit.
const market = new THREE.Group();
const display = (object, x, y, z, scale) => {
  const stand = new THREE.Group();
  stand.add(object);
  stand.position.set(x, y, z);
  stand.scale.setScalar(scale);
  market.add(stand);
};
display(more.rabbit(), -2.65, -0.48, 1, 0.94);
display(cast.frog(), 2.64, -0.7, 1, 0.92);
display(crate(), 0, -1.05, 0, 0.64);
for (let i = 0; i < 3; i++) {
  display(things.mango(), (i-1)*1.02, -0.26, 0, 0.48);
  display(number(i+1), (i-1)*1.18, i === 1 ? 1.26 : 1.1, 1, 0.5);
}
pictures["cover-kindergarten"] = shot(market, 800, 400, new THREE.Box3(new THREE.Vector3(-4, -1.95, 0), new THREE.Vector3(4, 2, 1)), [[0, "#ccefff"], [0.74, "#fffae1"], [0.75, "#c5ed9d"], [1, "#94ddac"]]);

// Grade 1 Math: a ten and three ones, under the sum they show.
const tens = new THREE.Group();
const lay = (o, x, y, z, s) => { const g = new THREE.Group(); g.add(o); g.position.set(x, y, z); g.scale.setScalar(s); tens.add(g); };
const unitBlock = (c) => box(0.94, 0.94, 0.94, 0.14, mat(c, { roughness: 0.25, clearcoat: 0.8 }));
// Turned a little, so they read as solid blocks.
const blockAt = (c, x, y) => { const o = unitBlock(c); o.rotation.set(0.32, -0.38, 0); lay(o, x, y, 1, 0.5); };
for (let i = 0; i < 10; i++) blockAt(PAINTS.blue, -1.06 + (i % 5) * 0.44, -1.42 + Math.floor(i / 5) * 0.46);
for (let i = 0; i < 3; i++) blockAt(PAINTS.orange, 1.45, -1.42 + i * 0.46);
lay(group(numerals("10", mat(PAINTS.blue, { roughness: 0.25, clearcoat: 0.8 }))), -0.6, 0.9, 1, 0.5);
for (const size of [[0.62, 0.19], [0.19, 0.62]]) lay(box(...size, 0.19, 0.08, mat(PAINTS.purple)), 0.6, 0.9, 1, 0.9);
lay(group(numerals("3", mat(PAINTS.orange, { roughness: 0.25, clearcoat: 0.8 }))), 1.45, 0.9, 1, 0.5);
lay(cast.fox(), -2.72, -0.5, 1, 0.95); lay(things.cat(), 2.82, -0.45, 1, 0.9);
pictures["cover-grade1"] = shot(tens, 800, 400, new THREE.Box3(new THREE.Vector3(-4, -1.95, 0), new THREE.Vector3(4, 2, 1)), [[0, "#ccefff"], [0.74, "#fffae1"], [0.75, "#c5ed9d"], [1, "#94ddac"]]);

// Grade 2: two rods and a new one, with loose blocks beside them.
drawing = !window.ONLY || window.ONLY.includes("cover-grade2");
if (drawing) {
  const sums = new THREE.Group();
  const put = (o, x, y, s) => { const g = new THREE.Group(); g.add(o); g.position.set(x, y, 1); g.scale.setScalar(s); sums.add(g); };
  const block = (c, x, y) => { const o = unitBlock(c); o.rotation.set(0.28, -0.38, 0); put(o, x, y, 0.32); };
  for (const [x, c] of [[-1.25, PAINTS.blue], [-0.8, PAINTS.purple], [-0.35, PAINTS.green]]) for (let i = 0; i < 10; i++) block(c, x, -1.5 + i * 0.3);
  for (let i = 0; i < 4; i++) block(i < 2 ? PAINTS.blue : PAINTS.purple, 0.45 + (i % 2) * 0.42, -1.5 + Math.floor(i / 2) * 0.4);
  put(group(numerals("34", mat(PAINTS.blue, { roughness: 0.25, clearcoat: 0.8 }))), 0.95, 0.75, 0.62);
  put(cast.fox(), -2.75, -0.5, 0.95); put(things.cat(), 2.75, -0.45, 0.9);
  pictures["cover-grade2"] = shot(sums, 800, 400, new THREE.Box3(new THREE.Vector3(-4, -1.95, 0), new THREE.Vector3(4, 2, 1)), [[0, "#d8d4ff"], [0.74, "#f4f0ff"], [0.75, "#b9e8f5"], [1, "#8fd3ec"]]);
}

// Grade 3: two vans, and the children who go in them.
drawing = !window.ONLY || window.ONLY.includes("cover-grade3");
if (drawing) {
  const trip = new THREE.Group(), drive = cast.van, people = community({ ...brushes, starShape });
  const put = (o, x, y, s) => { const g = new THREE.Group(); g.add(o); g.position.set(x, y, 1); g.scale.setScalar(s); trip.add(g); };
  for (const [x, y] of [[-0.95, -0.85], [0.95, -0.85]]) put(drive(), x, y, 0.62);
  put(group(numerals("20", mat(PAINTS.blue, { roughness: 0.25, clearcoat: 0.8 }))), 0, 0.85, 0.62);
  put(people.boy(), -2.9, -0.65, 0.95); put(people.girl(), 2.9, -0.65, 0.95);
  pictures["cover-grade3"] = shot(trip, 800, 400, new THREE.Box3(new THREE.Vector3(-4, -1.95, 0), new THREE.Vector3(4, 2, 1)), [[0, "#c9e9ff"], [0.74, "#f1faff"], [0.75, "#c8eed2"], [1, "#98dcb4"]]);
}

for (const [name, make] of Object.entries(community({ ...brushes, starShape }))) {
  drawing = !window.ONLY || window.ONLY.includes(name);
  if (!drawing) continue;
  pictures[name] = name === "cover-community" || name === "cover-grade1-community"
    ? shot(make(), 800, 400, new THREE.Box3(new THREE.Vector3(-4, -2, 0), new THREE.Vector3(4, 2, 1)),
      [[0, "#9bdefe"], [0.65, "#fff7df"], [0.66, "#cdf796"], [1, "#76ce96"]])
    : shot(make(), 256, 256);
}

drawing = !window.ONLY;
for (const [name, make] of Object.entries(science({ ...brushes, day, cast }))) {
  pictures[name] = name === "cover-science" || name === "cover-grade1-science"
    ? shot(make(), 800, 400, new THREE.Box3(new THREE.Vector3(-4,-2,0), new THREE.Vector3(4,2,1)),
      [[0, "#95ccff"], [0.71, "#e6fbff"], [0.72, "#a1e4b6"], [1, "#60d1ac"]])
    : shot(make(), 224, 224);
}

for (const [name, make] of Object.entries(english({ ...brushes, letterModel, cast }))) {
  pictures[name] = name === "cover-english" || name === "cover-grade1-english"
    ? shot(make(), 800, 400, new THREE.Box3(new THREE.Vector3(-4, -2, 0), new THREE.Vector3(4, 2, 1)),
      [[0, "#c9c3ff"], [0.71, "#f1efff"], [0.72, "#b9e8f5"], [1, "#8fd3ec"]])
    : shot(make(), 224, 224);
}

for (const [name, make] of Object.entries(explorers({ ...brushes, pet, soft }))) {
  drawing = !window.ONLY || window.ONLY.includes(name);
  if (drawing) pictures[name] = shot(make(), 224, 224);
}

const holder = document.createElement("pre");
holder.id = "out";
holder.textContent = JSON.stringify({ pictures, widths });
document.body.replaceChildren(holder);
