import type { InstancedMesh, MeshStandardMaterial, Object3D } from "three";
import type { RoomKit } from "../house/roomKit";
import type { DayPhase } from "../time/clock";

/**
 * Pieces for a calm corner in any room: an armchair, a floor lamp, a bookcase,
 * a plant, a window with rain on the glass, and an open book whose pages turn.
 * Each is drawn in its own frame, front toward +z, from a few simple shapes.
 */

/** Where Koda sits on the armchair, in the chair's own frame (`y` = the seat's height). */
export const ARMCHAIR_SEAT = { x: 0, y: 0.5, z: 0.12 } as const;

export function buildArmchair(kit: RoomKit, colors = { body: "#0f9f7a", cushion: "#34c79d", arm: "#0c8a6a", leg: "#8a5a34" }): Object3D {
  const { three, add, group } = kit;
  const { CapsuleGeometry, CylinderGeometry, SphereGeometry } = three;
  const g = group(0, 0, 0);
  /* A tall round back, a plump seat, two round arms. */
  const back = add(g, new CapsuleGeometry(0.5, 0.72, 6, 20), colors.body, 0, 0.95, -0.36);
  back.scale.set(1.12, 1, 0.42);
  const pad = add(g, new CapsuleGeometry(0.4, 0.6, 6, 18), colors.cushion, 0, 0.98, -0.23);
  pad.scale.set(1.05, 1, 0.3);
  const base = add(g, new CylinderGeometry(0.6, 0.56, 0.3, 28), colors.body, 0, 0.24, 0);
  base.scale.z = 0.86;
  const cushion = add(g, new SphereGeometry(0.52, 24, 14), colors.cushion, 0, 0.4, 0.06);
  cushion.scale.set(1, 0.22, 0.9);
  for (const x of [-0.6, 0.6]) {
    const arm = add(g, new CapsuleGeometry(0.14, 0.56, 6, 14), colors.arm, x, 0.6, -0.02);
    arm.rotation.x = Math.PI / 2;
    add(g, new CapsuleGeometry(0.13, 0.26, 6, 14), colors.arm, x, 0.34, 0.12);
  }
  for (const [x, z] of [[-0.42, 0.34], [0.42, 0.34], [-0.42, -0.34], [0.42, -0.34]] as const) add(g, new CylinderGeometry(0.045, 0.03, 0.12, 8), colors.leg, x, 0.05, z);
  return g;
}

export interface FloorLamp {
  root: Object3D;
  /** 0 = off (daylight) … 1 = fully lit. */
  light(amount: number): void;
}

export function buildFloorLamp(kit: RoomKit, color = "#f472b6"): FloorLamp {
  const { three, add, group } = kit;
  const { CylinderGeometry } = three;
  const g = group(0, 0, 0);
  add(g, new CylinderGeometry(0.2, 0.23, 0.05, 24), "#4c1d95", 0, 0.03, 0);
  add(g, new CylinderGeometry(0.022, 0.022, 1.72, 8), "#4c1d95", 0, 0.88, 0);
  const shade = add(g, new CylinderGeometry(0.17, 0.32, 0.36, 28, 1, true), color, 0, 1.8, 0, { shadow: false });
  /* Its own material: only this shade glows with the lamp. */
  const lit = (shade.material as MeshStandardMaterial).clone();
  lit.side = three.DoubleSide;
  lit.emissive.set("#f9a8d4");
  shade.material = lit;
  const bulb = new three.PointLight("#ffdfe9", 0, 5, 1.6);
  bulb.position.set(0, 1.62, 0.1);
  g.add(bulb);
  const light = (amount: number) => {
    lit.emissiveIntensity = 0.12 + amount * 0.6;
    bulb.intensity = amount * 5;
  };
  light(0);
  return { root: g, light };
}

/** The same "random" numbers each time (0–1), so a room looks the same on every phone. */
const steady = (seed: number) => {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
};

const SPINES = ["#e11d74", "#7c3aed", "#0ea5e9", "#10b981", "#f472b6", "#4f46e5", "#0f766e"] as const;

