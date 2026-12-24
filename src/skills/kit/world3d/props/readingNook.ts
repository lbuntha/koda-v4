import type { InstancedMesh, MeshStandardMaterial, Object3D, Texture } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bake } from "../bake";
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

/** One book, spine to +z, 1 × 1 × 1: its own colour on the cover, pale pages on top, and lines of print on the spine. */
const bookBlock = ({ three }: RoomKit) => {
  const box = (w: number, h: number, d: number, y: number, z: number, shade: number, pages = false) => {
    const part = new three.BoxGeometry(w, h, d);
    part.translate(0, y, z);
    const up = part.attributes.normal;
    const paint = new Float32Array(up.count * 3);
    for (let i = 0; i < up.count; i++) paint.fill(pages && up.getY(i) > 0.5 ? 2.6 : shade, i * 3, i * 3 + 3);
    part.setAttribute("color", new three.BufferAttribute(paint, 3));
    return part;
  };
  return mergeGeometries([
    box(1, 1, 1, 0, 0, 1, true),
    box(1.01, 0.025, 0.02, 0.36, 0.495, 2.4),
    box(1.01, 0.025, 0.02, 0.3, 0.495, 2.4),
    box(0.5, 0.34, 0.02, 0.02, 0.495, 1.9),
    box(1.01, 0.05, 0.02, -0.36, 0.495, 0.6),
  ]);
};

