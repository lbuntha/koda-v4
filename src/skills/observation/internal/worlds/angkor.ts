import { buildGiant, buildTemple, buildTower, plantPalms, SAND, sand } from "../places/angkorPieces";
import type { LandStyle } from "./land";
import type { Look } from "./scenery";

/** Angkor Wat: a stone road with lotus posts, galleries, libraries, root trees and lotus ponds. */
export const angkor: LandStyle = {
  covers: ["jar", "jar", "stones", "stones", "bush", "thicket"],
  trees: ["leafy", "leafy", "blossom"],
  marks: {
    gallery: { solids: [{ x: 0, z: 0, w: 3.6, d: 1 }], blocks: [{ x: 0, z: 0, w: 3.6, d: 1 }] },
    library: { solids: [{ x: 0, z: 0, w: 3.3, d: 2.1 }], blocks: [{ x: 0, z: 0, w: 3.3, d: 2.1 }], sound: { id: "ding", every: 7 } },
    roots: { solids: [{ x: 0, z: 0, r: 1.4 }], sound: { id: "wind", every: 5 } },
    towers: { solids: [{ x: 0, z: 0, w: 2.3, d: 2.3 }], blocks: [{ x: 0, z: 0, w: 2.3, d: 2.3 }] },
    lotus: { solids: [{ x: 0, z: 0, r: 1.8 }], blocks: [{ x: 0, z: 0, w: 3.2, d: 3.2, color: "#58bcc9" }], sound: { id: "frog", every: 9 } },
  },
  colors: { ground: "#93c66c", path: "#dcc2a4", water: "#58bcc9" },
  air: [{ id: "bird", every: 8 }, { id: "wind", every: 7 }],
};

export const angkorLook: Look = {
  sky: "#c4e6f4",
  fog: "#e2f0ee",
  stones: SAND,
  bridge: { boards: ["#d3b79c", "#c0a184"], rail: "#b89a81" },
  paving: ["#d9c2aa", "#cfb69c", "#e0cbb5"],
  post({ three, add, g }) {
    add(g, new three.BoxGeometry(0.34, 0.5, 0.34), sand(1), 0, 0.25, 0);
    add(g, new three.SphereGeometry(0.19, 12, 9), sand(2), 0, 0.62, 0).scale.y = 1.25;
  },
  marks: {
    gallery({ three, add, g }) {
      const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number) => add(g, new three.BoxGeometry(w, h, d), color, x, y, z);
      box(3.6, 0.3, 1.1, sand(3), 0, 0.15, 0);
      box(3.4, 1.7, 0.5, sand(0), 0, 1.1, -0.08);
      for (let i = 0; i < 3; i++) {
        const at = (i - 1) * 1.05;
        box(0.56, 0.84, 0.05, "#6b564d", at, 1.15, 0.18);
        for (const bar of [-0.16, 0, 0.16]) add(g, new three.CylinderGeometry(0.035, 0.035, 0.84, 6), sand(2), at + bar, 1.15, 0.22);
      }
      for (const at of [-1.58, 1.58]) box(0.26, 1.7, 0.26, sand(2), at, 1.12, 0.36);
      const roof = add(g, new three.CylinderGeometry(0.62, 0.62, 3.7, 12, 1, false, 0, Math.PI), "#a78269", 0, 1.94, 0);
      roof.rotation.z = Math.PI / 2;
      roof.scale.x = 0.75;
      return true;
    },
    library({ three, add, g }) {
      const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number) => add(g, new three.BoxGeometry(w, h, d), color, x, y, z);
      [0, 1].forEach((i) => box(3.3 - i * 0.4, 0.28, 2.1 - i * 0.35, sand(i), 0, 0.14 + i * 0.28, 0));
      box(2.5, 1.5, 1.3, sand(0), 0, 1.3, 0);
      box(0.6, 1.1, 0.06, "#5d4a44", 0, 1.12, 0.67);
      for (const s of [-1, 1]) box(0.24, 1.5, 0.24, sand(2), s * 0.55, 1.3, 0.75);
      const cap = add(g, new three.CylinderGeometry(0.85, 0.85, 2.8, 12, 1, false, 0, Math.PI), "#a78269", 0, 2.05, 0);
      cap.rotation.z = Math.PI / 2;
      cap.scale.x = 0.8;
      return true;
    },
    roots({ three, add, g }) {
      buildGiant(three, add, g, 0, 0);
      for (const [x, y, z, r, c] of [[0, 6.4, 0, 2.1, "#4f9a3f"], [-1.6, 5.8, 0.4, 1.4, "#5aa646"], [1.7, 5.9, 0.2, 1.5, "#3f8a4a"]] as const) add(g, new three.IcosahedronGeometry(r, 1), c, x, y, z);
      return true;
    },
    towers({ three, add, g }) {
      add(g, new three.BoxGeometry(2.3, 0.3, 2.3), sand(3), 0, 0.15, 0);
      add(g, new three.BoxGeometry(1.9, 0.3, 1.9), sand(0), 0, 0.45, 0);
      buildTower(three, add, g, 0, 0, 1.2, 0.6);
      return true;
    },
    lotus({ three, motions, add, random, g }) {
      const { CylinderGeometry, DodecahedronGeometry, Group, SphereGeometry } = three;
      add(g, new CylinderGeometry(1.7, 1.7, 0.06, 26), "#58bcc9", 0, 0.03, 0).castShadow = false;
      for (let i = 0; i < 22; i++) add(g, new DodecahedronGeometry(0.17 + random() * 0.08, 0), sand(i), Math.cos(i * 0.2856) * 1.75, 0.06, Math.sin(i * 0.2856) * 1.75);
      for (const [x, z, blooms] of [[-0.7, 0.3, 1], [0.6, -0.5, 1], [0.35, 0.8, 1], [-0.5, -0.85, 0], [1.1, 0.25, 0]]) {
        add(g, new CylinderGeometry(0.34, 0.34, 0.02, 16, 1, false, 0.3, 5.7), "#4ea35a", x + 0.24, 0.075, z + 0.2);
        if (!blooms) continue;
        const lotus = new Group();
        lotus.position.set(x, 0.06, z);
        for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + ring * 0.39;
          const petal = add(lotus, new SphereGeometry(0.13, 7, 5), ring ? "#ffc2da" : "#ee7fb0", Math.cos(a) * (0.15 - ring * 0.07), 0.16 + ring * 0.05, Math.sin(a) * (0.15 - ring * 0.07));
          petal.scale.set(0.55, 1.35, 0.3);
          petal.rotation.y = Math.PI / 2 - a;
        }
        g.add(lotus);
        motions.add(lotus, { motion: "bob", amount: 0.02, speed: 0.8 }, { phase: x * 3 });
      }
      return false;
    },
  },
  skyline({ three, add, random, g }) {
    buildTemple(three, add, g, 0, -1).scale.setScalar(1.25);
    plantPalms(three, add, g, [-17, -12.5, -9, 9.5, 13, 18].map((x, i) => [x, i % 2, 4.2 + random() * 1.5] as const));
    for (let i = 0; i < 30; i++) {
      const x = (i - 15) * 2.1;
      if (Math.abs(x) > 7.5) add(g, new three.IcosahedronGeometry(1.6 + random(), 1), ["#4f9a3f", "#3f8a4a", "#5aa646"][i % 3], x, 1.2 + random(), random());
    }
  },
};