/** A bookcase `width` wide with `rows` full shelves. The books are one mesh, so a full wall costs one draw. */
export function buildBookcase(kit: RoomKit, { width = 1.3, rows = 4, seed = 7 }: { width?: number; rows?: number; seed?: number } = {}): Object3D {
  const { three, add, group } = kit;
  const { BoxGeometry } = three;
  const g = group(0, 0, 0);
  const ROW = 0.5;
  const height = rows * ROW + 0.14;
  add(g, new BoxGeometry(width, height, 0.04), "#a16f43", 0, height / 2, -0.14, { shadow: false });
  for (const x of [-width / 2, width / 2]) add(g, new BoxGeometry(0.06, height, 0.32), "#c08a55", x, height / 2, 0);
  for (let r = 0; r <= rows; r++) add(g, new BoxGeometry(width + 0.06, 0.05, 0.32), "#c08a55", 0, 0.07 + r * ROW, 0);
  const next = steady(seed);
  const spots: { x: number; y: number; w: number; h: number; lean: number; c: string }[] = [];
  for (let r = 0; r < rows; r++) {
    const end = width / 2 - 0.08;
    for (let x = -width / 2 + 0.07; x < end; ) {
      const w = 0.05 + next() * 0.05;
      if (x + w > end) break;
      const h = 0.27 + next() * 0.13;
      /* Now and then a gap, so the shelf looks used. */
      if (next() > 0.08) spots.push({ x: x + w / 2, y: 0.095 + r * ROW + h / 2, w, h, lean: 0, c: SPINES[Math.floor(next() * SPINES.length)] });
      x += w + 0.008;
    }
  }
  const books: InstancedMesh = new three.InstancedMesh(new BoxGeometry(1, 1, 1), new three.MeshStandardMaterial({ roughness: 0.7 }), spots.length);
  const at = new three.Object3D();
  const color = new three.Color();
  spots.forEach((s, i) => {
    at.position.set(s.x, s.y, 0.02);
    at.scale.set(s.w, s.h, 0.22);
    at.updateMatrix();
    books.setMatrixAt(i, at.matrix);
    books.setColorAt(i, color.set(s.c));
  });
  books.receiveShadow = true;
  g.add(books);
  return g;
}

/** A leafy plant in a pot, its leaves moving a little. */
export function buildPottedPlant(kit: RoomKit, pot = "#a78bfa"): Object3D {
  const { three, add, group, motion, motions } = kit;
  const { CylinderGeometry, SphereGeometry } = three;
  const g = group(0, 0, 0);
  add(g, new CylinderGeometry(0.22, 0.16, 0.34, 22), pot, 0, 0.17, 0);
  add(g, new CylinderGeometry(0.2, 0.2, 0.02, 22), "#6b4226", 0, 0.34, 0, { shadow: false });
  const leaf = new SphereGeometry(0.5, 12, 8);
  for (let i = 0; i < 9; i++) {
    const stem = group(0, 0.34, 0, g);
    stem.rotation.set(0, (i * Math.PI * 2 * 5) / 9, 0);
    const tilt = group(0, 0, 0, stem);
    tilt.rotation.x = i < 3 ? 0.18 : 0.62;
    const long = i < 3 ? 0.72 : 0.56;
    add(tilt, leaf, i % 2 ? "#2fa36b" : "#48bb82", 0, long / 2, 0).scale.set(0.2, long, 0.07);
    if (motion) motions.add(tilt, { motion: "sway", amount: 0.03, speed: 0.5, axis: "z" }, { phase: i });
  }
  return g;
}

/** No yellow: violets, sky blues and indigo, a little greyer than a clear day because it rains. */
const RAIN_SKY: Record<DayPhase, { top: string; low: string; hill: string; glow: number }> = {
  morning: { top: "#c3d3f0", low: "#e4e6fa", hill: "#8fb8a6", glow: 0.7 },
  day: { top: "#b4d5ec", low: "#dcecf6", hill: "#7fb39a", glow: 0.75 },
  evening: { top: "#a78bda", low: "#f0bcdc", hill: "#6d6aa6", glow: 0.6 },
  night: { top: "#1e1b4b", low: "#3a3478", hill: "#232052", glow: 0.45 },
};

/** Seconds for rain to start or stop. */
const RAIN_FADE = 1.5;

export interface RainyWindow {
  root: Object3D;
  /** The sky outside at this time of day. */
  setPhase(phase: DayPhase): void;
  /** Rain outside, or a dry, clear view. It fades between the two. */
  setRaining(on: boolean): void;
  update(dt: number): void;
}

