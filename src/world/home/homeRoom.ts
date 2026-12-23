import type { DayPhase } from "../../skills/kit/world3d/time/clock";
import type { Routine } from "../../skills/kit/world3d/brain/routine";
import { walkPace } from "../../skills/kit/world3d/avatar/walk";
import type { Group, Mesh, Object3D } from "three";
import type { ActStep } from "../../skills/kit/world3d/brain/acts";
import { createActor } from "../../skills/kit/world3d/avatar/actor";
import { driveAvatar } from "../../skills/kit/world3d/avatar/drive";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import { createDust } from "../../skills/kit/world3d/effects/dust";
import { buildDoor, doorSizeFor } from "../../skills/kit/world3d/props/door";
import { comeOutOfDoor, goThroughDoor, lieOn, sitOn, walkAround, type ActivityEnv, type Seat } from "../../skills/kit/world3d/activities/activities";
import { reachable } from "../../skills/kit/world3d/activities/route";
import { CAP, createWearables, GLASSES } from "../../skills/kit/world3d/activities/wearables";
import { createIdle } from "../../skills/kit/world3d/activities/idle";
import { PASTIME_QUIET, pastimeMoves, pickPastime, type Pastime, type PastimeTarget } from "../../skills/kit/world3d/activities/pastime";
import type { Solid } from "../../skills/kit/world3d/avatar/solids";
import type { Vec3 } from "../../skills/kit/world3d/physics";
import type { Obstacle } from "../../skills/kit/world3d/activities/route";
import { place, type BuiltPiece, type Layout, type Placed } from "../../skills/kit/world3d/house/furniture";
import { createMover } from "../../skills/kit/world3d/house/mover";
import { createSlotMarks } from "../../skills/kit/world3d/house/marks";
import { createPlacer } from "../../skills/kit/world3d/house/placer";
import { createFloorGrid } from "../../skills/kit/world3d/house/grid";
import { placesFor, slotOf } from "../../skills/kit/world3d/house/furniture";
import { DEFAULT_HOME_LAYOUT, DESK_TOPS, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID, HOME_SLOTS, type HomePiece, type RoomKit } from "./homeFurniture";
import type { PlaceBuilder, PlaceHandle } from "../../skills/kit/world3d/World3D";
import type { DanceMove } from "../../skills/kit/world3d/activities/dance";
import type { MascotState } from "../../lib/kodaFace";
import { spotById, type SpotId } from "./spots";

/**
 * Koda's Home: a warm, small room in 3D. The furniture is the menu: each piece
 * is a spot the child taps (`spot:<id>`), Koda walks over and the page opens
 * that spot's panel. Built only from simple shapes, so it is light on a phone.
 */
export interface HomeHandle extends PlaceHandle {
  setRunning(on: boolean): void;
  /**
   * Koda has stood quietly a while (a random 5–10 seconds): the page may have
   * Koda suggest something to do. Set by the page; called once per quiet spell.
   */
  onQuiet?: () => void;
  startRoutine(routine: Routine): void;
  /** Koda's own time: on, Koda does small things by itself after 20–30 quiet seconds. The page turns it off while Koda talks or a panel is open. */
  setPastimes(on: boolean): void;
  interruptRoutine(): void;
  /** Moving furniture: the child picked a piece up by dragging it (the page shows it as chosen). */
  onDragStart?: (piece: string) => void;
  /** …and let it go over this place (the page moves it there; the same place = it settles back). */
  onDrop?: (piece: string, slot: string) => void;
  /** Koda walks to a spot, then turns back to face the child. */
  /** A tap on a second piece with the same job (`spot:bed#bed:khmer`): Koda uses that one from now on. */
  prefer(pickId: string): void;
  walkTo(spot: SpotId): Promise<void>;
  /** Koda's mood from a panel (an activity's right answer, thinking…). */
  pose(state: MascotState): void;
  /** One move of Dance with Koda, shown in place on the play mat. */
  dance(move: DanceMove): void;
  /** Sit at the desk and study (focus corner), or stand up again. */
  study(on: boolean): void;
  /** Zoom the camera in (factor > 1) or out: the + and − buttons (pinch works by itself). */
  zoom(factor: number): void;
  /** Bedtime: Koda lies down in bed and sleeps, the room goes dark but for the lamp; or wakes and gets up. */
  sleep(on: boolean): void;
  /** SC10-07: the time of day outside (phone clock): the window's sky and how dim the room is. Sleep still darkens it fully. */
  setPhase(phase: DayPhase): void;
  /** Put Koda at a spot at once (the room was rebuilt, e.g. new clothes). */
  standAt(spot: SpotId): void;
  /**
   * Koda acts out a suggestion (brain/acts): walks to a spot or the door,
   * points, thinks, cheers… Resolves when done, or at once if something else
   * moved Koda meanwhile. Without motion, nothing happens.
   */
  act(steps: readonly ActStep[]): Promise<void>;
  /** Koda walks over by the front door, turns to the child and thinks where to go (the page shows the thought bubble). */
  wonder(): Promise<void>;
  /** Koda walks to the front door, opens it and goes out (then the page goes to Koda City). */
  goOutside(): Promise<void>;
  /** Koda comes in through the front door (back from Koda Town) and walks to the play mat. */
  comeIn(): Promise<void>;
  /** Glide the view to a spot (its panel covers the bottom of the screen), or back to the whole room. */
  look(spot: SpotId | null): void;
  /**
   * Arranging the furniture: Koda stops what it is doing (gets up, wakes), and
   * a tap picks a piece (`piece:<id>`) or a glowing place (`slot:<id>`) rather
   * than a corner of the room.
   */
  arrange(on: boolean): void;
  /** Glow these places (slot ids; none: no glow), and lift the chosen piece a little. */
  markPlaces(slots: readonly string[], chosen?: string | null): void;
  /**
   * The furniture where the page has it (saved per child). `animate`: Koda goes
   * over, points, and the pieces that changed float to their new places.
   */
  /** `quick`: a piece just dragged there: it slides in at once, no walk over by Koda first. */
  setLayout(layout: Layout, opts?: { animate?: boolean; quick?: boolean }): Promise<void>;
  /** Every piece back to its place (a drag let go where it came from). */
  settle(): void;
}

