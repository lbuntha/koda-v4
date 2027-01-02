import type { LandStyle } from "./land";
import { flower, type Look } from "./scenery";

const ROCK = ["#a3adb1", "#8f9aa0", "#b4bcbf", "#87929a"] as const;

/** The jungle: grey rocks, a waterfall, very old trees, mushrooms and flower hills. */
export const jungle: LandStyle = {
  covers: ["log", "rocks", "stump", "bush", "thicket"],
  trees: ["leafy", "leafy", "birch", "pine"],
  marks: {
    oldtree: { solids: [{ x: 0, z: 0, r: 1.15 }], sound: { id: "wind", every: 6 } },
    falls: { solids: [{ x: 0, z: -0.3, r: 1.7 }], blocks: [{ x: 0, z: -0.2, w: 2.6, d: 2.2, color: "#4cc3d9" }], sound: { id: "falls", every: 2.4 } },
    flowers: { solids: [], sound: { id: "buzz", every: 8 } },
    boulders: { solids: [{ x: -0.7, z: -0.2, r: 1 }, { x: 0.8, z: 0.1, r: 0.85 }], blocks: [{ x: 0, z: 0, w: 3, d: 1.8, color: "#a3adb1" }] },
    mushrooms: { solids: [{ x: -0.9, z: -0.2, r: 0.3 }, { x: 0.3, z: -0.5, r: 0.38 }, { x: 1, z: 0.4, r: 0.25 }] },
  },
  colors: { ground: "#86c464", path: "#dcae80", water: "#4cc3d9" },
  air: [{ id: "bird", every: 9 }, { id: "wind", every: 7 }],
};

export const jungleLook: Look = {
  sky: "#bfe9ee",
  fog: "#cfeee6",
  stones: ROCK,
  bridge: { boards: ["#a87450", "#95623f"], rail: "#c99a78" },
  marks: {
    oldtree({ three, add, random, g }) {
      add(g, new three.CylinderGeometry(0.62, 1.05, 5.2, 11), "#8a5f46", 0, 2.6, 0);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        add(g, new three.ConeGeometry(0.3, 1.7, 6), "#7d5540", Math.cos(a) * 0.95, 0.2, Math.sin(a) * 0.95).rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
      }
      for (const [x, y, z, r, c] of [[0, 6, 0, 2, "#4f9a3f"], [-1.7, 5.3, 0.3, 1.4, "#3f8a4a"], [1.7, 5.4, 0.2, 1.5, "#5aa646"], [0.3, 5.2, 1.3, 1.2, "#6cb854"]] as const) add(g, new three.IcosahedronGeometry(r, 1), c, x, y, z);
      for (let i = 0; i < 6; i++) add(g, new three.CylinderGeometry(0.025, 0.025, 1.5 + random(), 5), "#5dae54", -2 + i * 0.8, 3.7, 1 + random() * 0.5);
      return true;
    },
    falls({ three, motions, add, random, g }) {
      for (let i = 0; i < 15; i++) {
        const row = Math.floor(i / 5);
        const x = ((i % 5) - 2) * 0.72;
        add(g, new three.DodecahedronGeometry(0.62 + random() * 0.18, 0), ROCK[i % 4], x, row < 2 || Math.abs(x) > 0.5 ? 0.35 + row * 0.85 : 2.2, -1.25 - random() * 0.25 - (Math.abs(x) < 0.5 ? 0.25 : 0));
      }
      const pool = add(g, new three.CylinderGeometry(1.25, 1.25, 0.06, 22), "#4cc3d9", 0, 0.03, 0.1);
      pool.castShadow = false;
      for (let i = 0; i < 13; i++) {
        const a = -0.5 + (i / 12) * (Math.PI + 1);
        add(g, new three.DodecahedronGeometry(0.17 + random() * 0.1, 0), ROCK[i % 4], Math.cos(a) * 1.3, 0.06, 0.1 + Math.sin(a) * 1.3);
      }
      for (let i = 0; i < 4; i++) motions.add(add(g, new three.BoxGeometry(0.27, 2.3, 0.14), i % 2 ? "#dff8fc" : "#8fdfec", -0.39 + i * 0.26, 1.1, -0.62 + (i % 2) * 0.05), { motion: "bob", amount: 0.07, speed: 5 + (i % 3) }, { phase: i * 1.3 });
      for (let i = 0; i < 4; i++) motions.add(add(g, new three.SphereGeometry(0.19, 10, 8), "#f2feff", -0.42 + i * 0.28, 0.08, -0.42), { motion: "bob", amount: 0.07, speed: 3 }, { phase: i });
      return true;
    },
    flowers({ three, add, g }) {
      add(g, new three.SphereGeometry(2, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), "#7fbd5d", 0, 0, 0).scale.y = 0.1;
      for (let n = 0; n < 34; n++) {
        const [a, r] = [n * 2.4, 0.33 * Math.sqrt(n)];
        flower({ three, add }, g, Math.cos(a) * r, Math.sin(a) * r, ["#f27aa6", "#ffffff", "#b48af0", "#ef6f5e"][n % 4]);
      }
      return false;
    },
    boulders({ three, add, g }) {
      for (const [x, z, r, c] of [[-0.7, -0.2, 1.1, 1], [0.8, 0.1, 0.9, 0], [0.1, 0.75, 0.42, 2]] as const) {
        add(g, new three.DodecahedronGeometry(r, 0), ROCK[c], x, r * 0.45, z);
        if (r > 0.5) add(g, new three.SphereGeometry(r * 0.72, 10, 6), "#78b552", x, r * 1.1, z).scale.y = 0.35;
      }
      return false;
    },
    mushrooms({ three, add, g }) {
      for (const [x, z, s] of [[-0.9, -0.2, 3.6], [0.3, -0.5, 4.8], [1, 0.4, 2.6], [-0.3, 0.6, 1.5]]) {
        add(g, new three.CylinderGeometry(0.06 * s, 0.08 * s, 0.26 * s, 10), "#fbeee0", x, 0.13 * s, z);
        add(g, new three.SphereGeometry(0.2 * s, 18, 9, 0, Math.PI * 2, 0, 1.6), "#d9483b", x, 0.24 * s, z);
        for (let k = 0; k < 6; k++) add(g, new three.SphereGeometry(0.028 * s, 7, 5), "#ffffff", x + Math.cos(k * 1.05) * 0.13 * s, 0.39 * s, z + Math.sin(k * 1.05) * 0.13 * s);
      }
      return true;
    },
  },
  skyline({ three, add, random, g }) {
    for (let i = 0; i < 15; i++) add(g, new three.ConeGeometry(4 + random() * 2.4, 5 + random() * 3.5, 7), ["#5f9f78", "#6fae86", "#548f70"][i % 3], (i - 7) * 4.6, 2, -2 - random() * 5);
    for (let i = 0; i < 34; i++) add(g, new three.IcosahedronGeometry(1.2 + random() * 0.8, 1), ["#4f9a3f", "#3f8a4a", "#5aa646"][i % 3], (i - 17) * 1.9, 0.8 + random() * 0.9, 1 + random());
  },
};