/** An arched window with soft hills outside, rain falling, and drops sliding down the glass. */
export function buildRainyWindow(kit: RoomKit, { width = 1.5, height = 1.3, drops = 46 }: { width?: number; height?: number; drops?: number } = {}): RainyWindow {
  const { three, add, group, motion } = kit;
  const g = group(0, 0, 0);
  const r = width / 2;
  const arch = (inset: number) => {
    const s = new three.Shape();
    const w = r - inset;
    s.moveTo(-w, inset);
    s.lineTo(w, inset);
    s.lineTo(w, height);
    s.absarc(0, height, w, 0, Math.PI, false);
    s.lineTo(-w, inset);
    return s;
  };
  const view = (shape: import("three").Shape, z: number) => {
    const m = new three.Mesh(new three.ShapeGeometry(shape, 24), new three.MeshStandardMaterial({ color: "#000000", emissive: "#ffffff", roughness: 1 }));
    m.position.z = z;
    g.add(m);
    return m.material;
  };
  const sky = view(arch(0), 0.01);
  const low = (() => {
    const s = new three.Shape();
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.lineTo(r, height * 0.62);
    s.quadraticCurveTo(0, height * 0.86, -r, height * 0.55);
    return view(s, 0.014);
  })();
  const hill = (() => {
    const s = new three.Shape();
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.lineTo(r, height * 0.42);
    s.bezierCurveTo(r * 0.4, height * 0.62, -r * 0.2, height * 0.12, -r, height * 0.4);
    return view(s, 0.018);
  })();

  /* Frame: the arch's edge, a cross, a sill. */
  const edge = arch(0);
  edge.holes.push(arch(0.07) as unknown as import("three").Path);
  add(g, new three.ExtrudeGeometry(edge, { depth: 0.09, bevelEnabled: false, curveSegments: 24 }), "#ffffff", 0, 0, 0, { shadow: false });
  add(g, new three.BoxGeometry(0.05, height + r - 0.05, 0.05), "#ffffff", 0, (height + r) / 2, 0.05, { shadow: false });
  add(g, new three.BoxGeometry(width - 0.08, 0.05, 0.05), "#ffffff", 0, height * 0.62, 0.05, { shadow: false });
  add(g, new three.BoxGeometry(width + 0.24, 0.07, 0.26), "#ffffff", 0, 0, 0.1);

  /* Rain: thin streaks falling outside, and slow drops on the glass; one mesh for all of them. */
  const RAIN_OPACITY = 0.55;
  const wet = new three.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: RAIN_OPACITY, depthWrite: false });
  const rain = new three.InstancedMesh(new three.BoxGeometry(1, 1, 0.004), wet, drops);
  rain.name = "window-rain";
  rain.frustumCulled = false;
  g.add(rain);
  const at = new three.Object3D();
  const next = steady(11);
  const list = Array.from({ length: drops }, (_, i) => {
    const onGlass = i % 4 === 0;
    return { x: next() * 2 - 1, t: next(), speed: onGlass ? 0.04 + next() * 0.06 : 0.7 + next() * 0.45, onGlass };
  });
  const draw = () => {
    list.forEach((d, i) => {
      const x = d.x * (r - 0.12);
      const top = height + Math.sqrt(Math.max(0, (r - 0.09) ** 2 - x * x));
      const long = d.onGlass ? 0.035 : 0.13;
      at.position.set(x, top - d.t * (top - 0.12) - long / 2, d.onGlass ? 0.036 : 0.026);
      at.scale.set(d.onGlass ? 0.022 : 0.008, long, 1);
      at.updateMatrix();
      rain.setMatrixAt(i, at.matrix);
    });
    rain.instanceMatrix.needsUpdate = true;
  };
  draw();
  const setPhase = (phase: DayPhase) => {
    const look = RAIN_SKY[phase];
    for (const [material, color] of [[sky, look.top], [low, look.low], [hill, look.hill]] as const) {
      material.emissive.set(color);
      material.emissiveIntensity = look.glow + 0.2;
    }
  };
  setPhase("day");
  /** 0 dry … 1 raining. */
  let raining = 1;
  let amount = 1;
  /** Just opened: the first choice shows at once, with no weather changing. */
  let age = 0;
  const showRain = () => {
    wet.opacity = RAIN_OPACITY * amount;
    rain.visible = amount > 0;
  };
  return {
    root: g,
    setPhase,
    setRaining(on) {
      raining = on ? 1 : 0;
      if (motion && age > 0.5) return;
      amount = raining;
      showRain();
    },
    update(dt) {
      if (!motion) return;
      age += dt;
      if (amount !== raining) {
        amount = raining > amount ? Math.min(1, amount + dt / RAIN_FADE) : Math.max(0, amount - dt / RAIN_FADE);
        showRain();
      }
      if (!rain.visible) return;
      for (const d of list) d.t = (d.t + d.speed * dt) % 1;
      draw();
    },
  };
}