/** A bookcase `width` wide with `rows` full shelves, its uprights making `bays`. The wood is one mesh and the books another, so a whole wall costs two draws. Rows in `clear` stay empty, for a room to fill. */
export function buildBookcase(kit: RoomKit, { width = 1.3, rows = 4, seed = 7, bays = 1, clear = [] }: { width?: number; rows?: number; seed?: number; bays?: number; clear?: readonly number[] } = {}): Object3D {
  const { three, add, group } = kit;
  const { BoxGeometry } = three;
  const g = group(0, 0, 0);
  const ROW = 0.5;
  const height = rows * ROW + 0.14;
  const wood = new three.Group();
  add(wood, new BoxGeometry(width, height, 0.04), "#8f5f39", 0, height / 2, -0.14, { shadow: false });
  const bay = width / bays;
  for (let b = 0; b <= bays; b++) {
    const x = -width / 2 + b * bay;
    add(wood, new BoxGeometry(0.06, height, 0.32), "#b9804d", x, height / 2, 0);
    add(wood, new BoxGeometry(0.085, height - 0.12, 0.02), "#c98f5c", x, height / 2, 0.165);
  }
  for (let r = 0; r <= rows; r++) {
    add(wood, new BoxGeometry(width + 0.06, 0.045, 0.32), "#b9804d", 0, 0.07 + r * ROW, 0);
    add(wood, new BoxGeometry(width + 0.06, 0.055, 0.02), "#c98f5c", 0, 0.068 + r * ROW, 0.165);
  }
  /* A foot and a crown, as on a real one. */
  add(wood, new BoxGeometry(width + 0.12, 0.09, 0.36), "#a16f43", 0, 0.045, 0.01);
  add(wood, new BoxGeometry(width + 0.12, 0.05, 0.37), "#a16f43", 0, height - 0.02, 0.015);
  add(wood, new BoxGeometry(width + 0.18, 0.045, 0.41), "#c98f5c", 0, height + 0.025, 0.02);
  const frame = bake(wood);
  frame.receiveShadow = true;
  g.add(frame);
  const next = steady(seed);
  /* Books as people leave them: sets of one colour, some leaning at the end of a run, some lying in a pile, a gap here and there. */
  const spots: { x: number; y: number; w: number; h: number; d: number; turn: number; c: string }[] = [];
  const pick = () => SPINES[Math.floor(next() * SPINES.length)];
  for (let i = 0; i < rows * bays; i++) {
    const r = Math.floor(i / bays);
    if (clear.includes(r)) continue;
    const from = -width / 2 + (i % bays) * bay;
    const end = from + bay - 0.06;
    const shelf = 0.095 + r * ROW;
    for (let x = from + 0.06; x < end - 0.05; ) {
      const kind = next();
      if (kind < 0.16 && end - x > 0.36) {
        for (let n = 0, y = shelf; n < 3; n++) {
          const thick = 0.045 + next() * 0.025;
          const long = 0.32 - n * 0.03;
          spots.push({ x: x + 0.17 + (next() - 0.5) * 0.02, y: y + thick / 2, w: thick, h: long, d: 0.2, turn: Math.PI / 2, c: pick() });
          y += thick + 0.002;
        }
        x += 0.36;
        continue;
      }
      const set = kind < 0.45;
      const colour = pick();
      const tall = 0.27 + next() * 0.12;
      const thick = 0.04 + next() * 0.035;
      const count = set ? 4 : 2 + Math.floor(next() * 4);
      for (let n = 0; n < count; n++) {
        const w = set ? thick : 0.035 + next() * 0.045;
        const h = set ? tall : 0.26 + next() * 0.14;
        if (x + w > end) { x = end; break; }
        spots.push({ x: x + w / 2, y: shelf + h / 2, w, h, d: 0.19 + next() * 0.05, turn: 0, c: set ? colour : pick() });
        x += w + 0.004;
      }
      if (next() < 0.4 && end - x > 0.17) {
        const h = 0.3;
        spots.push({ x: x + 0.075, y: shelf + 0.158, w: 0.045, h, d: 0.2, turn: 0.24, c: pick() });
        x += 0.16;
      }
      if (next() < 0.25) x += 0.05;
    }
  }
  const books: InstancedMesh = new three.InstancedMesh(bookBlock(kit), new three.MeshStandardMaterial({ roughness: 0.62, vertexColors: true }), spots.length);
  const at = new three.Object3D();
  const color = new three.Color();
  spots.forEach((s, i) => {
    at.position.set(s.x, s.y, 0.13 - s.d / 2);
    at.rotation.z = s.turn;
    at.scale.set(s.w, s.h, s.d);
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
  /** How wide one page is. */
  size: number;
  /** 0 = shut (its front cover toward +x, spine down at 0), 1 = open flat. */
  setOpen(amount: number): void;
  /** The cloth's colour and the picture on the front, or null for a plain one. The picture stays the caller's. */
  setCover(color: string, picture: Texture | null): void;
  /** Turn one page over, or `back` to the one before (at once under reduced motion). False while one is already turning that way; the other way, it swings back. */
  turn(back?: boolean): boolean;
  /** How far the turning page is, 0–1, or null when none is. */
  turning(): number | null;
  /** The last page turned went back: from the reader's left to their right. */
  turnedBack(): boolean;
  update(dt: number): void;
}

const TURN_SECONDS = 0.95;

/**
 * An open book, its spine along z and its pages facing up (+y); the top of the
 * page is toward +z, so whoever holds it from behind (facing +z) can read it,
 * and a page turns from their right to their left (going back, left to right).
 */
export function buildOpenBook(kit: RoomKit, { cover = "#7c3aed", size = 0.3 }: { cover?: string; size?: number } = {}): OpenBook {
  const { three, add, group, motion } = kit;
  const g = group(0, 0, 0);
  const tall = size * 1.3;
  const cloth = new three.MeshStandardMaterial({ color: cover, roughness: 0.62 });
  const halves = [-1, 1].map((side) => {
    const half = group(0, 0, 0, g);
    /* The board, a block of pages with their edges showing, and what is printed on the top one. */
    add(half, new three.BoxGeometry(size + 0.02, 0.012, tall + 0.03), cover, (side * (size + 0.02)) / 2, 0, 0).material = cloth;
    add(half, new three.BoxGeometry(size, 0.026, tall), "#f1eaee", (side * size) / 2, 0.018, 0, { shadow: false });
    add(half, new three.BoxGeometry(size - 0.008, 0.002, tall - 0.006), "#fffdfb", (side * (size - 0.008)) / 2, 0.032, 0, { shadow: false });
    if (side < 0) add(half, new three.BoxGeometry(size * 0.72, 0.002, tall * 0.4), "#7cc4e8", (side * size) / 2, 0.034, tall * 0.2, { shadow: false });
    for (let i = 0; i < (side < 0 ? 2 : 5); i++) add(half, new three.BoxGeometry(size * (i % 2 ? 0.55 : 0.72), 0.002, 0.014), "#a5a0c4", (side * size) / 2, 0.034, (side < 0 ? -tall * 0.1 : tall * 0.32) - i * tall * 0.15, { shadow: false });
    return half;
  });
  const spine = add(g, new three.CylinderGeometry(0.016, 0.016, tall + 0.03, 10), cover, 0, 0.002, 0);
  spine.material = cloth;
  spine.rotation.x = Math.PI / 2;
  /* The front cover: what the child sees while Koda reads. Its picture, or a plain round one. */
  const art = add(halves[1], new three.PlaneGeometry(size - 0.02, tall - 0.01), "#ffffff", size / 2 + 0.008, -0.0075, 0, { shadow: false });
  art.rotation.x = Math.PI / 2;
  const face = new three.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 });
  art.material = face;
  art.visible = false;
  const badge = add(halves[1], new three.CylinderGeometry(size * 0.27, size * 0.27, 0.008, 24), "#f9a8d4", size * 0.52, -0.009, 0, { shadow: false });
  const setOpen = (k: number) => halves.forEach((half, i) => {
    half.rotation.z = (i ? 1 : -1) * (Math.PI / 2 - k * (Math.PI / 2 - 0.2));
    /* Shut, the two blocks of pages lie one on the other. */
    half.position.x = (i ? 1 : -1) * 0.036 * (1 - k);
  });
  setOpen(1);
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
  let backward = false;
  return {
    root: g,
    size,
    setOpen,
    setCover(color, map) {
      cloth.color.set(color);
      face.map = map;
      face.needsUpdate = true;
      art.visible = map !== null;
      badge.visible = map === null;
    },
    turn(back = false) {
      if (t !== null && back === backward) return false;
      if (motion) t = t === null ? 0 : 1 - t;
      backward = back;
      return true;
    },
    turning: () => t,
    turnedBack: () => backward,
    update(dt) {
      if (t === null) return;
      t += dt / TURN_SECONDS;
      if (t >= 1) {
        t = null;
        leaf.visible = false;
        return;
      }
      leaf.visible = true;
      const eased = t * t * (3 - 2 * t);
      const k = backward ? 1 - eased : eased;
      leaf.rotation.z = -0.2 - k * (Math.PI - 0.4);
      /* The page bends as it lifts: its edge trails behind the fold. */
      const bend = Math.sin(k * Math.PI) * (backward ? -0.35 : 0.35);
      for (let i = 0; i < points.count; i++) points.setY(i, (-bend * points.getX(i) ** 2) / size);
      points.needsUpdate = true;
    },
  };
}
