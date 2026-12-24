import type { CityKit } from "./cityKit";
import { buildParts } from "./buildParts";

/**
 * The middle of the roundabout: a two-level fountain with an open book, and
 * on it a turning world with a tiny Koda City. A pencil, a paintbrush, blocks
 * and a star go round it: everything a child can learn here.
 * The basin keeps its size (1.85 x 1.6): Koda and the neighbours walk round it.
 */
export function cityLandmark(kit: CityKit) {
  const { three, group, add, motion, motions } = kit;
  const { CylinderGeometry, SphereGeometry, TorusGeometry } = three;
  const g = group(0, 0, 0);
  g.name = "city-landmark";
  const p = buildParts(kit, g);
  p.tube("#dfe3f7", 0, 0.32, 0, 5.8, 0.64, 5.8);
  p.tube("#f4f2fb", 0, 0.68, 0, 5.92, 0.12, 5.92);
  p.tube("#dfe3f7", 0, 0.95, 0, 1.5, 1, 1.5);
  p.tube("#f4f2fb", 0, 1.42, 0, 3.1, 0.22, 3.1);
  p.tube("#dfe3f7", 0, 1.8, 0, 0.9, 0.7, 0.9);
  for (const [r, y] of [[2.62, 0.71], [1.4, 1.5]] as const) {
    const water = add(g, new CylinderGeometry(r, r, 0.08, 36), "#7dd3fc", 0, y, 0, { glow: true, shadow: false });
    if (motion) motions.add(water, { motion: "breathe", amount: 0.015, speed: 1.2 });
  }
  /* The open book, lying on the upper basin. */
  for (const s of [-1, 1]) {
    p.box("#6d28d9", s * 0.92, 2.36, 0, 1.9, 0.12, 1.7, { rz: s * 0.24 });
    p.box("#ffffff", s * 0.88, 2.47, 0, 1.72, 0.16, 1.54, { rz: s * 0.24 });
    for (const z of [-0.45, -0.15, 0.15, 0.45]) p.box("#c4b5fd", s * 0.95, 2.58, z, 1.1, 0.03, 0.07, { rz: s * 0.24 });
  }
  p.done();

  /* The world: sea, land, and a little city on top. */
  const world = group(0, 3.95, 0, g);
  world.rotation.z = -0.2;
  const w = buildParts(kit, world);
  w.ball("#4aa8ef", 0, 0, 0, 2.6, 2.6, 2.6);
  const land = (lat: number, lon: number, size: number, color = "#4fb477") => {
    const y = Math.sin(lat) * 1.21, r = Math.cos(lat) * 1.21;
    w.ball(color, Math.sin(lon) * r, y, Math.cos(lon) * r, size, size * 0.8, size);
  };
  for (const [lat, lon, size] of [
    [0.55, 0.1, 0.85], [0.3, 0.42, 0.7], [-0.15, 0.6, 0.62], [-0.45, 0.45, 0.5], [0.5, 1.7, 0.9], [0.25, 2.1, 0.8], [0.6, 2.5, 0.75],
    [-0.35, 2.5, 0.6], [0.4, 3.8, 0.85], [0, 4.1, 0.75], [-0.4, 3.9, 0.62], [0.15, 5.3, 0.55], [-0.6, 5.5, 0.6],
  ] as const) land(lat, lon, size);
  land(1.57, 0, 1.3, "#6cc68a");
  for (const [x, z, h, color] of [[0, 0, 0.95, "#8b5cf6"], [0.27, 0.12, 0.62, "#38bdf8"], [-0.27, 0.1, 0.7, "#f472b6"], [0.08, -0.28, 0.55, "#34d399"], [-0.1, 0.32, 0.42, "#ffffff"]] as const) {
    w.box(color, x, 1.55 + h / 2, z, 0.22, h, 0.22);
    w.hip("#ffffff", x, 1.62 + h, z, 0.28, 0.16, 0.28);
  }
  w.done();
  if (motion) motions.add(world, { motion: "spin", speed: 0.18, axis: "y" });

  /* The ring of learning. */
  const ring = group(0, 3.95, 0, g);
  ring.rotation.x = 0.18;
  add(ring, new TorusGeometry(1.95, 0.04, 6, 60), "#c4b5fd", 0, 0, 0, { glow: true, shadow: false }).rotation.x = Math.PI / 2;
  const round = group(0, 0, 0, ring);
  const r = buildParts(kit, round);
  const R = 1.95;
  /* A pencil … */
  r.tube("#fb7185", R, 0, 0, 0.24, 0.72, 0.24);
  r.cone("#f3d2ac", R, 0.48, 0, 0.24, 0.26, 0.24);
  r.tube("#c4b5fd", R, -0.4, 0, 0.26, 0.12, 0.26);
  /* … counting blocks … */
  r.box("#38bdf8", 0, -0.14, R, 0.34, 0.34, 0.34);
  r.box("#34d399", 0.05, 0.2, R, 0.34, 0.34, 0.34, { ry: 0.4 });
  /* … a paintbrush … */
  r.tube("#a9713f", -R, -0.12, 0, 0.12, 0.76, 0.12);
  r.tube("#cbd5e1", -R, 0.3, 0, 0.18, 0.14, 0.18);
  r.ball("#ec4899", -R, 0.46, 0, 0.24, 0.36, 0.24);
  /* … and a star. */
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    r.cone("#a78bfa", Math.sin(a) * 0.2, Math.cos(a) * 0.2, -R, 0.24, 0.3, 0.12, { rz: -a });
  }
  r.ball("#a78bfa", 0, 0, -R, 0.32, 0.32, 0.14);
  r.done();
  if (motion) motions.add(round, { motion: "spin", speed: -0.3, axis: "y" });

  /* Jets of water in the lower basin. */
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const jet = add(g, new SphereGeometry(0.15, 8, 6), "#e0f2fe", Math.cos(a) * 2, 1, Math.sin(a) * 2, { glow: true, shadow: false });
    if (motion) motions.add(jet, { motion: "bob", amount: 0.28, speed: 2.2 }, { phase: i });
  }
}