export interface OpenBook {
  root: Object3D;
  /** Turn one page over (at once under reduced motion). False while one is still turning. */
  turn(): boolean;
  /** How far the turning page is, 0–1, or null when none is. */
  turning(): number | null;
  update(dt: number): void;
}

const TURN_SECONDS = 0.95;

/**
 * An open book, its spine along z and its pages facing up (+y); the top of the
 * page is toward +z, so whoever holds it from behind (facing +z) can read it,
 * and a page turns from their right to their left.
 */
export function buildOpenBook(kit: RoomKit, { cover = "#7c3aed", size = 0.3 }: { cover?: string; size?: number } = {}): OpenBook {
  const { three, add, group, motion } = kit;
  const g = group(0, 0, 0);
  const tall = size * 1.3;
  for (const side of [-1, 1]) {
    const half = group(0, 0, 0, g);
    half.rotation.z = side * 0.2;
    add(half, new three.BoxGeometry(size + 0.02, 0.012, tall + 0.03), cover, (side * (size + 0.02)) / 2, 0, 0);
    add(half, new three.BoxGeometry(size, 0.026, tall), "#fffdfb", (side * size) / 2, 0.018, 0, { shadow: false });
    /* A picture on one page, lines of words on both. */
    if (side < 0) add(half, new three.BoxGeometry(size * 0.72, 0.002, tall * 0.4), "#7cc4e8", (side * size) / 2, 0.032, tall * 0.2, { shadow: false });
    for (let i = 0; i < (side < 0 ? 2 : 5); i++) add(half, new three.BoxGeometry(size * (i % 2 ? 0.55 : 0.72), 0.002, 0.014), "#a5a0c4", (side * size) / 2, 0.032, (side < 0 ? -tall * 0.1 : tall * 0.32) - i * tall * 0.15, { shadow: false });
  }
  /* A round picture on the front cover: what the child sees while Koda reads. */
  const front = group(size * 0.52, -0.009, 0, g);
  front.rotation.z = 0.2;
  front.position.y += Math.sin(0.2) * size * 0.52;
  add(front, new three.CylinderGeometry(size * 0.27, size * 0.27, 0.008, 24), "#f9a8d4", 0, 0, 0, { shadow: false });
  add(front, new three.CylinderGeometry(size * 0.15, size * 0.15, 0.014, 5), "#ffffff", 0, 0, 0, { shadow: false });
  const leaf = group(0, 0.03, 0, g);
  const page = add(leaf, new three.PlaneGeometry(size, tall, 6, 1), "#fffdfb", 0, 0, 0, { shadow: false });
  page.geometry.rotateX(-Math.PI / 2);
  page.geometry.translate(-size / 2, 0, 0);
  const paper = (page.material as MeshStandardMaterial).clone();
  paper.side = three.DoubleSide;
  page.material = paper;
  const points = page.geometry.getAttribute("position");
  leaf.visible = false;
  let t: number | null = null;
  return {
    root: g,
    turn() {
      if (t !== null) return false;
      if (motion) t = 0;
      return true;
    },
    turning: () => t,
    update(dt) {
      if (t === null) return;
      t += dt / TURN_SECONDS;
      if (t >= 1) {
        t = null;
        leaf.visible = false;
        return;
      }
      leaf.visible = true;
      const k = t * t * (3 - 2 * t);
      leaf.rotation.z = -0.2 - k * (Math.PI - 0.4);
      /* The page bends as it lifts: its edge trails behind the fold. */
      const bend = Math.sin(k * Math.PI) * 0.35;
      for (let i = 0; i < points.count; i++) points.setY(i, (-bend * points.getX(i) ** 2) / size);
      points.needsUpdate = true;
    },
  };
}
