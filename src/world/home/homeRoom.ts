import type { Group, Mesh, Object3D } from "three";
import { createActor } from "../../skills/kit/world3d/avatar/actor";
import { driveAvatar } from "../../skills/kit/world3d/avatar/drive";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import { createDust } from "../../skills/kit/world3d/effects/dust";
import { buildDoor, doorSizeFor } from "../../skills/kit/world3d/props/door";
import { comeOutOfDoor, goThroughDoor, lieOn, sitOn, walkAround, type ActivityEnv, type Bed, type Seat } from "../../skills/kit/world3d/activities/activities";
import { reachable } from "../../skills/kit/world3d/activities/route";
import { createWearables, GLASSES } from "../../skills/kit/world3d/activities/wearables";
import { createIdle } from "../../skills/kit/world3d/activities/idle";
import type { Solid } from "../../skills/kit/world3d/avatar/solids";
import type { Obstacle } from "../../skills/kit/world3d/activities/route";
import { buildStar } from "../../skills/kit/world3d/props/star";
import { buildMango } from "../../skills/kit/world3d/props/mango";
import type { PlaceBuilder, PlaceHandle } from "../../skills/kit/world3d/World3D";
import type { KodaMove } from "../../components/CopyKoda";
import type { MascotState } from "../../lib/kodaFace";
import { spotById, type SpotId } from "./spots";

/**
 * Koda's Home: a warm, small room in 3D. The furniture is the menu: each piece
 * is a spot the child taps (`spot:<id>`), Koda walks over and the page opens
 * that spot's panel. Built only from simple shapes, so it is light on a phone.
 */
export interface HomeHandle extends PlaceHandle {
  /**
   * Koda has stood quietly a while (a random 5–10 seconds): the page may have
   * Koda suggest something to do. Set by the page; called once per quiet spell.
   */
  onQuiet?: () => void;
  /** Koda walks to a spot, then turns back to face the child. */
  walkTo(spot: SpotId): Promise<void>;
  /** Koda's mood from a panel (an activity's right answer, thinking…). */
  pose(state: MascotState): void;
  /** A move from Copy Koda. null = stop. */
  move(move: KodaMove | null): void;
  /** Sit at the desk and study (focus corner), or stand up again. */
  study(on: boolean): void;
  /** Zoom the camera in (factor > 1) or out: the + and − buttons (pinch works by itself). */
  zoom(factor: number): void;
  /** Bedtime: Koda lies down in bed and sleeps, the room goes dark but for the lamp; or wakes and gets up. */
  sleep(on: boolean): void;
  /** Put Koda at a spot at once (the room was rebuilt, e.g. new clothes). */
  standAt(spot: SpotId): void;
  /** Koda walks over by the front door, turns to the child and thinks where to go (the page shows the thought bubble). */
  wonder(): Promise<void>;
  /** Koda walks to the front door, opens it and goes out (then the page goes to Koda City). */
  goOutside(): Promise<void>;
  /** Koda comes in through the front door (back from Koda Town) and walks to the play mat. */
  comeIn(): Promise<void>;
  /** Glide the view to a spot (its panel covers the bottom of the screen), or back to the whole room. */
  look(spot: SpotId | null): void;
}

const WALL_H = 4;
const FLOOR_RIGHT = 2.7;
const FLOOR = { left: -2.7, right: FLOOR_RIGHT, back: -1, front: 4.6 };
const CAMERA = { at: { x: 0, y: 0.85, z: 0.6 }, from: { x: 0, y: 3.6, z: 6.4 } };
/** Studying at the desk: turned a little toward the child, so Koda's face still shows. */
const STUDY_YAW = 0.9;
/** The front door in the right wall, its front facing into the room. */
const DOOR_AT = { x: FLOOR_RIGHT, z: 2.3 };
/** Things Koda walks round, with room for Koda's body. */
const OBSTACLES: Obstacle[] = [
  { x: -2.15, z: 0.1, r: 0.78 }, // wardrobe
  { x: 2.05, z: 0.35, r: 0.72 }, // desk
  { x: 0.75, z: 1.05, r: 0.28 }, // ball
  { x: 2.35, z: -0.65, r: 0.4 }, // plant
  { x: -2.1, z: 1.6, r: 0.95 }, // bed, head end
  { x: -2.1, z: 2.85, r: 0.95 }, // bed, foot end
];
/** The bed under the window: its foot end (on the mattress) faces into the room, the pillow by the wall. */
const BED: Bed = { foot: { x: -2.1, y: 0.5, z: 3.3 }, facing: 0, pillow: 0.12 };
/**
 * What Koda cannot walk through: the furniture's real footprints (the play mat,
 * the ball and the little stool are walked over or sat on). The walls are the
 * floor's edges, given to the actor as its area.
 */
