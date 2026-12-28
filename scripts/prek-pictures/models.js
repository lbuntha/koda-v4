/*
 * The Pre-K pictures: simple 3D models, rendered once to small WebP files.
 *
 *   node scripts/prek-pictures/render.mjs
 *
 * A new thing is one entry in `things` here, one in `THINGS`
 * (src/skills/prek-math/internal/questions.ts) and its word in `locales/`.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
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
const group = (...parts) => { const g = new THREE.Group(); g.add(...parts.flat()); return g; };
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

function shot(object, width, height, frame, sky) {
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

const pictures = {};
for (const [id, make] of Object.entries(things)) pictures[id] = shot(make(), 256, 256);
for (const [id, make] of Object.entries(alike)) pictures[id] = shot(make(), 224, 224);
for (const paint of Object.keys(PAINTS)) pictures[`bin-${paint}`] = shot(sorter("circle", paint), 380, 436);
const same = new THREE.Box3(new THREE.Vector3(-1.95, -1.95, -1), new THREE.Vector3(1.95, 1.95, 1));
for (const [id, make] of Object.entries({ ...long, ...tall })) for (const [size, n] of Object.entries(SIZES)) pictures[`${id}-${size}`] = shot(make(n), 256, 256, same);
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
put(crate(), 0, -0.6, 0, 0.62); put(things.ball(), -0.65, 0.55, 0, 0.62); put(things.car(), 0.75, 0.4, 0, 0.5);
put(things.dog(), -2.75, -0.1, 1, 0.92); put(things.cat(), 2.75, -0.1, 1, 0.92);
pictures.cover = shot(cover, 800, 400, new THREE.Box3(new THREE.Vector3(-4, -1.95, 0), new THREE.Vector3(4, 2, 1)),
  [[0, "#cfeafe"], [0.74, "#eaf6ff"], [0.75, "#b9ecc8"], [1, "#93dcaa"]]);

const holder = document.createElement("pre");
holder.id = "out";
holder.textContent = JSON.stringify(pictures);
document.body.replaceChildren(holder);