const WALL_H = 5;
/**
 * The room goes on past the camera (floor, side walls, a ceiling), so a phone
 * held upright sees only the inside of the room at every edge, never the space
 * round it. Koda never walks there: it is past FLOOR.front.
 */
const BEHIND_CAMERA = 5.5;
/** Moving furniture: how far the camera pulls back, and how high the chosen piece floats. */
const ARRANGE_ZOOM = 1.12;
/** Looked at a little lower while moving furniture, so the whole floor sits above the bar at the foot of the screen. */
const ARRANGE_AT = { x: 0, y: 0.35, z: 1.5 };
/** Where Koda waits meanwhile: in the front corner by the door, clear of every place and in front of nothing a child moves. */
const ARRANGE_WAIT = { x: 2.15, z: 3.1 };
const LIFT = 0.3;
let liftClock = 0;
const FLOOR_RIGHT = 2.7;
const FLOOR = { left: -2.7, right: FLOOR_RIGHT, back: -1, front: 4.6 };
const CAMERA = { at: { x: 0, y: 0.85, z: 0.6 }, from: { x: 0, y: 3.6, z: 6.4 } };
/** The front door in the right wall, its front facing into the room. */
const DOOR_AT = { x: FLOOR_RIGHT, z: 2.3 };
/** Studying at the desk: turned toward it, but never further from the child than this, so Koda's face still shows. */
const STUDY_TURN = 0.9;
/** Fixed things Koda walks round (the play mat's ball); the furniture adds its own. */
const BALL = { x: 0.75, z: 1.05, r: 0.13 };
const BODY_RADIUS = 0.31;
const FIXED_OBSTACLES: Obstacle[] = [{ ...BALL, r: BALL.r + BODY_RADIUS }];
/** What comes off at bedtime and where it goes on the desk, in the order Koda takes them off (back on the other way round). */
const BEDTIME_OFF = [
  { name: CAP, top: DESK_TOPS.cap },
  { name: GLASSES, top: DESK_TOPS.glasses },
];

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
  /** 0 day … 1 night (Koda asleep): eased in update. */
  let dusk = 0;
  let night = false;
  /** How far the duvet is pulled up over a sleeping Koda (the bed piece draws it). */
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

  /* The room past the play floor, round the camera: more floor, the side walls and a ceiling. */
  {
    const far = FLOOR.front + BEHIND_CAMERA;
    const mid = (FLOOR.front + far) / 2;
    for (let i = 0; i < planks; i++) {
      add(root, new BoxGeometry(width - 0.015, 0.08, BEHIND_CAMERA), i % 2 ? "#d9a877" : "#e3b585", FLOOR.left + width * (i + 0.5), -0.04, mid, { shadow: false });
    }
    add(root, new BoxGeometry(0.12, WALL_H, BEHIND_CAMERA), "#dcefff", FLOOR.left - 0.06, WALL_H / 2, mid, { shadow: false });
    add(root, new BoxGeometry(0.12, WALL_H, BEHIND_CAMERA), "#dcf5ea", FLOOR.right + 0.06, WALL_H / 2, mid, { shadow: false });
    add(root, new BoxGeometry(FLOOR.right - FLOOR.left + 0.24, 0.12, far - FLOOR.back), "#f3eefe", 0, WALL_H + 0.06, (FLOOR.back + far) / 2, { shadow: false, glow: "#b9aee6" });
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
  const glass = add(pane, new BoxGeometry(0.04, 1.0, 1.2), "#bfe6ff", 0.01, 0, 0, { glow: "#a5dcff", shadow: false });
  /* SC10-07: the window shows the sky outside; its own material, so nothing else changes colour with it. */
  glass.material = (glass.material as InstanceType<typeof Standard>).clone();
  const WINDOW_SKY: Record<DayPhase, { color: string; glow: string }> = {
    morning: { color: "#e0e7ff", glow: "#c7d2fe" },
    day: { color: "#bfe6ff", glow: "#a5dcff" },
    evening: { color: "#fbcfe8", glow: "#f472b6" },
    night: { color: "#1e1b4b", glow: "#312e81" },
  };
  /** How dim the room is at each time of day (0 bright … 1 asleep); never so dim a child can't play. */
  const PHASE_DUSK: Record<DayPhase, number> = { morning: 0.1, day: 0, evening: 0.3, night: 0.55 };
  let phaseDusk = 0;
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

  /** What a tap can pick outside arranging: the room's corners (`spot:<id>`) and the door. */
  const spots = new Map<string, Object3D>();
  const furniture = (id: SpotId) => {
    const spot = spotById(id);
    const g = group(spot.at.x, 0, spot.at.z);
    g.name = `spot:${id}`;
    spots.set(g.name, g);
    return g;
  };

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

  /*
   * The furniture: pieces (homeFurniture.ts) standing in the room's places,
   * as the layout says. Each carries where Koda stands, sits, sleeps and puts
   * things down, so moving a piece moves all of that with it.
   */
  const kit: RoomKit = { three, motion, motions, add, group };
  let layout: Layout = {};
  /** Drawn pieces, by piece id. */
  const drawn = new Map<string, { piece: HomePiece; built: BuiltPiece }>();
  /** Where each piece in the room stands now, by piece id. */
  let placed = new Map<string, Placed>();
  const obstacles: Obstacle[] = [...FIXED_OBSTACLES];
  const mover = createMover(motion);
  const marks = createSlotMarks(three, root, HOME_SLOTS, motion);
  /* Moving furniture by dragging (made for small hands), and the floor's tiles while moving. */
  const placer = createPlacer(three, root, { motion });
  const grid = createFloorGrid(three, root, FLOOR);
  let dragged: string | null = null;
  let arranging = false;
  let chosenPiece: string | null = null;
  const draw = (piece: HomePiece) => {
    let d = drawn.get(piece.id);
    if (!d) {
      d = { piece, built: piece.build(kit) };
      d.built.root.name = `piece:${piece.id}`;
      root.add(d.built.root);
      drawn.set(piece.id, d);
    }
    return d;
  };
  /** Two pieces with one job (two beds): the one the child last tapped is the one Koda uses. */
  const preferred = new Map<string, string>();
  const byRole = (role: string) => {
    const want = preferred.get(role);
    const chosen = want ? placed.get(want) : undefined;
    return chosen?.piece.role === role ? chosen : [...placed.values()].find((p) => p.piece.role === role);
  };

  camera.position.set(CAMERA.from.x, CAMERA.from.y, CAMERA.from.z);
  camera.lookAt(CAMERA.at.x, CAMERA.at.y, CAMERA.at.z);
  camera.fov = 40;
  camera.updateProjectionMatrix();

  /* Koda. */
  root.add(avatar.root);
  const start = spotById("play").stand;
  const koda = createActor({ x: start.x, y: 0, z: start.z }, 0, "planted", { expressive: motion });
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

  // Close to the shop's cadence for nearby taps, a brisker walk across the room.
  const solids: Solid[] = [];
  const env: ActivityEnv = {
    actor: koda, motion, space: root, obstacles,
    floor: { solids, radius: BODY_RADIUS, area: FLOOR },
    pace: walkPace,
  };
  /**
   * Where everything is, from the layout: what Koda walks round and cannot
   * walk through. Pieces on the move (`moving`) are out of the way meanwhile.
   */
  const refresh = (moving: ReadonlySet<string> = new Set()) => {
    placed = new Map();
    for (const [slotId, pieceId] of Object.entries(layout)) {
      const piece = HOME_PIECE_BY_ID.get(pieceId);
      const slot = HOME_SLOT_BY_ID.get(slotId);
      if (piece && slot) placed.set(pieceId, place(piece, slot));
    }
    obstacles.length = 0;
    obstacles.push(...FIXED_OBSTACLES);
    solids.length = 0;
    solids.push(BALL);
    for (const p of placed.values()) {
      if (moving.has(p.piece.id)) continue;
      obstacles.push(...p.obstacles);
      solids.push(...p.solids);
    }
    koda.solids(solids, { radius: BODY_RADIUS, area: FLOOR });
    /* Outside arranging, the corners a tap opens are the pieces with a role. */
    for (const key of [...spots.keys()]) if (key !== "door" && key !== "spot:play") spots.delete(key);
    /* The one Koda uses is `spot:<role>`; another of the same job is `spot:<role>#<piece>`. */
    for (const p of placed.values()) {
      const role = p.piece.role;
      if (!role) continue;
      const key = byRole(role)?.piece.id === p.piece.id ? `spot:${role}` : `spot:${role}#${p.piece.id}`;
      spots.set(key, drawn.get(p.piece.id)!.built.root);
    }
  };
  /** Put each piece straight where the layout says (no float), and clear away pieces not in it. */
  const settle = () => {
    for (const [pieceId, d] of drawn) {
      const p = placed.get(pieceId);
      if (!p) {
        d.built.root.removeFromParent();
        disposeTree(d.built.root);
        drawn.delete(pieceId);
        continue;
      }
      d.built.root.visible = true;
      d.built.root.scale.setScalar(1);
      d.built.root.position.set(p.at.x, 0, p.at.z);
      d.built.root.rotation.y = p.yaw;
    }
  };
  const setLayoutNow = (next: Layout) => {
    mover.finish();
    layout = next;
    for (const pieceId of Object.values(next)) {
      const piece = HOME_PIECE_BY_ID.get(pieceId);
      if (piece) draw(piece);
    }
    refresh();
    settle();
  };
  setLayoutNow(DEFAULT_HOME_LAYOUT);
  /** The desk's stool, Koda turned toward the desk but kept toward the child. */
  const stool = (): Seat | undefined => {
    const desk = byRole("focus");
    if (!desk?.seat) return undefined;
    const toward = Math.atan2(desk.at.x - desk.seat.x, desk.at.z - desk.seat.z);
    return { at: desk.seat, approach: { ...desk.stand, y: 0 }, facing: Math.max(-STUDY_TURN, Math.min(STUDY_TURN, toward)) };
  };
  /** Where Koda stands to use a corner of the room (the play mat stays put; the rest go where their piece is). */
  const standOf = (id: SpotId) => (id === "play" ? spotById("play").stand : (byRole(id)?.stand ?? spotById(id).stand));
  const deskTop = (name: string) => {
    const t = byRole("focus")?.tops[name];
    return t && { x: t.x, y: t.y, z: t.z, yaw: t.yaw };
  };
  /* Cap and glasses (when the outfit has them) come off on the desk before bed. */
  const wear = createWearables(three, avatar.root, motion);
  const anyOff = () => BEDTIME_OFF.some((t) => wear.isOff(t.name));
  /** Anything but bed: whatever is left on the desk hops back on. */
  const putAllBack = () => {
    for (const t of BEDTIME_OFF) if (wear.isOff(t.name)) void wear.putOn(t.name);
  };
  /** Where a drag on Koda has turned Koda to (null once Koda moves on). */
  let turned: number | null = null;
  /** Koda is at the desk, studying (so "stop studying" has something to stop). */
  let studying = false;
  /* Standing quietly a while: Koda speaks up (see onQuiet). */
  const idle = createIdle();
  /* Quiet longer: Koda's own time (activities/pastime). */
  const pastimeIdle = createIdle(PASTIME_QUIET);
  let pastimesOn = false;
  let lastPastime: string | null = null;
  const show = (on: boolean) => void (avatar.root.visible = on);
  const go = async (at: { x: number; z: number }) => {
    const mine = ++trip;
    await walkAround(env, { x: at.x, y: 0, z: at.z });
    if (mine !== trip) return;
    if (motion) await koda.face(0);
    else koda.place({ ...koda.walkStart(), y: 0 }, 0);
  };

  // The room owns these movements. A child taking over invalidates any
  // remaining steps, including a pending stand-up at the desk.
  let routineTrip: number | null = null;
  let deskSeconds = 0;
  const interruptRoutine = () => {
    if (routineTrip === null) return;
    const ownsActor = routineTrip === trip;
    routineTrip = null;
    deskSeconds = 0;
    idle.reset();
    pastimeIdle.reset();
    if (!ownsActor) return;
    trip++;
    koda.idle(true);
    koda.restFacing(0);
    void koda.standUp();
  };

  async function performRoutine(routine: Routine, mine: number) {
    const live = () => routineTrip === mine && trip === mine;
    if (routine === "desk") {
      const seat = stool();
      if (!seat) return;
      koda.restFacing(seat.facing);
      await sitOn({ ...env, live }, seat);
      if (!live()) return;
      koda.think(3);
      deskSeconds = 4;
      return;
    }
    if (routine === "morning" || routine === "stretch") {
      await koda.wakeStretch();
      if (live() && routine === "morning") await koda.waveHello(1.2);
      return;
    }
    const spot = routine === "play" ? "play" : "bed";
    if (spot === "bed" && !byRole("bed")) return;
    koda.restFacing(0);
    await walkAround(env, { ...standOf(spot), y: 0 });
    if (!live()) return;
    await koda.face(0);
    if (!live()) return;
    if (spot === "play") await koda.dance(2.4);
    else await koda.yawn();
  }

  /** Where a pastime happens in this room: where Koda stands, what Koda looks at, a seat. */
  const pastimePlace = (to: PastimeTarget): { stand: { x: number; z: number }; look?: Vec3 } | null => {
    const piece = (p: Placed | undefined) => p && { stand: p.stand, look: { x: p.at.x, y: 0.9, z: p.at.z } };
    switch (to) {
      case "here": {
        const at = koda.walkStart();
        return { stand: { x: at.x, z: at.z } };
      }
      case "window": return { stand: { x: FLOOR.left + 0.85, z: 0.95 }, look: { x: FLOOR.left, y: 1.6, z: 0.9 } };
      case "mat": return { stand: standOf("play") };
      case "mirror": return piece(byRole("characters")) ?? null;
      case "desk": return piece(byRole("focus")) ?? null;
      case "plant": return piece([...placed.values()].find((p) => p.piece.id.includes("plant"))) ?? null;
      case "bed": {
        /* Beside the bed, looking at the pillow: in view on a phone (its foot end is at the screen's edge). */
        const p = byRole("bed");
        if (!p?.bed) return null;
        const { foot, facing } = p.bed;
        const pillow = { x: foot.x - Math.sin(facing) * 1.4, y: 0.7, z: foot.z - Math.cos(facing) * 1.4 };
        const beside = { x: foot.x - Math.sin(facing) * 0.7 + Math.cos(facing) * 0.95, z: foot.z - Math.cos(facing) * 0.7 - Math.sin(facing) * 0.95 };
        const area = { left: FLOOR.left + 0.35, right: FLOOR.right - 0.35, back: FLOOR.back + 0.35, front: FLOOR.front - 0.6 };
        return { stand: reachable(beside, koda.pose(), obstacles, area).at, look: pillow };
      }
      default: return piece(byRole(to)) ?? null;
    }
  };
  async function performPastime(p: Pastime, mine: number) {
    const live = () => routineTrip === mine && trip === mine;
    const rest = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));
    const where = pastimePlace(p.to);
    if (!where) return;
    koda.restFacing(null);
    if (p.to !== "here") await walkAround(env, { x: where.stand.x, y: 0, z: where.stand.z });
    for (const move of pastimeMoves(p, new Date().getHours())) {
      if (!live()) return;
      if (move === "look" && where.look) await koda.lookAt(where.look);
      else if (move === "lookAround") {
        await koda.face(-0.9);
        await rest(900);
        if (!live()) return;
        await koda.face(0.9);
        await rest(900);
      } else if (move === "think") koda.think(2);
      else if (move === "nod") await koda.nod();
      else if (move === "wave") {
        await koda.face(0);
        await koda.waveHello(1.4);
      } else if (move === "stretch") await koda.wakeStretch();
      else if (move === "yawn") {
        await koda.face(0);
        if (!live()) return;
        await koda.yawn();
      } else if (move === "dance") {
        await koda.face(0);
        await koda.dance(2.4);
      } else if (move === "spin") await koda.spin();
      else if (move === "cheer") await koda.cheer(1);
      await rest(move === "think" ? 2000 : 700);
    }
    if (!live()) return;
    /* Back to the middle of the room, facing the child. */
    koda.restFacing(0);
    if (p.to !== "here" && p.to !== "mat") await walkAround(env, { ...standOf("play"), y: 0 });
    if (live()) await koda.face(0);
  }

  const handle: HomeHandle = {
    interruptRoutine,
    setPastimes(on) {
      pastimesOn = on;
      pastimeIdle.reset();
    },
    startRoutine(routine) {
      if (!motion || routineTrip !== null || night || studying || arranging || mover.busy()) return;
      const mine = ++trip;
      routineTrip = mine;
      void performRoutine(routine, mine).finally(() => {
        if (routineTrip === mine && !deskSeconds) routineTrip = null;
      });
    },
    setRunning: on => koda.setRunning(motion && on),
    /* Framed for a phone held upright: the room fills the screen; drag to see the sides. */
    frame: 1.45,
    orbit: { target: CAMERA.at, yawLimit: 0.38, minPitch: 0, maxPitch: 0.3, zoom: { min: 0.75, max: 1.15 }, ceiling: WALL_H - 0.4 },
    pickables: () => {
      if (!arranging) return spots;
      const all = new Map<string, Object3D>();
      for (const id of placed.keys()) all.set(`piece:${id}`, drawn.get(id)!.built.root);
      for (const [id, mark] of marks.pickables()) all.set(id, mark);
      return all;
    },
    /* A new outfit while the glasses are on the desk: the new pair waits there too. */
    onBodyChanged: () => wear.bodyChanged(),
    prefer(id) {
      if (!id.startsWith("spot:")) return;
      /* Piece ids have a colon of their own (bed:khmer): split only after "spot:". */
      const rest = id.slice("spot:".length);
      const cut = rest.indexOf("#");
      const role = cut < 0 ? "" : rest.slice(0, cut);
      const pieceId = cut < 0 ? "" : rest.slice(cut + 1);
      if (!role || !pieceId || !placed.has(pieceId)) return;
      preferred.set(role, pieceId);
      refresh();
    },
    walkTo(id) {
      interruptRoutine();
      night = false;
      putAllBack();
      koda.restFacing(0);
      return go(standOf(id));
    },
    pose(state) {
      koda.talk(state === "speaking");
      if (!motion) return;
      if (state === "celebrating") void koda.cheer(1.2);
      else if (state === "thinking") koda.think(1.6);
      else if (state === "listening") void koda.nod();
    },
    dance(move) {
      /* Reduced motion: the panel's picture and words show the move instead. */
      if (!motion) return;
      if (move === "jump") koda.jump();
      else if (move === "wave") void koda.waveHello(1.2);
      else if (move === "spin") void koda.spin();
      else if (move === "stretch") void koda.wakeStretch();
      else if (move === "cheer") void koda.cheer(1.2);
      else if (move === "nod") void koda.nod();
      else {
        koda.point(true);
        window.setTimeout(() => koda.point(false), 1200);
      }
    },
    zoom: (factor) => view.zoomBy(factor),
    tapGround(spot) {
      interruptRoutine();
      /* Walk where the child tapped, round the furniture; a tap on something stops beside it, looking at it. */
      const { at, hit } = reachable(spot, koda.pose(), obstacles, { left: FLOOR.left + 0.35, right: FLOOR.right - 0.35, back: FLOOR.back + 0.35, front: FLOOR.front - 0.6 });
      const mine = ++trip;
      night = false;
      putAllBack();
      studying = false;
      koda.sleep(false);
      koda.restFacing(null);
      turned = null;
      void (async () => {
        await walkAround(env, { x: at.x, y: 0, z: at.z });
        if (mine !== trip) return;
        if (!motion) {
          const here = koda.walkStart();
          if (hit) koda.place({ ...here, y: 0 }, Math.atan2(hit.x - here.x, hit.z - here.z));
          return;
        }
        if (hit) await koda.lookAt({ x: hit.x, y: 0, z: hit.z });
        else koda.restFacing(0);
      })();
      return true;
    },
    turnKoda(by) {
      interruptRoutine();
      const now = koda.pose();
      if (now.sit > 0 || now.lie > 0) return;
      koda.restFacing(null);
      turned = (turned ?? now.yaw) - by;
      void koda.face(turned);
    },
    tapKoda() {
      interruptRoutine();
      if (!motion) return false;
      /* Asleep, Koda only stirs; seated, a happy face; standing, a happy little jump (the page then changes between walking and running). */
      const now = koda.pose();
      if (night || now.lie > 0) {
        void koda.nod();
        return false;
      }
      void koda.yay();
      if (now.sit > 0) return false;
      koda.jump();
      return true;
    },
    setPhase(phase) {
      phaseDusk = PHASE_DUSK[phase];
      const look = WINDOW_SKY[phase];
      const m = glass.material as InstanceType<typeof Standard>;
      m.color.set(look.color);
      m.emissive.set(look.glow);
    },
    sleep(on) {
      interruptRoutine();
      /* Waking when Koda is not asleep (a tap sent Koda off already): leave Koda be. */
      if (!on && !night) return;
      const mine = ++trip;
      night = on;
      if (on) {
        koda.restFacing(null);
        void (async () => {
          /* Cap or glasses on? First to the desk: take each off and put it down. */
          const reach = deskTop(DESK_TOPS.reach);
          const toTake = BEDTIME_OFF.filter((t) => wear.worn(t.name) && deskTop(t.top));
          if (toTake.length && motion && reach) {
            await walkAround(env, { x: reach.x, y: 0, z: reach.z });
            if (mine !== trip) return;
          }
          for (const t of toTake) {
            const at = deskTop(t.top)!;
            if (motion) {
              await koda.lookAt(at);
              if (mine !== trip) return;
            }
            koda.point(true);
            await wear.takeOff(t.name, { space: root, at, yaw: at.yaw });
            koda.point(false);
            if (mine !== trip) return;
          }
          const bed = byRole("bed")?.bed;
          if (!bed) return;
          await lieOn(env, bed, { sleep: true });
          if (mine !== trip) return;
          koda.sleep(true);
        })();
      } else {
        koda.sleep(false);
        /* Sit up, then step clear of the bed, then a happy good-morning. */
        void koda.getUp().then(async () => {
          if (mine !== trip) return;
          const step = trip + 1; // go() starts this trip
          await go(standOf("bed"));
          if (step !== trip) return;
          /* Out of bed: a big morning stretch (reach, bend, touch the toes, hop). */
          if (motion) {
            await koda.wakeStretch();
            if (step !== trip) return;
          }
          /* Glasses and cap on the desk: over to get them, and back on (glasses first). */
          const toWear = BEDTIME_OFF.filter((t) => wear.isOff(t.name)).reverse();
          const reach = deskTop(DESK_TOPS.reach);
          if (toWear.length) {
            if (motion && reach) {
              await walkAround(env, { x: reach.x, y: 0, z: reach.z });
              if (step !== trip) return;
            }
            for (const t of toWear) {
              const at = deskTop(t.top);
              if (motion && at) {
                await koda.lookAt(at);
                if (step !== trip) return;
              }
              koda.point(true);
              await wear.putOn(t.name);
              koda.point(false);
              if (step !== trip) return;
            }
            if (motion) await koda.face(0);
          }
          koda.restFacing(0);
          if (motion) void koda.yay();
        });
      }
    },
    study(on) {
      interruptRoutine();
      if (!on && !studying) return;
      studying = on;
      trip += 1;
      night = false;
      putAllBack();
      const seat = stool();
      koda.restFacing(on && seat ? seat.facing : 0);
      if (on && seat) {
        const mine = trip;
        void sitOn({ ...env, live: () => mine === trip }, seat).then(() => {
          if (motion && mine === trip) koda.think(2.5);
        });
      } else void koda.standUp();
    },
    async act(steps) {
      if (!motion || !steps.length) return;
      night = false;
      putAllBack();
      const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
      /* Something else moved Koda (a tap, a panel): stop acting. A walk bumps the trip itself. */
      let mine = trip;
      for (const step of steps) {
        if (trip !== mine) return;
        switch (step.kind) {
          case "walk": {
            koda.restFacing(null);
            const walking = trip + 1;
            await go(step.to === "door" ? { x: DOOR_AT.x - 1.15, z: DOOR_AT.z - 0.2 } : standOf(step.to as SpotId));
            /* Only this walk may have moved the trip on. */
            if (trip !== walking) return;
            mine = walking;
            break;
          }
          case "point":
            koda.point(true);
            await wait(900);
            koda.point(false);
            break;
          case "think":
            koda.think(1.2);
            await wait(1200);
            break;
          case "cheer":
            await koda.cheer(1);
            break;
          case "jump":
            koda.jump();
            await wait(600);
            break;
          case "nod":
            await koda.nod();
            break;
          case "wave":
            await koda.waveHello(1);
            break;
          case "yawn":
            await koda.yawn();
            break;
          case "stretch":
            await koda.wakeStretch();
            break;
        }
      }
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
      const stand = standOf("play");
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
      const bed = byRole("bed")?.bed;
      const at = id === "bed" && bed ? { x: bed.foot.x - Math.sin(bed.facing) * 0.6 + 0.6, z: bed.foot.z - Math.cos(bed.facing) * 0.6 } : standOf(id);
      /* Aim below Koda: the panel covers the lower part of the screen, so Koda shows above it. */
      /* Spots near the camera need less zoom, or Koda's head leaves the top of the screen.
         A wide screen already shows the whole room: only turn toward the spot. */
      /* The play mat: Koda dances in front of the panel, so aim lower and stay wider, whole Koda above it. */
      if (id === "play") view.flyTo({ x: at.x * 0.5, y: camera.aspect >= 1 ? 0.2 : -0.6, z: at.z }, camera.aspect >= 1 ? 1 : 0.95);
      else if (camera.aspect >= 1) view.flyTo({ x: at.x * 0.5, y: 0.55, z: at.z }, 1.05);
      else if (id === "bed") view.flyTo({ x: at.x * 0.9, y: 0.45, z: at.z - 0.3 }, 1.2); // close in on the bed, the floor's edge out of sight
      else view.flyTo({ x: at.x * 0.85, y: 0.15, z: at.z }, 1.3 - 0.22 * at.z);
    },
    standAt(id) {
      trip += 1;
      show(true);
      const at = standOf(id);
      koda.place({ x: at.x, y: 0, z: at.z }, 0);
    },
    arrange(on) {
      interruptRoutine();
      if (chosenPiece) drawn.get(chosenPiece)?.built.root.position.setY(0);
      arranging = on;
      chosenPiece = null;
      marks.show([]);
      grid.show(on);
      if (!on) return view.flyTo(CAMERA.at, 1);
      /* Koda stops what it is doing: up from the desk or out of bed, the cap and glasses back on. */
      trip += 1;
      night = false;
      studying = false;
      putAllBack();
      koda.sleep(false);
      const now = koda.pose();
      const up = now.lie > 0 ? koda.getUp() : now.sit > 0 ? koda.standUp() : Promise.resolve();
      koda.restFacing(0);
      /* The whole room in view (every piece and place on a phone held upright); Koda waits on the play mat, out of the way. */
      view.flyTo(ARRANGE_AT, ARRANGE_ZOOM);
      const mine = trip;
      void up.then(() => (mine === trip ? go(ARRANGE_WAIT) : undefined));
    },
    dragThing: {
      start(id) {
        if (!arranging || !id.startsWith("piece:") || mover.busy()) return false;
        const piece = id.slice("piece:".length);
        const own = slotOf(layout, piece);
        const thing = drawn.get(piece)?.built.root;
        if (!own || !thing) return false;
        const ids = [own, ...placesFor(layout, piece, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID).filter((s) => s !== own)];
        placer.begin(thing, ids.map((sid) => ({ id: sid, at: HOME_SLOT_BY_ID.get(sid)!.at })));
        dragged = piece;
        return true;
      },
      move(at) {
        if (!dragged) return;
        if (!placer.active()) return;
        /* First move: it is picked up (the page shows it chosen, its places glowing). */
        if (chosenPiece !== dragged) handle.onDragStart?.(dragged);
        placer.drag({ x: at.x, z: at.z });
        marks.focus(placer.target());
      },
      end(moved) {
        const piece = dragged;
        dragged = null;
        const slot = placer.end();
        marks.focus(null);
        if (!moved || !piece) return;
        /* The page always hears of a drop (the same place included: it settles back). */
        if (slot && handle.onDrop) handle.onDrop(piece, slot);
        else handle.settle();
      },
    },
    settle() {
      for (const [id, p] of placed) {
        const root3 = drawn.get(id)?.built.root;
        if (root3 && (Math.hypot(root3.position.x - p.at.x, root3.position.z - p.at.z) > 0.01 || root3.position.y !== 0)) {
          void mover.move(root3, { x: p.at.x, z: p.at.z, yaw: p.yaw });
        }
      }
    },
    markPlaces(slots, chosen = null) {
      marks.show(slots);
      /* The chosen piece lifts a little off the floor, as if Koda is about to pick it up. */
      if (chosenPiece && chosenPiece !== chosen) drawn.get(chosenPiece)?.built.root.position.setY(0);
      chosenPiece = chosen;
      if (chosen) drawn.get(chosen)?.built.root.position.setY(LIFT);
    },
    async setLayout(next, opts = {}) {
      interruptRoutine();
      if (chosenPiece) drawn.get(chosenPiece)?.built.root.position.setY(0);
      chosenPiece = null;
      marks.show([]);
      if (!opts.animate || !motion) return setLayoutNow(next);
      mover.finish();
      const before = new Map(placed);
      layout = next;
      const after = new Map<string, string>(Object.entries(next).map(([slotId, pieceId]) => [pieceId, slotId]));
      const moved = [...after.keys()].filter((id) => before.has(id) && before.get(id)!.slot.id !== after.get(id));
      const added = [...after.keys()].filter((id) => !before.has(id));
      const gone = [...before.keys()].filter((id) => !after.has(id));
      for (const id of added) {
        const piece = HOME_PIECE_BY_ID.get(id);
        if (!piece) continue;
        draw(piece).built.root.visible = false;
      }
      refresh(new Set([...moved, ...added, ...gone]));
      const mine = ++trip;
      /* Koda goes over to the (first) piece and points: it floats to its new place (not after a drag: it is already there). */
      const first = moved[0] ?? gone[0] ?? added[0];
      const from = first && !opts.quick ? (before.get(first) ?? placed.get(first)) : undefined;
      if (from) {
        await walkAround(env, { x: from.stand.x, y: 0, z: from.stand.z });
        if (mine === trip) await koda.lookAt({ x: from.at.x, y: 0.6, z: from.at.z });
      }
      if (mine !== trip) {
        refresh();
        settle();
        return;
      }
      koda.point(true);
      const trips: Promise<void>[] = [];
      for (const id of moved) {
        const p = placed.get(id)!;
        trips.push(mover.move(drawn.get(id)!.built.root, { x: p.at.x, z: p.at.z, yaw: p.yaw }));
      }
      for (const id of added) {
        const p = placed.get(id);
        const d = drawn.get(id);
        if (!p || !d) continue;
        d.built.root.position.set(p.at.x, 0, p.at.z);
        d.built.root.rotation.y = p.yaw;
        trips.push(mover.pop(d.built.root, true));
      }
      for (const id of gone) {
        const d = drawn.get(id);
        if (d) trips.push(mover.pop(d.built.root, false));
      }
      await Promise.all(trips);
      koda.point(false);
      refresh();
      settle();
      if (mine !== trip) return;
      await koda.yay();
      /* Still moving furniture: back by the door, out of the way of the places. */
      if (arranging && mine === trip) await go(ARRANGE_WAIT);
    },
    update(dt) {
      if (deskSeconds > 0) {
        deskSeconds = Math.max(0, deskSeconds - dt);
        if (deskSeconds === 0) interruptRoutine();
      }
      door.update(dt);
      /* Night falls (or the morning comes) softly. */
      const wantDusk = night ? 1 : phaseDusk;
      if (dusk !== wantDusk) {
        const stepped = dusk + Math.sign(wantDusk - dusk) * dt / 1.2;
        dusk = motion && Math.abs(wantDusk - dusk) > dt / 1.2 ? Math.max(0, Math.min(1, stepped)) : wantDusk;
        sky.intensity = 1.35 - dusk * 0.95;
        sun.intensity = 1.9 - dusk * 1.75;
        for (const d of drawn.values()) d.built.dusk?.(dusk);
        (scene.background as InstanceType<typeof three.Color>).copy(dayColor).lerp(nightColor, dusk);
      }
      const pose = koda.step(dt);
      /* Tucked in: the duvet comes up once Koda is lying asleep, and folds away on waking. */
      const wantTuck = pose.asleep ? 1 : 0;
      if (tucked !== wantTuck) {
        tucked = motion ? Math.max(0, Math.min(1, tucked + Math.sign(wantTuck - tucked) * dt / 0.7)) : wantTuck;
        drawn.get(byRole("bed")?.piece.id ?? "")?.built.tuck?.(tucked);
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
      mover.update(dt);
      marks.update(dt);
      /* The piece being moved floats and bobs, so it is plain which one it is. */
      placer.update(dt);
      if (chosenPiece && motion && !placer.active()) {
        liftClock += dt;
        drawn.get(chosenPiece)?.built.root.position.setY(LIFT + 0.06 * Math.sin(liftClock * 4));
      }
      /* Quiet: on its feet, not walking, not at the desk or in bed, nothing on the way. */
      const still = routineTrip === null && !arranging && !night && !studying && pose.speed < 0.05 && pose.sit === 0 && pose.lie === 0 && pose.y < 0.02 && !anyOff();
      /* The page decides whether Koda has anything to say (and acts it out); a quiet spell alone does nothing. */
      if (idle.update(dt, still)) handle.onQuiet?.();
      /* Quiet longer still: Koda does something by itself (no words, nothing opens). */
      if (pastimeIdle.update(dt, still && pastimesOn && motion) && !mover.busy()) {
        const p = pickPastime((to) => pastimePlace(to) !== null, lastPastime);
        if (p) {
          lastPastime = p.id;
          const mine = ++trip;
          routineTrip = mine;
          void performPastime(p, mine).finally(() => {
            if (routineTrip === mine) routineTrip = null;
          });
        }
      }
    },
    dispose() {
      interruptRoutine();
      trip += 1;
      wear.dispose();
      mover.finish();
      marks.dispose();
      placer.dispose();
      grid.dispose();
      show(true);
      dust.dispose();
      root.remove(avatar.root);
      scene.remove(root);
      disposeTree(root);
    },
  };
  return handle;
};