const SOLIDS: Solid[] = [
  { x: -2.15, z: 0.1, w: 0.95, d: 0.62 }, // wardrobe
  { x: 2.05, z: 0.35, w: 1.05, d: 0.62 }, // desk
  { x: 2.35, z: -0.65, r: 0.22 }, // plant
  { x: -2.1, z: 2.25, w: 1.05, d: 2.38 }, // bed (it runs front to back)
];
/** The desk stool: Koda sits here to study, turned to the desk with the face still toward the child. */
const STOOL: Seat = { at: { x: 1.5, y: 0.45, z: 0.9 }, facing: STUDY_YAW };
/** Where the glasses go at bedtime: on the desk, near its front corner, turned a little toward the child. */
const GLASSES_SPOT = { x: 2.2, y: 0.69, z: 0.52 };
/** Where Koda stands to put them down (by the desk, clear of the stool). */
const GLASSES_STAND = { x: 1.75, y: 0, z: 1.15 };

export const buildHomeRoom: PlaceBuilder<HomeHandle> = ({ three, scene, camera, motion, avatar, motions, view }) => {
  const { Group: GroupCtor, Mesh: MeshCtor, MeshStandardMaterial: Standard, BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, TorusGeometry } = three;
  const root = new GroupCtor();
  scene.add(root);
  scene.background = new three.Color("#efe9ff");

  const materials = new Map<string, InstanceType<typeof Standard>>();
  const add = (parent: Object3D, geometry: import("three").BufferGeometry, color: string, x = 0, y = 0, z = 0, opts: { rough?: number; metal?: number; glow?: string; shadow?: boolean } = {}): Mesh => {
    const key = `${color}|${opts.rough ?? 0.78}|${opts.metal ?? 0}|${opts.glow ?? ""}`;
    let material = materials.get(key);
    if (!material) {
      material = new Standard({ color, roughness: opts.rough ?? 0.78, metalness: opts.metal ?? 0, ...(opts.glow ? { emissive: opts.glow, emissiveIntensity: 0.9 } : {}) });
      materials.set(key, material);
    }
    const mesh = new MeshCtor(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.shadow ?? true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const group = (x: number, y: number, z: number, parent: Object3D = root): Group => {
    const g = new GroupCtor();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  /* Light: soft daylight from the window, warm fill, and the desk lamp. */
  const sky = new three.HemisphereLight("#fff8f0", "#c9b8f5", 1.35);
  root.add(sky);
  const sun = new three.DirectionalLight("#fff1dc", 1.9);
  /** The desk lamp's light: brighter at night. */
  let lampBulb: InstanceType<typeof three.PointLight> | undefined;
  /** 0 day … 1 night (Koda asleep): eased in update. */
  let dusk = 0;
  let night = false;
  /** The duvet over a sleeping Koda (built with the bed), and how far it is pulled up. */
  let duvet: Object3D | undefined;
  let tucked = 0;
  const dayColor = new three.Color("#efe9ff");
  const nightColor = new three.Color("#2e2a52");
  sun.position.set(-3.5, 6, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 1, far: 20 });
  sun.shadow.bias = -0.0008;
  sun.shadow.radius = 4;
  root.add(sun);

  /* Floor: warm wooden planks, two tones. */
  const depth = FLOOR.front - FLOOR.back;
  const planks = 9;
  const width = (FLOOR.right - FLOOR.left) / planks;
  for (let i = 0; i < planks; i++) {
    add(root, new BoxGeometry(width - 0.015, 0.08, depth), i % 2 ? "#d9a877" : "#e3b585", FLOOR.left + width * (i + 0.5), -0.04, FLOOR.back + depth / 2, { shadow: false });
  }

  /* Walls: back wall with a lower panel, left wall in sky blue, skirting boards. */
  const back = FLOOR.right - FLOOR.left;
  add(root, new BoxGeometry(back, WALL_H, 0.12), "#e7defd", 0, WALL_H / 2, FLOOR.back - 0.06, { shadow: false });
  add(root, new BoxGeometry(back, 0.9, 0.04), "#d3c4fb", 0, 0.45, FLOOR.back + 0.02, { shadow: false });
  add(root, new BoxGeometry(back, 0.06, 0.06), "#b7a2f3", 0, 0.92, FLOOR.back + 0.04, { shadow: false });
  add(root, new BoxGeometry(0.12, WALL_H, depth), "#dcefff", FLOOR.left - 0.06, WALL_H / 2, FLOOR.back + depth / 2, { shadow: false });
  add(root, new BoxGeometry(0.05, 0.12, depth), "#a5c8ea", FLOOR.left + 0.02, 0.06, FLOOR.back + depth / 2, { shadow: false });
  /* The front door fits this child's Koda, whatever it wears (never taller than the wall allows). */
  const fit = doorSizeFor(three, avatar.root, { width: 0.9, height: 1.88 });
  const DOOR = { width: Math.min(fit.width, 1.6), height: Math.min(fit.height, WALL_H - 0.6) };
  /* Right wall, with a doorway for the front door (and a garden outside it). */
  {
    const gap = { from: DOOR_AT.z - DOOR.width / 2 - 0.1, to: DOOR_AT.z + DOOR.width / 2 + 0.1, top: DOOR.height + 0.1 };
    const piece = (z0: number, z1: number, y0: number, y1: number) =>
      add(root, new BoxGeometry(0.12, y1 - y0, z1 - z0), "#dcf5ea", FLOOR.right + 0.06, (y0 + y1) / 2, (z0 + z1) / 2, { shadow: false });
    piece(FLOOR.back, gap.from, 0, WALL_H);
    piece(gap.to, FLOOR.front, 0, WALL_H);
    piece(gap.from, gap.to, gap.top, WALL_H);
    for (const [z0, z1] of [[FLOOR.back, gap.from], [gap.to, FLOOR.front]] as const) {
      add(root, new BoxGeometry(0.05, 0.12, z1 - z0), "#9fd8bf", FLOOR.right - 0.02, 0.06, (z0 + z1) / 2, { shadow: false });
    }
    const garden = group(FLOOR.right + 1.2, 0, DOOR_AT.z);
    add(garden, new BoxGeometry(0.05, 3, 3), "#bfe6ff", 1.0, 1.5, 0, { glow: "#a5dcff", shadow: false });
    add(garden, new BoxGeometry(2.2, 0.04, 3), "#8cc765", 0, 0.0, 0, { shadow: false });
    for (const [z, r] of [[-0.7, 0.35], [0.8, 0.42]] as const) add(garden, new SphereGeometry(r, 12, 8), "#5aa646", 0.5, r * 0.9, z);
  }

  /* Window on the left wall: sky, frame and curtains that move a little. */
  const pane = group(FLOOR.left + 0.02, 1.6, 0.9);
  add(pane, new BoxGeometry(0.04, 1.0, 1.2), "#bfe6ff", 0.01, 0, 0, { glow: "#a5dcff", shadow: false });
  for (const [y, h, w] of [[0.52, 0.08, 1.3], [-0.52, 0.08, 1.3]] as const) add(pane, new BoxGeometry(0.08, h, w), "#ffffff", 0.03, y, 0);
  for (const z of [-0.62, 0, 0.62]) add(pane, new BoxGeometry(0.08, 1.04, 0.06), "#ffffff", 0.03, 0, z);
  for (const z of [-0.78, 0.78]) {
    const curtain = add(pane, new BoxGeometry(0.05, 1.3, 0.28), "#f9a8c9", 0.09, -0.05, z);
    if (motion) motions.add(curtain, { motion: "sway", amount: 0.025, speed: 0.6, axis: "x" }, { phase: z });
  }

  /* Pictures on the back wall: a small gallery of the child's world. */
  for (const [x, y, c] of [[-1.9, 1.95, "#7dd3fc"], [2.25, 1.95, "#86efac"]] as const) {
    const frame = group(x, y, FLOOR.back + 0.03);
    add(frame, new BoxGeometry(0.5, 0.4, 0.04), "#ffffff", 0, 0, 0, { shadow: false });
    add(frame, new BoxGeometry(0.4, 0.3, 0.02), c, 0, 0, 0.025, { shadow: false });
  }

  /* Party flags and a string of small lights across the back wall. */
  {
    const flags = ["#8b5cf6", "#38bdf8", "#f472b6", "#34d399"];
    const count = 13;
    for (let i = 0; i < count; i++) {
      const x = -2.4 + (4.8 * i) / (count - 1);
      const sag = 0.18 * Math.sin((Math.PI * i) / (count - 1));
      const flag = add(root, new ConeGeometry(0.11, 0.24, 3), flags[i % flags.length], x, 2.72 - sag, FLOOR.back + 0.08, { shadow: false });
      flag.rotation.z = Math.PI;
      if (motion) motions.add(flag, { motion: "sway", amount: 0.06, speed: 0.9 }, { phase: i * 0.7 });
      const bulb = add(root, new SphereGeometry(0.035, 10, 8), i % 2 ? "#f9a8c9" : "#bae6fd", x + 0.2, 2.95 - 0.12 * Math.sin((Math.PI * i) / (count - 1)), FLOOR.back + 0.08, { glow: i % 2 ? "#f472b6" : "#7dd3fc", shadow: false });
      if (motion) motions.add(bulb, { motion: "twinkle", amount: 0.5, speed: 1.2 }, { phase: i * 1.3 });
    }
  }

  const spots = new Map<string, Object3D>();
  const furniture = (id: SpotId) => {
    const spot = spotById(id);
    const g = group(spot.at.x, 0, spot.at.z);
    g.name = `spot:${id}`;
    spots.set(g.name, g);
    return g;
  };

  /* Wardrobe: two doors, round knobs, a cap on top. */
  {
    const g = furniture("wardrobe");
    add(g, new BoxGeometry(0.95, 1.75, 0.62), "#8b6cf0", 0, 0.9, 0);
    add(g, new BoxGeometry(1.02, 0.08, 0.68), "#6d4fd8", 0, 1.81, 0);
    for (const x of [-0.235, 0.235]) {
      add(g, new BoxGeometry(0.44, 1.55, 0.03), "#a28bf6", x, 0.92, 0.32);
      add(g, new SphereGeometry(0.035, 12, 8), "#f9a8c9", x > 0 ? 0.05 : -0.05, 0.95, 0.36);
    }
    for (const x of [-0.38, 0.38]) add(g, new CylinderGeometry(0.04, 0.05, 0.08, 10), "#6d4fd8", x, 0.04, 0.25);
    const cap = group(0.1, 1.9, 0, g);
    add(cap, new SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), "#38bdf8");
    add(cap, new CylinderGeometry(0.2, 0.2, 0.02, 16), "#0284c7", 0.08, 0, 0.05);
    g.rotation.y = Math.PI / 2 - 0.35;
  }

  /* Mirror: an oval glass in a soft frame; it shines when the camera moves. */
  {
    const g = furniture("characters");
    const mirror = group(0, 1.35, 0.05, g);
    mirror.scale.set(1, 1.35, 1);
    add(mirror, new TorusGeometry(0.36, 0.05, 12, 40), "#f472b6", 0, 0, 0.02);
    add(mirror, new CylinderGeometry(0.36, 0.36, 0.02, 40), "#d6efff", 0, 0, 0, { rough: 0.08, metal: 0.6, shadow: false }).rotation.x = Math.PI / 2;
    add(g, new BoxGeometry(0.7, 0.06, 0.3), "#f472b6", 0, 0.62, 0.12);
    add(g, new SphereGeometry(0.06, 12, 8), "#7dd3fc", -0.2, 0.7, 0.14);
    add(g, new CylinderGeometry(0.05, 0.06, 0.12, 12), "#c4b5fd", 0.18, 0.71, 0.14);
  }

  /* Shelf: two boards with the child's things (a star, a mango, books, a plant). */
  {
    const g = furniture("shelf");
    for (const y of [1.0, 1.55]) add(g, new BoxGeometry(1.1, 0.06, 0.3), "#b98252", 0, y, 0.1);
    const star = buildStar(three);
    star.scale.setScalar(0.22);
    star.position.set(-0.3, 1.78, 0.12);
    g.add(star);
    if (motion) motions.add(star, { motion: "spin", speed: 0.5, axis: "y" });
    const mango = buildMango(three, 0.11);
    mango.position.set(0.32, 1.15, 0.12);
    g.add(mango);
    const books = ["#6366f1", "#0ea5e9", "#ec4899", "#10b981"];
    books.forEach((c, i) => add(g, new BoxGeometry(0.07, 0.26 - (i % 2) * 0.04, 0.2), c, -0.4 + i * 0.08, 1.16 - (i % 2) * 0.02, 0.1));
    add(g, new CylinderGeometry(0.08, 0.06, 0.14, 12), "#e07a5f", 0.3, 1.65, 0.1);
    const leaves = add(g, new SphereGeometry(0.13, 12, 8), "#4f9a3f", 0.3, 1.8, 0.1);
    if (motion) motions.add(leaves, { motion: "breathe", amount: 0.04, speed: 0.8 });
  }

  /* Desk: table, stool, open book and a lamp with real light. */
  {
    const g = furniture("focus");
    add(g, new BoxGeometry(1.05, 0.06, 0.62), "#7dd3fc", 0, 0.66, 0);
    for (const [x, z] of [[-0.46, -0.24], [0.46, -0.24], [-0.46, 0.24], [0.46, 0.24]] as const) add(g, new BoxGeometry(0.05, 0.64, 0.05), "#38bdf8", x, 0.32, z);
    add(g, new BoxGeometry(0.38, 0.02, 0.26), "#ffffff", -0.12, 0.7, 0.05).rotation.y = 0.2;
    add(g, new BoxGeometry(0.02, 0.025, 0.26), "#6366f1", -0.12, 0.7, 0.05).rotation.y = 0.2;
    const lamp = group(0.36, 0.69, -0.16, g);
    add(lamp, new CylinderGeometry(0.09, 0.1, 0.03, 16), "#4c1d95");
    add(lamp, new CylinderGeometry(0.012, 0.012, 0.36, 8), "#4c1d95", 0, 0.18, 0);
    add(lamp, new ConeGeometry(0.13, 0.15, 18, 1, true), "#c4b5fd", 0, 0.38, 0.03, { glow: "#8b5cf6" });
    const bulb = new three.PointLight("#ffe7c4", 0.25, 0.9, 2);
    lampBulb = bulb;
    bulb.position.set(0, 0.32, 0.05);
    lamp.add(bulb);
    add(g, new CylinderGeometry(0.22, 0.22, 0.06, 20), "#f472b6", -0.55, 0.42, 0.55);
    add(g, new CylinderGeometry(0.04, 0.04, 0.4, 8), "#db2777", -0.55, 0.2, 0.55);
  }

  /*
   * The bed along the left wall, headboard at the back, foot toward the child:
   * long enough for all of Koda (ears too, about 2.1 tall), so a sleeping Koda
   * lies on it, face up and toward the camera. Built along local x (headboard
   * at -x) and turned so local x runs toward the front.
   */
  {
    const g = furniture("bed");
    g.rotation.y = -Math.PI / 2;
    add(g, new BoxGeometry(2.38, 0.3, 1.05), "#c08a55", 0, 0.2, 0);
    for (const [x, z] of [[-1.13, -0.46], [1.13, -0.46], [-1.13, 0.46], [1.13, 0.46]] as const) add(g, new BoxGeometry(0.1, 0.12, 0.1), "#a16f43", x, 0.06, z);
    add(g, new BoxGeometry(2.3, 0.16, 0.98), "#ffffff", 0, 0.42, 0);
    /* The duvet, folded at the foot while the bed is made. */
    add(g, new BoxGeometry(0.62, 0.09, 1.02), "#8b5cf6", 0.82, 0.545, 0);
    add(g, new BoxGeometry(0.1, 0.095, 1.03), "#c4b5fd", 0.5, 0.548, 0);
    /* A puffy pillow where the head goes (the head rests on it, tipped up a little). */
    const pillow = add(g, new SphereGeometry(1, 20, 12), "#fdf2f8", -0.48, 0.56, 0);
    pillow.scale.set(0.34, 0.1, 0.4);
    /*
     * The duvet over a sleeping Koda, from the foot up to the chest: it grows
     * out of the fold at the foot (scale along the bed), and folds back on waking.
     */
    duvet = group(1.13, 0.5, 0, g);
    /* A soft half-dome over the body, longer than it is wide: feet to chest. */
    add(duvet, new SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), "#8b5cf6", -0.55, 0, 0).scale.set(0.72, 0.81, 0.6);
    /* A rise over the toes (they point up under the covers). */
    add(duvet, new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), "#8b5cf6", -0.2, 0, 0).scale.set(0.26, 1.02, 0.56);
    /* The folded-over top edge, under Koda's chin. */
    const hem = add(duvet, new CylinderGeometry(0.07, 0.07, 1.04, 12), "#c4b5fd", -1.12, 0.3, 0, { shadow: false });
    hem.rotation.x = Math.PI / 2;
    duvet.scale.x = 0.001;
    duvet.visible = false;
    add(g, new BoxGeometry(0.1, 0.85, 1.1), "#a16f43", -1.21, 0.48, 0);
    add(g, new SphereGeometry(0.09, 12, 8), "#f9a8d4", -1.21, 0.95, 0.42);
    add(g, new SphereGeometry(0.09, 12, 8), "#c4b5fd", -1.21, 0.95, -0.42);
  }

  /* Play mat: a round rug with rings, and a ball. */
  {
    const g = furniture("play");
    add(g, new CylinderGeometry(1.05, 1.05, 0.02, 48), "#c4b5fd", 0, 0.01, -0.15, { shadow: false });
    add(g, new TorusGeometry(0.8, 0.035, 8, 48), "#a78bfa", 0, 0.025, -0.15, { shadow: false }).rotation.x = Math.PI / 2;
    add(g, new TorusGeometry(0.45, 0.03, 8, 40), "#f9a8c9", 0, 0.025, -0.15, { shadow: false }).rotation.x = Math.PI / 2;
    const ball = add(g, new SphereGeometry(0.13, 18, 12), "#38bdf8", 0.75, 0.13, -0.5);
    add(ball, new TorusGeometry(0.13, 0.02, 6, 24), "#ffffff");
  }

  /* The front door (the kit's door): tap it to go out to Koda City. */
  const door = buildDoor(three, { width: DOOR.width, height: DOOR.height, color: "#c08a55", frame: "#ffffff", hinge: "left" }, motion);
  door.root.position.set(DOOR_AT.x + 0.04, 0, DOOR_AT.z);
  door.root.rotation.y = -Math.PI / 2;
  root.add(door.root);
  spots.set("door", door.root);
  add(root, new BoxGeometry(0.7, 0.02, 1.0), "#f9a8c9", DOOR_AT.x - 0.4, 0.012, DOOR_AT.z, { shadow: false });

  /* A plant in the corner, so the room feels lived in. */
  {
    const pot = group(2.35, 0, -0.65);
    add(pot, new CylinderGeometry(0.2, 0.15, 0.34, 16), "#e07a5f", 0, 0.17, 0);
    for (const [x, y, z, r] of [[0, 0.55, 0, 0.24], [-0.12, 0.72, 0.05, 0.17], [0.13, 0.7, -0.04, 0.16]] as const) {
      const leaf = add(pot, new SphereGeometry(r, 12, 8), "#5aa64a", x, y, z);
      if (motion) motions.add(leaf, { motion: "sway", amount: 0.04, speed: 0.7 }, { phase: x * 9 });
    }
  }

  camera.position.set(CAMERA.from.x, CAMERA.from.y, CAMERA.from.z);
  camera.lookAt(CAMERA.at.x, CAMERA.at.y, CAMERA.at.z);
  camera.fov = 40;
  camera.updateProjectionMatrix();

  /* Koda. */
  root.add(avatar.root);
  const start = spotById("play").stand;
  const koda = createActor({ x: start.x, y: 0, z: start.z }, 0);
  koda.restFacing(0);
  /* "z" letters for a sleeping Koda. */
  let clock = 0;
  const zzz = [0, 1, 2].map(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#c4b5fd";
      ctx.font = "900 52px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("z", 32, 34);
    }
    const map = new three.CanvasTexture(canvas);
    const sprite = new three.Sprite(new three.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    sprite.visible = false;
    root.add(sprite);
    return sprite;
  });
  const dust = createDust(three, root, "#ead7c0");
  let trip = 0; // goes up on each new walk: an older walk's end does nothing

  const env: ActivityEnv = { actor: koda, motion, space: root, obstacles: OBSTACLES };
  /* Glasses (when the outfit has them) come off on the desk before bed. */
  const wear = createWearables(three, avatar.root, motion);
  /** Anything but bed: glasses left on the desk hop back on. */
  const glassesBack = () => {
    if (wear.isOff(GLASSES)) void wear.putOn(GLASSES);
  };
  koda.solids(SOLIDS, { radius: 0.25, area: FLOOR });
  /** Where a drag on Koda has turned Koda to (null once Koda moves on). */
  let turned: number | null = null;
  /** Koda is at the desk, studying (so "stop studying" has something to stop). */
  let studying = false;
  /* Standing quietly a while: Koda speaks up (see onQuiet). */
  const idle = createIdle();
  const show = (on: boolean) => void (avatar.root.visible = on);
  const go = async (at: { x: number; z: number }) => {
    const mine = ++trip;
    if (!motion) {
      koda.place({ x: at.x, y: 0, z: at.z }, 0);
      return;
    }
    await walkAround(env, { x: at.x, y: 0, z: at.z });
    if (mine === trip) await koda.face(0);
  };

  const handle: HomeHandle = {
    /* Framed for a phone held upright: the room fills the screen; drag to see the sides. */
    frame: 0.95,
    orbit: { target: CAMERA.at, yawLimit: 0.38, minPitch: 0, maxPitch: 0.3, zoom: { min: 0.75, max: 2.2 } },
    pickables: () => spots,
    /* A new outfit while the glasses are on the desk: the new pair waits there too. */
    onBodyChanged: () => wear.bodyChanged(),
    walkTo(id) {
      night = false;
      glassesBack();
      koda.restFacing(0);
      return go(spotById(id).stand);
    },
    pose(state) {
      koda.talk(state === "speaking");
      if (!motion) return;
      if (state === "celebrating") void koda.cheer(1.2);
      else if (state === "thinking") koda.think(1.6);
      else if (state === "listening") void koda.nod();
    },
    move(move) {
      if (!move || !motion) return;
      if (move === "jump") koda.jump();
      else if (move === "wave") void koda.waveHello(1.2);
      else {
        const here = koda.pose();
        void go({ x: here.x + 0.6, z: here.z }).then(() => go(spotById("play").stand));
      }
    },
    zoom: (factor) => view.zoomBy(factor),
    tapGround(spot) {
      /* Walk where the child tapped, round the furniture; a tap on something stops beside it, looking at it. */
      const { at, hit } = reachable(spot, koda.pose(), OBSTACLES, { left: FLOOR.left + 0.35, right: FLOOR.right - 0.35, back: FLOOR.back + 0.35, front: FLOOR.front - 0.6 });
      const mine = ++trip;
      night = false;
      glassesBack();
      studying = false;
      koda.sleep(false);
      koda.restFacing(null);
      turned = null;
      void (async () => {
        if (!motion) {
          koda.place({ x: at.x, y: 0, z: at.z }, hit ? Math.atan2(hit.x - at.x, hit.z - at.z) : koda.pose().yaw);
          return;
        }
        await walkAround(env, { x: at.x, y: 0, z: at.z });
        if (mine !== trip) return;
        if (hit) await koda.lookAt({ x: hit.x, y: 0, z: hit.z });
        else koda.restFacing(0);
      })();
      return true;
    },
    turnKoda(by) {
      const now = koda.pose();
      if (now.sit > 0 || now.lie > 0) return;
      koda.restFacing(null);
      turned = (turned ?? now.yaw) - by;
      void koda.face(turned);
    },
    tapKoda() {
      if (!motion) return;
      /* Asleep, Koda only stirs; seated, a happy face; standing, a happy little jump. */
      const now = koda.pose();
      if (night || now.lie > 0) void koda.nod();
      else {
        if (now.sit === 0) koda.jump();
        void koda.yay();
      }
    },
    sleep(on) {
      /* Waking when Koda is not asleep (a tap sent Koda off already): leave Koda be. */
      if (!on && !night) return;
      const mine = ++trip;
      night = on;
      if (on) {
        koda.restFacing(null);
        void (async () => {
          /* Glasses on? First to the desk: take them off and put them down. */
          if (wear.worn(GLASSES)) {
            if (motion) {
              await walkAround(env, GLASSES_STAND);
              if (mine !== trip) return;
              await koda.lookAt(GLASSES_SPOT);
              if (mine !== trip) return;
            }
            koda.point(true);
            await wear.takeOff(GLASSES, { space: root, at: GLASSES_SPOT, yaw: -0.35 });
            koda.point(false);
            if (mine !== trip) return;
          }
          await lieOn(env, BED, { sleep: true });
          if (mine !== trip) return;
          koda.sleep(true);
        })();
      } else {
        koda.sleep(false);
        /* Sit up, then step clear of the bed, then a happy good-morning. */
        void koda.getUp().then(async () => {
          if (mine !== trip) return;
          const step = trip + 1; // go() starts this trip
          await go(spotById("bed").stand);
          if (step !== trip) return;
          /* Out of bed: a big morning stretch (reach, bend, touch the toes, hop). */
          if (motion) {
            await koda.wakeStretch();
            if (step !== trip) return;
          }
          /* Glasses on the desk: over to get them, and back on. */
          if (wear.isOff(GLASSES)) {
            if (motion) {
              await walkAround(env, GLASSES_STAND);
              if (step !== trip) return;
              await koda.lookAt(GLASSES_SPOT);
              if (step !== trip) return;
            }
            koda.point(true);
            await wear.putOn(GLASSES);
            koda.point(false);
            if (step !== trip) return;
            if (motion) await koda.face(0);
          }
          koda.restFacing(0);
          if (motion) void koda.yay();
        });
      }
    },
    study(on) {
      if (!on && !studying) return;
      studying = on;
      trip += 1;
      night = false;
      glassesBack();
      koda.restFacing(on ? STUDY_YAW : 0);
      if (on) void sitOn(env, STOOL).then(() => motion && koda.think(2.5));
      else void koda.standUp();
    },
    async wonder() {
      const mine = ++trip;
      const by = { x: DOOR_AT.x - 1.15, y: 0, z: DOOR_AT.z - 0.2 };
      koda.restFacing(null);
      /* The view rises above Koda: Koda low on the screen, the thought bubble above. */
      if (motion) view.flyTo({ x: by.x * 0.75, y: camera.aspect < 1 ? 2.9 : 1.8, z: by.z }, 1.05);
      await walkAround(env, by);
      if (mine !== trip) return;
      koda.restFacing(0);
      if (motion) {
        await koda.face(0);
        if (mine === trip) koda.think(2.4);
      }
    },
    async goOutside() {
      trip += 1;
      koda.restFacing(null);
      if (motion) view.flyTo({ x: DOOR_AT.x - 0.9, y: 0.6, z: DOOR_AT.z }, 1.25);
      await goThroughDoor(env, door, { hide: () => show(false) });
    },
    async comeIn() {
      const mine = ++trip;
      koda.restFacing(null);
      if (motion) view.flyTo({ x: DOOR_AT.x - 1.2, y: 0.6, z: DOOR_AT.z }, 1.2);
      const stand = spotById("play").stand;
      await comeOutOfDoor(env, door, { to: { x: stand.x, y: 0, z: stand.z }, show: () => show(true) });
      if (mine !== trip) return;
      view.flyTo(CAMERA.at, 1);
      koda.restFacing(0);
      if (motion) await koda.face(0);
    },
    look(id) {
      if (!motion) return;
      if (!id) return view.flyTo(CAMERA.at, 1);
      /* The bed: aim at the pillow end too, so a sleeping Koda's head stays on screen. */
      const at = id === "bed" ? { x: BED.foot.x + 0.6, z: BED.foot.z - 0.6 } : spotById(id).stand;
      /* Aim below Koda: the panel covers the lower part of the screen, so Koda shows above it. */
      /* Spots near the camera need less zoom, or Koda's head leaves the top of the screen.
         A wide screen already shows the whole room: only turn toward the spot. */
      if (camera.aspect >= 1) view.flyTo({ x: at.x * 0.5, y: 0.55, z: at.z }, 1.05);
      else if (id === "bed") view.flyTo({ x: at.x * 0.9, y: 0.45, z: at.z - 0.3 }, 1.2); // close in on the bed, the floor's edge out of sight
      else view.flyTo({ x: at.x * 0.85, y: 0.15, z: at.z }, 1.3 - 0.22 * at.z);
    },
    standAt(id) {
      trip += 1;
      show(true);
      const at = spotById(id).stand;
      koda.place({ x: at.x, y: 0, z: at.z }, 0);
    },
    update(dt) {
      door.update(dt);
      /* Night falls (or the morning comes) softly. */
      const wantDusk = night ? 1 : 0;
      if (dusk !== wantDusk) {
        dusk = motion ? Math.max(0, Math.min(1, dusk + Math.sign(wantDusk - dusk) * dt / 1.2)) : wantDusk;
        sky.intensity = 1.35 - dusk * 0.95;
        sun.intensity = 1.9 - dusk * 1.75;
        if (lampBulb) lampBulb.intensity = 0.25 + dusk * 1.6;
        (scene.background as InstanceType<typeof three.Color>).copy(dayColor).lerp(nightColor, dusk);
      }
      const pose = koda.step(dt);
      /* Tucked in: the duvet comes up once Koda is lying asleep, and folds away on waking. */
      const wantTuck = pose.asleep ? 1 : 0;
      if (duvet && tucked !== wantTuck) {
        tucked = motion ? Math.max(0, Math.min(1, tucked + Math.sign(wantTuck - tucked) * dt / 0.7)) : wantTuck;
        const ease = tucked * tucked * (3 - 2 * tucked);
        duvet.visible = tucked > 0.01;
        duvet.scale.set(Math.max(0.001, ease), 0.4 + 0.6 * ease, 1);
      }
      /* Zzz: little letters drift up from a sleeping Koda. */
      zzz.forEach((z, i) => {
        const on = pose.asleep && motion;
        z.visible = on;
        if (!on) return;
        const t = (clock + i * 0.9) % 2.7 / 2.7;
        /* From the head (at the pillow end), drifting up and toward the room. */
        z.position.set(pose.x - Math.sin(pose.yaw) * 1.55 + 0.25 + t * 0.3, 1.25 + t * 0.55, pose.z - Math.cos(pose.yaw) * 1.55);
        (z.material as InstanceType<typeof three.SpriteMaterial>).opacity = Math.sin(t * Math.PI);
        z.scale.setScalar(0.14 + t * 0.12);
      });
      clock += dt;
      if (pose.footfall && motion) dust.puff(pose.x, 0.02, pose.z, 0.18);
      dust.update(dt);
      driveAvatar(avatar, pose);
      wear.update(dt);
      /* Quiet: on its feet, not walking, not at the desk or in bed, nothing on the way. */
      const still = !night && !studying && pose.speed < 0.05 && pose.sit === 0 && pose.lie === 0 && pose.y < 0.02 && !wear.isOff(GLASSES);
      if (idle.update(dt, still) && handle.onQuiet) {
        /* A little "hmm…" first, as if Koda just had an idea. */
        if (motion) koda.think(1.2);
        handle.onQuiet();
      }
    },
    dispose() {
      trip += 1;
      wear.dispose();
      show(true);
      dust.dispose();
      root.remove(avatar.root);
      scene.remove(root);
      disposeTree(root);
    },
  };
  return handle;
};
