// node scripts/build-piko.mjs [piko|lime|violet] — all three share the PIKO rig.
import { writeFile } from "node:fs/promises";
import { ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Shape, SphereGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

const paint = (color, glow = false) => new MeshStandardMaterial({
  color, roughness: 0.32, emissive: glow ? color : 0, emissiveIntensity: 0.72,
});
const variants = {
  piko: { shell: "#ffbc19", display: "#46ffdc" },
  lime: { shell: "#99d628", display: "#bbfa34" },
  violet: { shell: "#8581ed", display: "#958bff" },
};
const id = process.argv[2] ?? "piko";
if (!Object.hasOwn(variants, id)) throw new Error("Unknown PIKO variant");
const palette = variants[id];
const casing = paint(palette.shell), navy = paint("#1d3150"), glass = paint("#091931");
const led = paint(palette.display, true), white = paint("#fff7dc"), coral = paint("#ff7766", true);
const gold = paint("#ffce39", true);
function add(parent, name, x, y, z, geometry, material) {
  const part = geometry ? new Mesh(geometry, material) : new Group();
  part.name = name;
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}
const sphere = new SphereGeometry(1, 24, 16);
function oval(parent, name, color, x, y, z, w, h, d) {
  const part = add(parent, name, x, y, z, sphere, color);
  part.scale.set(w, h, d);
  return part;
}
function box(parent, name, color, x, y, z, w, h, d, r) {
  return add(parent, name, x, y, z, new RoundedBoxGeometry(w, h, d, 3, r), color);
}
function star(parent, name, color, x, y, z, radius) {
  const path = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, r = radius * (i % 2 ? 0.53 : 1);
    const px = r * Math.sin(a), py = r * Math.cos(a);
    if (i) path.lineTo(px, py);
    else path.moveTo(px, py);
  }
  path.closePath();
  return add(parent, name, x, y, z, new ExtrudeGeometry(path, {
    depth: 0.012, bevelSize: 0.009, bevelThickness: 0.008, bevelSegments: 3,
  }), color);
}

const root = new Group();
root.name = "Piko";
const head = add(root, "Head", 0, -0.025, 0.018);
const torso = add(root, "Torso", 0, -0.82, 0);
// A broad curved base and a narrow crown with no sharp corners.
function shell(name, color, size, z, depth, bevel) {
  const path = new Shape();
  path.moveTo(0, 0.63);
  path.bezierCurveTo(0.43, 0.63, 0.85, 0.08, 0.85, -0.21);
  path.bezierCurveTo(0.85, -0.55, 0.58, -0.60, 0, -0.60);
  path.bezierCurveTo(-0.58, -0.60, -0.85, -0.55, -0.85, -0.21);
  path.bezierCurveTo(-0.85, 0.08, -0.43, 0.63, 0, 0.63);
  const part = add(head, name, 0, 0, z, new ExtrudeGeometry(path, {
    depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 8,
  }), color);
  part.scale.set(size, size, 1);
}
const original = id === "piko";
const lime = id === "lime";
if (original) {
  shell("Canopy", casing, 1, -0.37, 0.74, 0.19);
  shell("Gasket", navy, 0.925, 0.54, 0.035, 0.062);
  shell("Display", glass, 0.84, 0.61, 0.025, 0.074);
  box(torso, "Suit", casing, 0, -0.47, 0, 1.08, 0.87, 0.84, 0.39);
  oval(torso, "Core", navy, 0, -0.45, 0.395, 0.277, 0.277, 0.075);
  star(torso, "Beacon", led, 0, -0.45, 0.47, 0.19);
} else {
  const ink = paint("#101724");
  box(head, "Shell", casing, 0, 0, 0, 2.02, 1.54, 1.25, 0.35);
  box(head, "Display", ink, 0, 0, 0.52, 1.74, 1.32, 0.34, 0.17);
  box(torso, "Suit", casing, 0, -0.445, 0, 1.15, 0.96, 0.87, 0.28);
  box(torso, "Panel", ink, 0, -0.46, 0.41, 0.82, 0.68, 0.13, 0.065);
  if (lime) {
    for (const [i, color] of ["#ffc333", "#ff65a1", "#898bff", "#19dffa"].entries()) {
      box(torso, "Button" + i, paint(color), i % 2 ? 0.16 : -0.16, i < 2 ? -0.34 : -0.58,
        0.49, i === 0 || i === 3 ? 0.14 : 0.24, 0.13, 0.075, 0.035);
    }
  } else {
    for (let i = -2; i <= 2; i++) {
      box(torso, "Audio" + i, led, i * 0.12, -0.46, 0.49, 0.07, 0.4 - Math.abs(i) * 0.13, 0.055, 0.026);
    }
  }
}

