import type { Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { KODA_AVATAR_IDS } from "../../lib/kodaAvatarIds";
import { SHELVES_PER_FLOOR, type LibraryDesign, type LibraryFloor, type ReadingPlace } from "../../lib/libraryDesign";
import { floorRoute } from "../../skills/kit/world3d/activities/floorRoute";
import { createActor } from "../../skills/kit/world3d/avatar/actor";
import { createBookHands } from "../../skills/kit/world3d/avatar/bookHands";
import { withWave } from "../../skills/kit/world3d/avatar/hello";
import { driveAvatar } from "../../skills/kit/world3d/avatar/drive";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import { createReader, type Reader } from "../../skills/kit/world3d/avatar/reader";
import { bake } from "../../skills/kit/world3d/bake";
import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import { lowMemoryDevice } from "../../skills/kit/world3d/perf";
import { buildGlobe, buildLibraryDesk } from "../../skills/kit/world3d/props/library";
import { buildBookcase, buildOpenBook, buildPottedPlant, buildRainyWindow } from "../../skills/kit/world3d/props/readingNook";
import type { DayPhase } from "../../skills/kit/world3d/time/clock";
import { createSkyLight, type SkyLook } from "../../skills/kit/world3d/time/skyLight";
import type { PlaceBuilder, PlaceHandle } from "../../skills/kit/world3d/World3D";
import { LOOKS } from "../shop/departments";
import { coverImage } from "./covers";
import { companyOutfit } from "../company/companyOutfit";
import { createFriendActors } from "../company/friendActors";
import type { Greeting } from "../company/friendHello";
import type { LibraryFriend } from "./libraryFriends";
import { BROWSING, CASE, CASES, DECK, DESK, DOOR, HALL, LEVEL, LIFT, MIDDLE, STAIRS, STAIR_FOOT, STAIR_HEAD, STAIR_PATH, STOREY, cornersOf, kodaSeat, liftDoor, readerSeats, stairHeight, type Seat } from "./libraryPlan";
import { PLACES } from "./readingPlaces";

/** A book standing on a shelf with its cover to the room. */
export interface HallBook { id: string; title: string; picture: string }
/** `floor` and `spot`: which bookcase it is (see `byFloor`). */
export interface HallShelf { id: string; name: string; colour: string; floor: LibraryFloor; spot: number; books: readonly HallBook[] }

/**
 * The library: three floors round an open hall with a glass lift, a bookcase
 * for each category, designed corners to read in, and others already reading.
 * Koda walks to a shelf, takes the book the child picks, carries it to a seat
 * and reads. Calm on purpose: nothing hops or asks to be tapped, and the light
 * follows the phone's clock.
 *
 * Koda lives on flat ground (y = 0 on every floor); `base` is how high that
 * ground is now, and only the lift changes it.
 */
export interface LibraryHallHandle extends PlaceHandle {
  /** What stands on the bookcases; one without a shelf is simply full of books. */
  setShelves(shelves: readonly HallShelf[]): void;
  /** Koda walks to a shelf and the view comes close; null: back to the hall. */
  visit(shelf: string | null): void;
  /** The buddies here now: they take seats from the company. A tap on one gives `friend:<id>`. */
  setFriends(friends: readonly LibraryFriend[], greeting?: Greeting): void;
  /** The child tapped this buddy: Koda says hello. */
  greet(id: string): void;
  /** Step back to see all three floors at once, or come back to Koda. */
  seeAll(on: boolean): void;
  /** Told when the child has zoomed out to the whole library, and when not. */
  onWhole?(whole: boolean): void;
  /** The child is reading the same book: the view is close on Koda in a small window, and pages turn only when the child turns theirs. */
  readAlong(on: boolean): void;
  turnPage(back?: boolean): void;
  /** Koda takes the book back to its shelf. */
  returnBook(): Promise<void>;
  /** Koda goes to this floor, or to the next one by the way the child tapped. Says which floor that is. */
  goFloor(to: LibraryFloor | "stairs" | "lift"): LibraryFloor;
  /** Koda takes this book off its shelf (walking there first). */
  take(book: string): Promise<void>;
  /** Koda walks to a place, sits down and opens the book. */
  sitAt(place: ReadingPlace): Promise<void>;
  /** Koda rests in a seat, eyes shut, breathing with `breath` (0 empty … 1 full). null: awake again. */
  setRest(breath: (() => number) | null): void;
  setRaining(on: boolean): void;
  /** A panel covers the foot of the screen: look lower, so Koda sits above it. */
  makeRoom(on: boolean): void;
  holdPhase(phase: DayPhase | null): void;
}

const KODA = 0.85;
const LOOK_UP = 1.15;
const PANEL_DROP = 0.95;
const VIEW = { at: { x: DOOR.x, y: LOOK_UP, z: DOOR.z - 1.2 }, from: { x: DOOR.x, y: 3.1, z: DOOR.z + 7.4 }, fov: 38 };
/** All the way out: the whole building, all three floors. */
const WHOLE_ZOOM = 0.4;
/** Out past this it is the whole library the child is looking at. */
const WHOLE_FROM = 0.66;
const SHELF_ZOOM = 1.9;
const SEAT_ZOOM = 1.45;
/** Koda greets who sits beside within so many seconds of sitting down; after that it is reading time. */
const HELLO_FROM_SEAT = 6;
/** Books with their covers out: this many to a row, on the middle two shelves. */
const COLS = 4;
const COVER_ROWS = [2, 1] as const;
export const PER_CASE = COLS * COVER_ROWS.length;
const COVER = { w: 0.27, h: 0.37 };

/** The hall's light at each time of day; never gloomy, no yellow. */
const LIGHT: Record<DayPhase, SkyLook> = {
  morning: { sky: "#ddd4fb", fog: "#ddd4fb", hemiSky: "#fff6f8", hemiGround: "#d3c8f2", hemi: 1.6, sunColor: "#ffeef2", sun: 1.4, glow: 0.15, stars: 0 },
  day: { sky: "#ddd4fb", fog: "#ddd4fb", hemiSky: "#fffaf8", hemiGround: "#d3c8f2", hemi: 1.7, sunColor: "#fff4ee", sun: 1.55, glow: 0, stars: 0 },
  evening: { sky: "#b8a5ea", fog: "#b8a5ea", hemiSky: "#f6d9ee", hemiGround: "#9a86d6", hemi: 1.45, sunColor: "#fde3ee", sun: 1.05, glow: 0.8, stars: 0 },
  night: { sky: "#5b4d96", fog: "#5b4d96", hemiSky: "#ece4ff", hemiGround: "#8f7fc9", hemi: 1.35, sunColor: "#ffe6ee", sun: 0.95, glow: 1, stars: 0 },
};
const LAMP: Record<DayPhase, number> = { morning: 0.2, day: 0, evening: 0.8, night: 1 };
const PAGE_SECONDS = [7.5, 9, 8, 10] as const;
const LOOK_UP_SECONDS = 2.2;
const COMPANY_BOOKS = ["#0ea5e9", "#e11d74", "#10b981", "#7c3aed", "#f472b6", "#4f46e5", "#0f766e"] as const;

const ease = (from: number, to: number, step: number) => from + Math.max(-step, Math.min(step, to - from));
/** A point `along` a bookcase and `out` in front of it. */
const fromCase = (i: number, along: number, out: number) => {
  const c = CASES[i];
  return { x: c.x + Math.cos(c.yaw) * along + Math.sin(c.yaw) * out, y: 0, z: c.z - Math.sin(c.yaw) * along + Math.cos(c.yaw) * out };
};
/** Up to the shelf, a little to the side so the paw meets the book. */
const cellX = (cell: number) => ((cell % COLS) - (COLS - 1) / 2) * 0.345;
const beforeBook = (i: number, x: number) => fromCase(i, Math.max(-0.45, Math.min(0.45, x - 0.12)), 0.62);
const before = (s: Seat, out: number) => ({ x: s.x + Math.sin(s.yaw) * out, y: 0, z: s.z + Math.cos(s.yaw) * out });
const PACE = 3.3;
const CLIMB = 2.7;
/** Seconds the lift takes for each floor. */
const LIFT_SECONDS = 0.95;

export const buildLibraryHall = (design: Pick<LibraryDesign, "look" | "readers" | "places">): PlaceBuilder<LibraryHallHandle> => ({ three, scene, camera, motion, avatar, motions, view, host }) => {
  const { BoxGeometry, CylinderGeometry, PlaneGeometry } = three;
  const look = LOOKS[design.look];
  const root = new three.Group();
  scene.add(root);
  scene.background = new three.Color(LIGHT.day.sky);
  const kit = createRoomKit(three, root, motion, motions);
  const { add } = kit;
  const flat = { shadow: false } as const;
  const gone = new AbortController();

  const hemi = new three.HemisphereLight();
  const sun = new three.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5.4, right: 5.4, top: 6, bottom: -6, near: 0.1, far: 13 });
  sun.shadow.bias = -0.0008;
  sun.shadow.radius = 5;
  root.add(hemi, sun, sun.target);
  /* The light belongs to Koda's floor: it hangs just under that ceiling, so the floor above throws no shadow here. */
  const lightFloor = (y: number) => {
    sun.position.set(-1.1, y + 2.75, 1);
    sun.target.position.set(0.2, y, -1.2);
  };
  lightFloor(0);

  /** What may stand between the view and a shelf the child is looking at: it steps out of sight meanwhile. */
  const inTheWay: { object: Object3D; x: number; z: number; r: number; floor?: number }[] = [];

  /* The building: one mesh. Walls are single sheets facing in, so the view from outside sees through them. */
  const hall = new three.Group();
  root.add(hall);
  const width = HALL.right - HALL.left;
  const cx = (HALL.right + HALL.left) / 2;
  /* It goes on past the camera, so no edge ever shows. */
  const end = HALL.front + 8;
  const depth = end - HALL.back;
  const mid = (end + HALL.back) / 2;
  const PLANKS = 17;
  for (let i = 0; i < PLANKS; i++) add(hall, new BoxGeometry(width / PLANKS - 0.012, 0.06, depth), look.floor[i % 2], HALL.left + (width / PLANKS) * (i + 0.5), -0.03, mid);
  const sheet = (color: string, w: number, h: number, x: number, y: number, z: number, pitch = 0, yaw = 0) => add(hall, new PlaneGeometry(w, h), color, x, y, z).rotation.set(pitch, yaw, 0);
  sheet(look.gap, width, depth, cx, -0.055, mid, -Math.PI / 2);
  sheet(look.wall, width, HALL.height, cx, HALL.height / 2, HALL.back);
  for (const s of [-1, 1]) sheet(look.sides, depth, HALL.height, s < 0 ? HALL.left : HALL.right, HALL.height / 2, mid, 0, (-s * Math.PI) / 2);
  add(hall, new BoxGeometry(width, 0.12, 0.05), look.trim, cx, 0.06, HALL.back + 0.03);
  for (const s of [-1, 1]) add(hall, new BoxGeometry(0.05, 0.12, depth), look.trim, s < 0 ? HALL.left + 0.03 : HALL.right - 0.03, 0.06, mid);
  /* Beams across the roof. */
  for (let z = HALL.back + 1; z < end; z += 2.1) add(hall, new BoxGeometry(width, 0.1, 0.14), "#ffffff", cx, HALL.height - 0.06, z);
  /* The two decks, with a rail that stops at the lift. */
  const deckDeep = DECK.edge - HALL.back;
  const deckMid = (DECK.edge + HALL.back) / 2;
  const railTo = LIFT.x - LIFT.w / 2;
  const rails: { object: Object3D; floor: number }[] = [];
  const glassPane = (w: number, h: number) => new three.Mesh(new PlaneGeometry(w, h), new three.MeshBasicMaterial({ color: "#dbeafe", transparent: true, opacity: 0.26, side: three.DoubleSide, depthWrite: false }));
  LEVEL.forEach((y, floor) => {
    if (!floor) return;
    for (let i = 0; i < PLANKS; i++) add(hall, new BoxGeometry(width / PLANKS - 0.012, DECK.thick, deckDeep), look.floor[i % 2], HALL.left + (width / PLANKS) * (i + 0.5), y - DECK.thick / 2, deckMid);
    add(hall, new BoxGeometry(width, DECK.thick + 0.08, 0.08), look.trim, cx, y - DECK.thick / 2, DECK.edge);
    add(hall, new BoxGeometry(width, 0.12, 0.05), look.trim, cx, y + 0.06, HALL.back + 0.03);
    /* The deck's underside is lit from within, like the roof. */
    const under = new three.Mesh(new PlaneGeometry(width, deckDeep), new three.MeshBasicMaterial({ color: new three.Color(look.air).lerp(new three.Color("#ffffff"), 0.2) }));
    under.position.set(cx, y - DECK.thick - 0.005, deckMid);
    under.rotation.x = Math.PI / 2;
    root.add(under);
    const bars = new three.Group();
    /* Open where the stairs come and go; nothing goes up from the top. */
    const start = floor === 2 ? (STAIRS.inner + STAIRS.outer) / 2 : STAIRS.inner + STAIRS.wide / 2 + 0.04;
    const long = railTo - start;
    add(bars, new CylinderGeometry(0.035, 0.035, long, 10), look.trim, (railTo + start) / 2, 0.86, 0).rotation.z = Math.PI / 2;
    for (let i = 0; i <= 12; i++) add(bars, new CylinderGeometry(0.014, 0.014, 0.84, 6), "#ffffff", start + 0.05 + ((long - 0.1) * i) / 12, 0.42, 0);
    const rail = new three.Group();
    rail.position.set(0, y, DECK.edge);
    const pane = glassPane(long, 0.76);
    pane.position.set((railTo + start) / 2, 0.44, 0);
    rail.add(bake(bars), pane);
    root.add(rail);
    rails.push({ object: rail, floor });
  });
  for (const x of [-3.35, 2.75]) {
    const post = new three.Group();
    add(post, new CylinderGeometry(0.08, 0.08, LEVEL[2] - 0.1, 18), "#ffffff", 0, (LEVEL[2] - 0.1) / 2, 0);
    for (const y of [0, LEVEL[1]]) add(post, new CylinderGeometry(0.12, 0.12, 0.1, 18), look.trim, 0, y + 0.05, 0);
    const pillar = bake(post);
    pillar.position.set(x, 0, DECK.edge - 0.12);
    root.add(pillar);
    inTheWay.push({ object: pillar, x, z: DECK.edge - 0.12, r: 0.6 });
  }
  /* Tall windows high in the open hall. */
  for (const s of [-1, 1]) for (const z of [0.6, 3]) {
    const x = s < 0 ? HALL.left + 0.03 : HALL.right - 0.03;
    add(hall, new BoxGeometry(0.06, 3.2, 1.3), "#ffffff", x, 5.6, z);
    add(hall, new BoxGeometry(0.03, 3, 1.1), "#b9d9f2", x - s * 0.03, 5.6, z);
    add(hall, new BoxGeometry(0.05, 3, 0.05), "#ffffff", x - s * 0.03, 5.6, z);
    for (const y of [4.9, 6.3]) add(hall, new BoxGeometry(0.05, 0.05, 1.1), "#ffffff", x - s * 0.03, y, z);
  }
  const building = bake(hall);
  building.castShadow = false;
  building.receiveShadow = true;
  root.add(building);
  /* The roof is lit from within: no light of ours reaches its underside. */
  const roof = new three.Mesh(new PlaneGeometry(width, depth), new three.MeshBasicMaterial({ color: new three.Color(look.air).lerp(new three.Color("#ffffff"), 0.3) }));
  roof.position.set(cx, HALL.height, mid);
  roof.rotation.x = Math.PI / 2;
  root.add(roof);

  /* A long wall of books by the reading corner. */
  const wallOfBooks = buildBookcase(kit, { width: 3.4, rows: 5, bays: 3, seed: 21 });
  wallOfBooks.position.set(HALL.right - 0.18, 0, 2.4);
  wallOfBooks.rotation.y = -Math.PI / 2;

  /* The staircase: real steps, a landing half-way, rails and glass on both sides. */
  const stairs = new three.Group();
  const stepDeep = (STAIRS.turn - STAIRS.back) / STAIRS.steps;
  const stepHigh = STOREY / 2 / STAIRS.steps;
  const run = Math.hypot(STAIRS.turn - STAIRS.back, STOREY / 2);
  const slope = Math.atan2(STOREY / 2, STAIRS.turn - STAIRS.back);
  const between = (STAIRS.inner + STAIRS.outer) / 2;
  const stairGlass = new three.Group();
  for (const y of [LEVEL[0], LEVEL[1]]) {
    for (const [x, from, way] of [[STAIRS.inner, y, 1], [STAIRS.outer, y + STOREY / 2, -1]] as const) {
      for (let i = 0; i < STAIRS.steps; i++) {
        const z = way > 0 ? STAIRS.back + (i + 0.5) * stepDeep : STAIRS.turn - (i + 0.5) * stepDeep;
        add(stairs, new BoxGeometry(STAIRS.wide, 0.05, stepDeep + 0.03), look.floor[i % 2], x, from + (i + 1) * stepHigh - 0.025, z);
        add(stairs, new BoxGeometry(STAIRS.wide - 0.04, stepHigh, 0.02), "#ffffff", x, from + (i + 0.5) * stepHigh - 0.02, z - (way * stepDeep) / 2);
      }
      const middle = [from + STOREY / 4, (STAIRS.back + STAIRS.turn) / 2] as const;
      for (const side of [-1, 1]) {
        const at = x + (side * STAIRS.wide) / 2;
        add(stairs, new BoxGeometry(0.05, 0.24, run), look.trim, at, middle[0] - 0.02, middle[1]).rotation.x = -way * slope;
        /* A rail on the open side and one down the middle. */
        if (side < 0) continue;
        add(stairs, new CylinderGeometry(0.032, 0.032, run, 10), look.trim, at, middle[0] + 0.86, middle[1]).rotation.x = way * (Math.PI / 2 - slope);
        for (let i = 0; i <= 5; i++) {
          const k = i / 5;
          add(stairs, new CylinderGeometry(0.013, 0.013, 0.86, 6), "#ffffff", at, from + (k * STOREY) / 2 + 0.43, way > 0 ? STAIRS.back + k * (STAIRS.turn - STAIRS.back) : STAIRS.turn - k * (STAIRS.turn - STAIRS.back));
        }
      }
    }
    /* The landing, with its own rail to the hall. */
    const half = y + STOREY / 2;
    const deep = STAIRS.front - STAIRS.turn;
    const wide = STAIRS.inner - STAIRS.outer + STAIRS.wide;
    add(stairs, new BoxGeometry(wide, 0.1, deep), look.floor[0], between, half - 0.05, STAIRS.turn + deep / 2);
    add(stairs, new BoxGeometry(wide + 0.04, 0.14, 0.05), look.trim, between, half - 0.06, STAIRS.front);
    add(stairs, new CylinderGeometry(0.032, 0.032, wide, 10), look.trim, between, half + 0.86, STAIRS.front).rotation.z = Math.PI / 2;
    add(stairs, new CylinderGeometry(0.032, 0.032, deep, 10), look.trim, between + wide / 2, half + 0.86, STAIRS.turn + deep / 2).rotation.x = Math.PI / 2;
    for (let i = 0; i <= 6; i++) add(stairs, new CylinderGeometry(0.013, 0.013, 0.86, 6), "#ffffff", between - wide / 2 + 0.03 + ((wide - 0.06) * i) / 6, half + 0.43, STAIRS.front);
    const pane = glassPane(wide, 0.74);
    pane.position.set(between, half + 0.44, STAIRS.front);
    stairGlass.add(pane);
    add(stairs, new CylinderGeometry(0.06, 0.06, STOREY / 2 - 0.1 + (y ? STOREY / 2 : 0), 14), "#ffffff", between + wide / 2 - 0.05, half - 0.1 - (STOREY / 2 - 0.1 + (y ? STOREY / 2 : 0)) / 2, STAIRS.front - 0.06);
  }
  const staircase = new three.Group();
  staircase.add(bake(stairs), stairGlass);
  root.add(staircase);
  inTheWay.push({ object: staircase, x: between, z: -0.6, r: 1.3 });

  /* The lift: a glass shaft, and a cabin that goes where Koda goes. */
  const shaft = new three.Group();
  const top = HALL.height - 0.3;
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(shaft, new CylinderGeometry(0.035, 0.035, top, 10), look.trim, (x * LIFT.w) / 2, top / 2, (z * LIFT.w) / 2);
  for (const y of [0.03, LEVEL[1] - 0.04, LEVEL[2] - 0.04, top]) for (const s of [-1, 1]) {
    add(shaft, new BoxGeometry(LIFT.w, 0.06, 0.06), look.trim, 0, y, (s * LIFT.w) / 2);
    add(shaft, new BoxGeometry(0.06, 0.06, LIFT.w), look.trim, (s * LIFT.w) / 2, y, 0);
  }
  const frame = bake(shaft);
  frame.position.set(LIFT.x, 0, LIFT.z);
  frame.castShadow = false;
  root.add(frame);
  const cabin = new three.Group();
  const box = new three.Group();
  add(box, new CylinderGeometry(0.58, 0.58, 0.07, 32), "#ffffff", 0, 0.035, 0);
  add(box, new CylinderGeometry(0.58, 0.58, 0.09, 32), look.trim, 0, 2.3, 0);
  cabin.add(bake(box));
  const wall = new three.Mesh(new CylinderGeometry(0.57, 0.57, 2.2, 32, 1, true), new three.MeshBasicMaterial({ color: "#c7e2fb", transparent: true, opacity: 0.24, side: three.DoubleSide, depthWrite: false }));
  wall.position.y = 1.15;
  cabin.add(wall);
  cabin.position.set(LIFT.x, 0, LIFT.z);
  root.add(cabin);
  inTheWay.push({ object: frame, x: LIFT.x, z: LIFT.z, r: 0.8 }, { object: cabin, x: LIFT.x, z: LIFT.z, r: 0.8 });

  /* A window at the back of each floor. */
  const windows = LEVEL.map((y) => {
    const w = buildRainyWindow(kit, { width: 1.7, height: 1.05, drops: 34 });
    w.root.position.set(0, y + 0.8, HALL.back + 0.02);
    return w;
  });

  /* The reading corners. */
  const corners = cornersOf(design);
  const lamps: ((amount: number) => void)[] = [];
  type Solid = { x: number; z: number; r: number } | { x: number; z: number; w: number; d: number; yaw?: number };
  const solids: Solid[][] = LEVEL.map((_, floor) => CASES.filter((c) => c.floor === floor).map((c) => ({ x: c.x, z: c.z, w: CASE.width, d: CASE.depth, yaw: c.yaw })));
  const targets = new Map<string, Object3D>();
  const backdrops = new Set<string>();
  for (const c of corners) {
    const g = kit.group(c.x, LEVEL[c.floor], c.z);
    const light = PLACES[c.id].build(kit, g);
    if (light) lamps.push(light);
    for (const s of PLACES[c.id].solids) solids[c.floor].push({ ...s, x: c.x + s.x, z: c.z + s.z });
    inTheWay.push({ object: g, x: c.x, z: c.z, r: 1, floor: c.floor });
    targets.set(`place:${c.id}`, g);
    backdrops.add(`place:${c.id}`);
  }
  for (const [id, object] of [["lift", frame], ["stairs", staircase]] as const) {
    targets.set(id, object);
    backdrops.add(id);
  }

  /* The librarian's desk facing the door, a globe, plants. */
  const desk = buildLibraryDesk(kit, { width: DESK.width });
  desk.position.set(DESK.x, 0, DESK.z);
  solids[0].push({ x: between, z: (STAIRS.back + STAIRS.front) / 2, w: 2 * STAIRS.wide + 0.2, d: STAIRS.front - STAIRS.back - 0.1 });
  solids[0].push({ x: DESK.x, z: DESK.z - 0.3, w: DESK.width + 0.1, d: 1.3 }, { x: LIFT.x, z: LIFT.z, w: LIFT.w, d: LIFT.w }, { x: -3.35, z: DECK.edge - 0.12, r: 0.13 }, { x: 2.75, z: DECK.edge - 0.12, r: 0.13 });
  inTheWay.push({ object: desk, x: DESK.x, z: DESK.z, r: 0.9, floor: 0 });
  solids[1].push({ x: -3.35, z: DECK.edge - 0.12, r: 0.13 }, { x: 2.75, z: DECK.edge - 0.12, r: 0.13 });
  const globe = buildGlobe(kit);
  globe.position.set(1.65, 0, -2.75);
  solids[0].push({ x: 1.65, z: -2.75, r: 0.34 });
  inTheWay.push({ object: globe, x: 1.65, z: -2.75, r: 0.35, floor: 0 });
  for (const [x, z, floor] of [[-1.6, -2.75, 0], [4.1, 4.7, 0], [-6.1, 4.7, 0], [-6.25, -5.75, 1], [-6.25, -5.75, 2]]) {
    const plant = buildPottedPlant(kit, look.pot);
    plant.position.set(x, LEVEL[floor], z);
    solids[floor].push({ x, z, r: 0.28 });
    inTheWay.push({ object: plant, x, z, r: 0.3, floor });
  }

  /* The bookcases. The middle rows wait for covers; a second set of spines fills each until Koda is on that floor, and after when there are no covers for it. */
  interface Case { stand: Group; filler: Object3D[]; sign: Group; shelf: HallShelf | null }
  const cases: Case[] = CASES.map((c, i) => {
    const stand = kit.group(c.x, LEVEL[c.floor], c.z);
    stand.rotation.y = c.yaw;
    const wood = buildBookcase(kit, { width: CASE.width, rows: CASE.rows, seed: 3 + i, clear: [...COVER_ROWS] });
    const filler = COVER_ROWS.map((row) => {
      const spines = buildBookcase(kit, { width: CASE.width - 0.08, rows: CASE.rows, seed: 50 + i * 2 + row, clear: [0, 1, 2, 3].filter((n) => n !== row) });
      /* Only its books are wanted. */
      for (const part of [...spines.children]) if (!(part as { isInstancedMesh?: boolean }).isInstancedMesh) { part.removeFromParent(); disposeTree(part); }
      return spines;
    });
    const sign = new three.Group();
    stand.add(wood, ...filler, sign);
    return { stand, filler, sign, shelf: null };
  });

  /** Words on a coloured board, or null where nothing can be drawn (tests). */
  const picture = (w: number, h: number, paint: (pen: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const pen = canvas.getContext?.("2d");
    if (!pen) return null;
    paint(pen);
    const map = new three.CanvasTexture(canvas);
    map.colorSpace = three.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  };
  const FONT = "system-ui, 'Noto Sans Khmer', 'Khmer MN', sans-serif";
  /** The biggest size (down to `least`) at which the words fit on one line. */
  const fit = (pen: CanvasRenderingContext2D, text: string, size: number, least: number, room: number) => {
    for (; size > least; size -= 2) {
      pen.font = `800 ${size}px ${FONT}`;
      if (pen.measureText(text).width <= room) break;
    }
    pen.font = `800 ${size}px ${FONT}`;
  };

  const clearSign = (sign: Group) => {
    for (const part of [...sign.children]) {
      ((part as Mesh).material as MeshStandardMaterial).map?.dispose();
      part.removeFromParent();
      disposeTree(part);
    }
  };
  const HEIGHT = CASE.rows * 0.5 + 0.14;
  const hangSign = (c: Case, shelf: HallShelf) => {
    clearSign(c.sign);
    const board = add(c.sign, new RoundedBoxGeometry(CASE.width + 0.06, 0.32, 0.1, 3, 0.05), shelf.colour, 0, HEIGHT + 0.17, 0.08, flat);
    board.material = (board.material as MeshStandardMaterial).clone();
    const map = picture(512, 100, (pen) => {
      pen.fillStyle = "#ffffff";
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      fit(pen, shelf.name, 62, 26, 484);
      pen.fillText(shelf.name, 256, 53, 492);
    });
    if (!map) return;
    const words = new three.Mesh(new PlaneGeometry(CASE.width, (CASE.width * 100) / 512), new three.MeshBasicMaterial({ map, transparent: true }));
    words.position.set(0, HEIGHT + 0.17, 0.135);
    c.sign.add(words);
  };

  interface OnShelf { book: HallBook; case: number; front: Mesh; holder: Group; colour: string }
  const standing = new Map<string, OnShelf>();
  /** Books still to put out: one a frame, so opening the library never stutters. */
  let waiting: { book: HallBook; case: number; cell: number }[] = [];
  let taken: string | null = null;
  /** The floor Koda is on, and how high its ground is just now (between floors on the stairs or in the lift). */
  let level: LibraryFloor = 0;
  let base = 0;

  const drop = (thing: OnShelf) => {
    thing.holder.removeFromParent();
    thing.holder.traverse((n) => ((n as Mesh).material as MeshStandardMaterial | undefined)?.map?.dispose());
    disposeTree(thing.holder);
    standing.delete(thing.book.id);
    targets.delete(`book:${thing.book.id}`);
  };
  const paintCover = (book: HallBook, colour: string, art: HTMLImageElement | null) => picture(216, 296, (pen) => {
    pen.fillStyle = "#ffffff";
    pen.fillRect(0, 0, 216, 296);
    pen.fillStyle = colour;
    pen.globalAlpha = 0.16;
    pen.fillRect(0, 0, 216, 204);
    pen.globalAlpha = 1;
    if (art?.width) {
      const k = Math.max(216 / art.width, 204 / art.height);
      const w = 216 / k, h = 204 / k;
      pen.drawImage(art, (art.width - w) / 2, (art.height - h) / 2, w, h, 0, 0, 216, 204);
    }
    pen.fillStyle = colour;
    pen.fillRect(0, 204, 216, 8);
    pen.fillStyle = "#2e1065";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    /* Two lines at most, broken at a space when there is one. */
    const words = book.title.split(" ");
    pen.font = `800 27px ${FONT}`;
    let first = "";
    while (words.length && pen.measureText(`${first} ${words[0]}`).width <= 200) first = `${first} ${words.shift()}`.trim();
    const lines = [first, words.join(" ")].filter(Boolean);
    lines.forEach((line, i) => {
      fit(pen, line, 27, 17, 200);
      pen.fillText(line, 108, lines.length === 1 ? 254 : 236 + i * 34, 204);
    });
  });
  const put = ({ book, case: at, cell }: { book: HallBook; case: number; cell: number }) => {
    const shelf = cases[at].shelf;
    if (!shelf) return;
    const holder = new three.Group();
    holder.position.set(cellX(cell), 0.1 + COVER_ROWS[Math.floor(cell / COLS)] * 0.5 + COVER.h / 2, 0.06);
    holder.rotation.x = -0.09;
    const block = new three.Mesh(new BoxGeometry(COVER.w, COVER.h, 0.035), new three.MeshStandardMaterial({ color: shelf.colour, roughness: 0.7 }));
    const front = new three.Mesh(new PlaneGeometry(COVER.w - 0.008, COVER.h - 0.008), new three.MeshStandardMaterial({ color: "#ffffff", roughness: 0.65 }));
    front.position.z = 0.0185;
    holder.add(block, front);
    const show = (art: HTMLImageElement | null) => {
      const map = paintCover(book, shelf.colour, art);
      if (!map) return;
      front.material.map?.dispose();
      front.material.map = map;
      front.material.needsUpdate = true;
    };
    show(null);
    void coverImage(book.picture).then((art) => art && standing.get(book.id)?.holder === holder && show(art)).catch(() => { /* the title is on it */ });
    holder.visible = book.id !== taken;
    cases[at].stand.add(holder);
    standing.set(book.id, { book, case: at, front, holder, colour: shelf.colour });
    targets.set(`book:${book.id}`, holder);
  };

  /** Covers stand out only on the floor Koda is on: the others show their spines, and a phone holds a third of the pictures. */
  const stock = () => {
    for (const thing of [...standing.values()]) drop(thing);
    waiting = [];
    cases.forEach((c, i) => {
      const out = c.shelf !== null && CASES[i].floor === level;
      c.filler.forEach((row, n) => (row.visible = !out || c.shelf!.books.length <= n * COLS));
      if (out) c.shelf!.books.slice(0, PER_CASE).forEach((b, cell) => waiting.push({ book: b, case: i, cell }));
    });
  };

  camera.position.set(VIEW.from.x, VIEW.from.y, VIEW.from.z);
  camera.lookAt(VIEW.at.x, VIEW.at.y, VIEW.at.z);
  camera.fov = VIEW.fov;
  camera.updateProjectionMatrix();

  /* Koda comes in by the door. */
  const small = new three.Group();
  small.scale.setScalar(KODA);
  root.add(small);
  small.add(avatar.root);
  const koda = createActor(motion ? DOOR : MIDDLE, motion ? Math.PI : 0, "planted", { expressive: motion });
  const RADIUS = 0.3;
  const floors = solids.map((list, i) => ({ solids: list, radius: RADIUS, area: { left: HALL.left, right: HALL.right, back: HALL.back, front: i ? DECK.edge : HALL.front } }));
  const stepOnto = (floor: LibraryFloor) => {
    const moved = floor !== level;
    level = floor;
    base = LEVEL[floor];
    koda.solids(floors[floor].solids, { radius: RADIUS, area: floors[floor].area });
    if (moved) stock();
  };
  stepOnto(0);
  koda.restFacing(0);

  let trip = 0;
  let seated: Seat | null = null;
  /** Sitting down, getting up, on the stairs or in the lift: finished before anything else is asked of Koda. */
  let settling: Promise<void> | null = null;
  const settle = async (work: () => Promise<void>) => {
    settling = work();
    await settling;
    settling = null;
  };
  const getUp = () => {
    const from = seated;
    if (!from) return Promise.resolve();
    seated = null;
    return settle(async () => {
      koda.ghost(true);
      await koda.standUp();
      await koda.walkPath([{ ...from.from, y: 0 }]);
      koda.ghost(false);
    });
  };
  /** The lift's trip under way: `base` glides to the floor asked for. */
  let ride: { from: number; to: number; t: number; seconds: number; done(): void } | null = null;
  const takeLift = (floor: LibraryFloor) => settle(async () => {
    const steps = Math.abs(floor - level);
    koda.ghost(true);
    await koda.walkPath([{ x: LIFT.x, y: 0, z: LIFT.z }], PACE);
    await koda.face(floor ? Math.PI : 0);
    await new Promise<void>((done) => (ride = { from: base, to: LEVEL[floor], t: 0, seconds: 0.4 + steps * LIFT_SECONDS, done }));
    ride = null;
    stepOnto(floor);
    await koda.walkPath([liftDoor(floor)], PACE);
    koda.ghost(false);
  });
  /** On the stairs: `base` follows the steps, from this lower floor. */
  let climbing: number | null = null;
  const takeStairs = (floor: LibraryFloor) => settle(async () => {
    const up = floor > level;
    koda.ghost(true);
    climbing = LEVEL[Math.min(floor, level)];
    await koda.walkPath(up ? [...STAIR_PATH, STAIR_HEAD] : [...STAIR_PATH].reverse().concat(STAIR_FOOT), CLIMB);
    climbing = null;
    stepOnto(floor);
    koda.ghost(false);
  });
  const walk = (to: { x: number; z: number }) => koda.walkPath(floorRoute(koda.pose(), to, floors[level]), PACE);
  /** Walk there, by the stairs to the next floor or the lift past it (or as asked); false when a newer trip took over. `arrived`: on the right floor. */
  const goTo = async (to: { x: number; z: number }, floor: LibraryFloor, yaw: number | null, arrived?: () => void, by?: "stairs" | "lift") => {
    const mine = ++trip;
    if (!motion) {
      seated = null;
      stepOnto(floor);
      koda.place({ x: to.x, y: 0, z: to.z }, yaw ?? 0);
      arrived?.();
      return true;
    }
    while (settling) await settling;
    if (mine !== trip) return false;
    koda.restFacing(null);
    await getUp();
    if (mine !== trip) return false;
    if (level !== floor) {
      const steps = by !== "lift" && Math.abs(level - floor) === 1;
      await walk(steps ? (floor > level ? STAIR_FOOT : STAIR_HEAD) : liftDoor(level));
      if (mine !== trip) return false;
      await (steps ? takeStairs : takeLift)(floor);
      if (mine !== trip) return false;
    }
    arrived?.();
    await walk(to);
    if (mine !== trip) return false;
    if (yaw !== null) {
      koda.restFacing(yaw);
      await koda.face(yaw);
    }
    return mine === trip;
  };
  /** Hips on the seat: the seat's height in Koda's own (smaller) size. */
  const onSeat = (s: Seat) => ({ x: s.x, y: s.y + 0.44 * (1 - KODA), z: s.z });
  const sit = async (seat: Seat) => {
    if (seated?.place === seat.place) return true;
    if (!motion) {
      ++trip;
      stepOnto(seat.floor);
      seated = seat;
      koda.place({ ...before(seat, seat.out), y: 0 }, seat.yaw);
      void koda.sitDown(onSeat(seat));
      for (let i = 0; i < 60; i++) koda.step(1 / 30);
      return true;
    }
    if (!(await goTo(seat.from, seat.floor, null))) return false;
    seated = seat;
    await settle(async () => {
      koda.ghost(true);
      await koda.walkPath([before(seat, seat.out)]);
      koda.restFacing(seat.yaw);
      await koda.face(seat.yaw);
      await koda.sitDown(onSeat(seat));
      koda.ghost(false);
    });
    return seated?.place === seat.place;
  };
  void goTo(MIDDLE, 0, 0).then((there) => there && trip === 1 && motion && void koda.waveHello(1.2));

  /* The book in Koda's paws: taken off the shelf, hugged on the way, opened on the seat. */
  const book = buildOpenBook(kit);
  const paws = createBookHands(three, avatar.root, book, motion);
  const putBack = () => {
    const old = taken && standing.get(taken);
    if (old) old.holder.visible = true;
    taken = null;
    paws.give(false);
  };

  /* Company: others come in one at a time once the hall is up, each with their own look and book. */
  const company: Reader[] = [];
  const seats = readerSeats(corners, lowMemoryDevice() ? Math.min(3, design.readers) : design.readers);
  /* Real buddies come first: whoever of the company sits in their seat makes room. */
  let friendSeats: ReadonlySet<number> = new Set();
  const companyAt = new Map<number, { one: Reader; way: (typeof inTheWay)[number]; id: string }>();
  const makeRoom = (seat: number) => {
    const c = companyAt.get(seat);
    if (!c) return;
    const gone = friendSeats.has(seat);
    const i = inTheWay.indexOf(c.way);
    if (gone === i < 0) return;
    c.one.root.visible = !gone;
    if (gone) inTheWay.splice(i, 1);
    else inTheWay.push(c.way);
    if (gone) targets.delete(c.id);
    else targets.set(c.id, c.one.root);
  };
  const allSeats = readerSeats(corners, Infinity);
  const friends = createFriendActors(kit, {
    koda, me: avatar.root, root, camera, host, seats: allSeats, browsing: BROWSING, levels: LEVEL, most: lowMemoryDevice() ? 4 : 8, size: KODA,
    onSeats(taken) {
      friendSeats = taken;
      for (const seat of companyAt.keys()) makeRoom(seat);
    },
    onCome(id, object, at) {
      inTheWay.push({ object, x: at.x, z: at.z, r: 0.45, floor: at.floor });
      targets.set(`friend:${id}`, object);
    },
    onGo(id, object) {
      const i = inTheWay.findIndex((t) => t.object === object);
      if (i >= 0) inTheWay.splice(i, 1);
      targets.delete(`friend:${id}`);
    },
  });
  const invite = async () => {
    const people = [
      { x: DESK.x, y: 0, z: DESK.z - 0.62, yaw: 0, floor: 0, avatar: "owl" as const, standing: true },
      ...seats.map((s, i) => ({ x: s.x, y: s.y, z: s.z, yaw: s.yaw, floor: s.floor as number, avatar: KODA_AVATAR_IDS[(i * 3 + 1) % KODA_AVATAR_IDS.length], standing: false })),
    ];
    for (const [i, p] of people.entries()) {
      const one = await createReader(kit, { avatar: p.avatar, outfit: companyOutfit(i), book: COMPANY_BOOKS[i % COMPANY_BOOKS.length], standing: p.standing }, gone.signal, i).catch(() => null);
      if (gone.signal.aborted) return one?.dispose();
      if (!one) continue;
      one.root.position.set(p.x, p.y + LEVEL[p.floor], p.z);
      one.root.rotation.y = p.yaw;
      one.root.scale.setScalar(p.standing ? 0.95 : KODA);
      root.add(one.root);
      company.push(one);
      const way = { object: one.root, x: p.x, z: p.z, r: 0.45, floor: p.floor };
      inTheWay.push(way);
      targets.set(`reader:${i}`, one.root);
      if (i > 0) {
        companyAt.set(i - 1, { one, way, id: `reader:${i}` });
        makeRoom(i - 1);
      }
    }
  };
  void invite();

  const light = { phase: undefined as DayPhase | undefined, lamp: 0 };
  let shown: DayPhase = "day";
  const sky = createSkyLight(three, {
    scene, hemi, sun, motion, looks: LIGHT,
    get fixed() { return light.phase; },
    onPhase(phase) {
      shown = phase;
      for (const w of windows) w.setPhase(phase);
    },
  });
  light.lamp = LAMP[shown];
  for (const l of lamps) l(light.lamp);

  let here: string | null = null;
  let along = false;
  let wide = false;
  let withKoda = true;
  let low = 0;
  let lower = false;
  let breath: (() => number) | null = null;
  let calm = 0;
  let pageTime = 0;
  let pages = 0;
  let lookUp = 0;
  let clock = 0;
  /** Seconds on the seat. */
  let sat = 0;
  const eye = () => {
    const p = koda.pose();
    return { x: p.x * Math.min(1, 0.72 + 0.05 * Math.abs(p.x)), y: base + LOOK_UP - low, z: p.z };
  };
  const caseOf = (id: string) => cases.findIndex((c) => c.shelf?.id === id);
  const goToCase = async (i: number) => {
    const c = CASES[i];
    withKoda = true;
    const yaw = c.yaw * 0.86;
    const spot = fromCase(i, c.side * 0.2, 0.3);
    /* The view rides along to the right floor, then goes ahead to the shelf: the child sees the books at once. */
    const wanted = here;
    const look = () => {
      if (here !== wanted) return;
      withKoda = false;
      view.flyTo({ ...spot, y: LEVEL[c.floor] + 0.62 }, SHELF_ZOOM, yaw);
    };
    if (level === c.floor) look();
    return goTo(fromCase(i, c.side * 1.15, 0.8), c.floor, yaw, level === c.floor ? undefined : look);
  };
  const clearTheView = () => {
    const i = here === null ? -1 : caseOf(here);
    const from = camera.position;
    /* Nothing across the front of a shelf or a seat being looked at. */
    const near = i >= 0 ? CASES[i].floor : seated && !withKoda ? seated.floor : null;
    for (const { object, floor } of rails) object.visible = near !== floor;
    for (const thing of inTheWay) {
      if (i < 0 || (thing.floor !== undefined && thing.floor !== CASES[i].floor)) {
        thing.object.visible = true;
        continue;
      }
      /* How near the line from the eye to the shelf it stands (also just behind the eye). */
      const dx = CASES[i].x - from.x, dz = CASES[i].z - from.z;
      const k = Math.max(-0.1, Math.min(0.85, ((thing.x - from.x) * dx + (thing.z - from.z) * dz) / (dx * dx + dz * dz || 1)));
      thing.object.visible = Math.hypot(from.x + dx * k - thing.x, from.z + dz * k - thing.z) > thing.r + 0.35;
    }
  };
  const watchSeat = (seat: Seat) => {
    withKoda = false;
    if (along) {
      /* A wide, low window (a phone held upright) needs a closer look than a tall one. */
      wide = camera.aspect > 1.1;
      view.flyTo({ x: seat.x, y: LEVEL[seat.floor] + (wide ? 0.82 : 0.9), z: seat.z }, wide ? 2.9 : 1.75, 0);
      return;
    }
    view.flyTo({ x: seat.x * 0.9, y: LEVEL[seat.floor] + 1 - (lower ? 0.55 : 0), z: seat.z }, SEAT_ZOOM, 0);
  };

  let whole = false;
  /** Back to Koda, unless the child is watching the whole library. */
  const toKoda = () => {
    withKoda = true;
    if (!whole) view.flyTo(eye(), 1, 0);
  };

  const handle: LibraryHallHandle = {
    pickables: () => targets,
    backdrops: () => backdrops,
    frame: 0.86,
    orbit: {
      target: VIEW.at, yawLimit: 0.7, minPitch: 0.04, maxPitch: 0.42,
      zoom: { min: WHOLE_ZOOM, max: 3 }, whole: { x: cx, y: 3, z: -1.5 }, bounds: { minX: -5.6, maxX: 3.6, minZ: -6, maxZ: 4.2 }, ceiling: HALL.height - 0.3,
    },
    floorHeight: () => LEVEL[level],
    onView({ zoom }) {
      if (whole === zoom < WHOLE_FROM) return;
      whole = !whole;
      handle.onWhole?.(whole);
    },
    seeAll(on) {
      here = null;
      withKoda = true;
      view.flyTo(eye(), on ? WHOLE_ZOOM : 1, 0);
    },
    follow: () => (withKoda ? eye() : null),
    setShelves(next) {
      cases.forEach((c, i) => {
        if (c.shelf) {
          targets.delete(`shelf:${c.shelf.id}`);
          backdrops.delete(`shelf:${c.shelf.id}`);
        }
        c.shelf = next.find((s) => s.floor * SHELVES_PER_FLOOR + s.spot === i) ?? null;
        clearSign(c.sign);
        if (!c.shelf) return;
        hangSign(c, c.shelf);
        targets.set(`shelf:${c.shelf.id}`, c.stand);
        backdrops.add(`shelf:${c.shelf.id}`);
      });
      stock();
    },
    goFloor(to) {
      const by = typeof to === "string" ? to : undefined;
      const floor = typeof to !== "string" ? to : to === "lift" ? (((level + 1) % 3) as LibraryFloor) : level === 2 ? 1 : ((level + 1) as LibraryFloor);
      here = null;
      putBack();
      toKoda();
      void goTo(floor ? { x: -0.5, z: -2.6 } : MIDDLE, floor, 0, undefined, by);
      return floor;
    },
    visit(id) {
      if (id === here && !taken) return;
      here = id;
      const i = id === null ? -1 : caseOf(id);
      if (i < 0) {
        withKoda = true;
        view.flyTo(eye(), 1, 0);
        if (!seated) koda.restFacing(0);
        return;
      }
      putBack();
      void goToCase(i);
    },
    async take(id) {
      putBack();
      const i = cases.findIndex((c) => c.shelf?.books.some((b) => b.id === id));
      if (i >= 0) {
        here = cases[i].shelf!.id;
        if (!(await goToCase(i))) return;
      }
      taken = id;
      /* Just arrived on this floor: this one is put out first. */
      const late = waiting.find((w) => w.book.id === id);
      if (late) {
        waiting = waiting.filter((w) => w !== late);
        put(late);
        standing.get(id)!.holder.visible = true;
      }
      const thing = standing.get(id);
      if (!thing || i < 0) return paws.give(true);
      book.setCover(thing.colour, (thing.front.material as MeshStandardMaterial).map);
      const lifted = () => void (thing.holder.visible = false);
      const middle = thing.holder.getWorldPosition(new three.Vector3());
      const c = CASES[i];
      if (motion) {
        await koda.walkPath([beforeBook(i, thing.holder.position.x)], PACE);
        if (taken !== id) return;
        await koda.face(c.yaw + Math.PI);
        if (taken !== id) return;
      }
      await paws.take(middle, c.yaw, lifted);
      if (taken !== id) return;
      koda.restFacing(c.yaw);
      if (motion) await koda.face(c.yaw);
    },
    async returnBook() {
      const id = taken;
      here = null;
      withKoda = true;
      view.flyTo(eye(), 1, 0);
      const i = cases.findIndex((c) => c.shelf?.books.some((b) => b.id === id));
      const cell = i < 0 ? -1 : cases[i].shelf!.books.findIndex((b) => b.id === id);
      if (!id || i < 0 || cell >= PER_CASE) {
        putBack();
        void getUp();
        return;
      }
      const c = CASES[i];
      if (!(await goTo(beforeBook(i, cellX(cell)), c.floor, c.yaw + Math.PI))) return;
      const mine = trip;
      const thing = standing.get(id);
      if (thing) await paws.putBack(thing.holder.getWorldPosition(new three.Vector3()), c.yaw, () => void (thing.holder.visible = true));
      if (taken === id) putBack();
      if (mine !== trip) return;
      koda.restFacing(c.yaw);
      if (motion) await koda.face(c.yaw);
    },
    setFriends: (next, greeting) => friends.set(next, greeting),
    greet: (id) => friends.greet(id),
    readAlong(on) {
      along = on;
      if (seated && !withKoda) watchSeat(seated);
    },
    turnPage(back) {
      if (book.turn(back)) pages += 1;
      pageTime = 0;
      lookUp = 0;
    },
    async sitAt(place) {
      here = null;
      const seat = kodaSeat(corners.find((c) => c.id === place) ?? corners[0]);
      withKoda = true;
      if (seated?.place !== seat.place) view.flyTo(eye(), 1, 0);
      if (!paws.has()) paws.give(true);
      if (!(await sit(seat))) return;
      watchSeat(seat);
      pageTime = 0;
    },
    setRest(next) {
      breath = next;
      if (!next) return;
      here = null;
      const seat = seated ?? kodaSeat(corners.find((c) => c.floor === level) ?? corners[0]);
      if (!seated) {
        withKoda = true;
        view.flyTo(eye(), 1, 0);
      }
      void sit(seat).then((there) => there && breath && watchSeat(seat));
    },
    setRaining(on) {
      for (const w of windows) w.setRaining(on);
    },
    makeRoom(on) {
      lower = on;
      if (seated && !withKoda && !here) watchSeat(seated);
    },
    holdPhase(phase) {
      light.phase = phase ?? undefined;
    },
    tapKoda() {
      if (seated) lookUp = LOOK_UP_SECONDS;
      else if (motion && koda.pose().speed < 0.2) void koda.waveHello(1.1);
    },
    tapGround(at) {
      if (here || settling || breath || at.x < HALL.left || at.x > HALL.right || at.z < HALL.back || at.z > (level ? DECK.edge : HALL.front)) return false;
      withKoda = true;
      if (seated) {
        putBack();
        toKoda();
      }
      void goTo(at, level, 0);
      return true;
    },
    update(dt) {
      clock += dt;
      const next = waiting.shift();
      if (next) put(next);
      for (const w of windows) w.update(dt);
      sky.update(dt);
      light.lamp = motion ? ease(light.lamp, LAMP[shown], dt / 2.5) : LAMP[shown];
      for (const l of lamps) l(light.lamp);
      low = motion ? ease(low, lower ? PANEL_DROP : 0, dt * 2.5) : lower ? PANEL_DROP : 0;
      for (const one of company) one.update(dt);
      if (along && seated && !withKoda && wide !== camera.aspect > 1.1) watchSeat(seated);
      clearTheView();

      if (ride) {
        ride.t = Math.min(1, ride.t + dt / ride.seconds);
        base = ride.from + (ride.to - ride.from) * ride.t * ride.t * (3 - 2 * ride.t);
        if (ride.t === 1) ride.done();
      }
      const pose = koda.step(dt);
      if (climbing !== null) base = climbing + stairHeight(pose.x, pose.z);
      if (small.position.y !== base) lightFloor(base);
      small.position.y = base;
      /* The lift waits on Koda's floor. */
      if (climbing === null) cabin.position.y = base;
      sat = seated ? sat + dt : 0;
      /* Koda greets buddies, but reading is never disturbed: only on sitting down beside one. */
      const hello = friends.update(dt, whole ? null : level, {
        floor: level, seated: seated !== null, far: withKoda && !seated,
        free: !settling && !breath && (seated ? sat < HELLO_FROM_SEAT : !paws.has() && paws.reaching() === 0),
      });
      const down = pose.sit > 0.9 && seated !== null;
      const open = down && paws.has() && !breath;
      if (open && lookUp === 0 && motion && !along) {
        pageTime += dt;
        if (pageTime >= PAGE_SECONDS[pages % PAGE_SECONDS.length] && book.turn()) {
          pageTime = 0;
          pages += 1;
        }
      }
      book.update(dt);
      if (lookUp > 0) lookUp = Math.max(0, lookUp - dt);
      calm = motion ? ease(calm, breath && down ? 1 : 0, dt / 1.2) : breath && down ? 1 : 0;
      const full = breath && motion ? breath() : 0;
      const closed = lookUp > 0 ? 0 : calm;
      const grip = paws.update(dt, { sitting: pose.sit > 0.6, reading: open, lookingUp: lookUp > 0 });
      const k = grip.up;
      const reach = paws.reaching();
      const at = { x: pose.x / KODA, y: pose.y / KODA, z: pose.z / KODA };
      driveAvatar(avatar, { ...pose, ...at }, {
        /* One paw waves, the other keeps the book. */
        arms: !hello ? grip.arms : paws.has() ? withWave(grip.arms, hello) : hello.arms,
        armsBy: hello ? Math.max(grip.by, hello.armsBy) : grip.by,
        talk: Math.max(pose.talk, hello?.talk ?? 0),
        hold: pose.sit * 0.5,
        landing: pose.nod + k * 3.4 * (1 - (hello?.by ?? 0)) - reach * 1.2,
        headTurn: (pose.headTurn ?? 0) + (hello?.headTurn ?? 0) + (motion ? k * 0.07 * Math.sin(clock * 1.3) : 0),
        stretch: pose.stretch * (1 + reach * 0.035 + calm * (full * 0.07 - 0.015)),
        blink: Math.max(pose.blink, closed * 0.94),
        delight: Math.max(pose.delight, hello?.delight ?? 0, lookUp > 0 ? 0.32 * Math.sin((lookUp / LOOK_UP_SECONDS) * Math.PI) : 0),
      });
    },
    dispose() {
      gone.abort();
      sky.dispose();
      friends.dispose();
      for (const one of company) one.dispose();
      for (const thing of [...standing.values()]) drop(thing);
      for (const c of cases) clearSign(c.sign);
      small.remove(avatar.root);
      scene.remove(root);
      disposeTree(root);
    },
  };
  return handle;
};