for (const [side, s] of [["L", -1], ["R", 1]]) {
  if (original) {
    oval(head, "Receiver" + side, navy, s * 0.99, -0.17, 0, 0.16, 0.265, 0.28);
    oval(head, "Signal" + side, led, s * 1.102, -0.17, 0, 0.067, 0.174, 0.18);
  }
  const eye = original
    ? add(head, "Eye" + side, s * 0.31, -0.04, 0.719)
    : add(head, "Eye" + side, s * 0.37, 0.04, 0.7);
  if (original) {
    box(eye, "Pixel" + side, led, 0, 0, 0, 0.156, 0.265, 0.066, 0.033);
    oval(head, "Brow" + side, led, s * 0.31, 0.164, 0.714, 0.071, 0.015, 0.012);
    for (const i of [-1, 1]) {
      oval(head, "Freckle" + side + i, coral, s * 0.49 + i * 0.044, -0.224, 0.712, 0.023, 0.05, 0.014).rotation.z = -0.38;
    }
  } else {
    // Switch the whole eye off together when the celebration stars appear.
    const pixel = add(eye, "Pixel" + side, 0, 0, 0);
    oval(pixel, "Iris" + side, led, 0, 0, 0, 0.196, 0.222, 0.026);
    oval(pixel, "Pupil" + side, paint("#060c19"), -s * 0.025, 0.012, 0.025, 0.107, 0.13, 0.018);
    oval(pixel, "Highlight" + side, paint("#ffffff", true), -s * 0.025 + 0.036, 0.066, 0.044, 0.036, 0.04, 0.01);
    oval(head, "Brow" + side, led, s * 0.37, 0.337, 0.706, 0.16, 0.022, 0.018).rotation.z = -s * 0.13;
    if (lime) oval(head, "Cheek" + side, paint("#da648f"), s * 0.62, -0.232, 0.7, 0.104, 0.045, 0.015);
  }
  star(eye, "Spark" + side, gold, 0, 0, 0, 0.17).scale.setScalar(0.001);
  const arm = add(torso, "Arm" + side, s * 0.62, -0.20, 0);
  const glove = add(arm, "Glove" + side, s * 0.207, -0.426, 0.09);
  glove.rotation.z = s * 0.22;
  box(glove, "Mitt" + side, white, 0, 0, 0, 0.36, 0.4, 0.35, 0.16);
  oval(glove, "Thumb" + side, white, -s * 0.144, 0.005, 0.075, 0.089, 0.115, 0.09);
  box(glove, "Cuff" + side, navy, 0, 0.163, 0, 0.367, 0.139, 0.35, 0.06);
  box(glove, "Strip" + side, led, 0, 0.169, 0.175, 0.18, 0.042, 0.022, 0.01);
}
const idea = add(head, "Idea", original ? 0.925 : 1.07, original ? 0.72 : 0.84, 0.38);
oval(idea, "Bulb", gold, 0, 0.035, 0, 0.137, 0.15, 0.137);
box(idea, "Socket", led, 0, -0.116, 0, 0.133, 0.091, 0.12, 0.032);
for (const angle of [-1, 0, 1]) {
  oval(idea, "Ray" + angle, gold, Math.sin(angle) * 0.235, 0.035 + Math.cos(angle) * 0.235, 0, 0.016, 0.042, 0.016).rotation.z = -angle;
}
idea.scale.setScalar(0.001);
// Two flexible LED ribbons share the speech controls of the animal rig.
for (const [name, sign] of [["Mouth", 1], ["Tongue", -1]]) {
  const geometry = new PlaneGeometry(0.30, 0.043, 24, 1);
  const pos = geometry.attributes.position;
  const open = pos.clone();
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getX(i) / 0.15;
    pos.setY(i, pos.getY(i) * Math.sqrt(Math.max(0, 1 - t * t)) + 0.078 * t * t);
    open.setY(i, pos.getY(i) + (sign * 0.071 - 0.012) * (1 - t * t));
  }
  geometry.morphAttributes.position = [open];
  add(head, name, 0, original ? -0.28 : -0.355, (original ? 0.724 : 0.705) + sign * 0.002, geometry, led);
}
// The Three exporter reads its binary buffers via the browser FileReader API.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
root.traverse(part => {
  if (part.isMesh && !part.geometry.index) part.geometry = mergeVertices(part.geometry);
});
const data = await new GLTFExporter().parseAsync(root, { binary: true, trs: true });
await writeFile(new URL(`../src/assets/models/koda-${id}.glb`, import.meta.url), new Uint8Array(data));
