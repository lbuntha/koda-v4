import type { Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { KODA_AVATAR_IDS, kodaAvatarId } from "../../lib/kodaAvatarIds";
import { KODA_PORTRAITS } from "../../assets/models/kodaAvatars";
import type { WearableStyle } from "../../lib/wardrobe";
import { createActor } from "../../skills/kit/world3d/avatar/actor";
import { driveAvatar } from "../../skills/kit/world3d/avatar/drive";
import { goodsPiece } from "./goodsPiece";
import { buildGarment } from "../../skills/kit/world3d/avatar/garments";
import { bake } from "../../skills/kit/world3d/bake";
import { buildScooterPiece } from "../../skills/kit/world3d/props/scooter";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import { buildPottedPlant } from "../../skills/kit/world3d/props/readingNook";
import type { PlaceBuilder, PlaceHandle } from "../../skills/kit/world3d/World3D";
import type { Slot } from "../../components/shop/useDressUp";
import type { StoreDepartment, StoreDesign, StoreFloor } from "../../lib/storeDesign";
import { floorRoute } from "../../skills/kit/world3d/activities/floorRoute";
import { createReader, type Reader } from "../../skills/kit/world3d/avatar/reader";
import { lowMemoryDevice } from "../../skills/kit/world3d/perf";
import { companyOutfit } from "../company/companyOutfit";
import { createFriendActors } from "../company/friendActors";
import type { Greeting } from "../company/friendHello";
import type { FriendHere } from "../company/friendsHere";
import { buildDoor } from "../../skills/kit/world3d/props/door";
import { buildParts } from "../city/buildParts";
import { createWallPosters, type Poster, type PosterSpot } from "../city/wallPosters";
import { MALL_DOOR, MALL_GLASS, mallEntrance } from "./mallFront";
import { companySpots, HALL_SPOTS, kodaSpot, LOOKS, standsOf, type Stand } from "./departments";

/** One thing on a stand: a shop item, plus what its tag says. */
export interface Stock {
  id: string;
  kind: Slot;
  value: string;
  style?: WearableStyle;
  /** "150", "Free"… already in the child's language. */
  tag: string;
  owned: boolean;
}

/**
 * Koda's shopping centre: a ground floor and a first floor round an open hall,
 * an escalator between them, and stands with the real things for sale. Koda
 * walks anywhere on either floor (tap the floor), and the view goes along. Set
 * out as the owner's `design` says and filled with the stock it is given; it
 * knows nothing about coins or buying (ShopRoomPage does).
 */
export interface ShopRoomHandle extends PlaceHandle {
  setStock(stock: readonly Stock[]): void;
  /** Koda walks to a stand (up or down the escalator if need be) and the view settles on it; null: free to walk about again. */
  visit(id: Slot | null): void;
  /** Take the escalator to this floor. */
  goFloor(floor: StoreFloor): void;
  /** This thing comes off the shelf and turns, so the child can see all of it. */
  show(id: string | null): void;
  /** All the way out: the whole shop; or back to Koda. */
  seeAll(on: boolean): void;
  /** Told when the child has zoomed out to the whole shop, and when not. */
  onWhole?(whole: boolean): void;
  /** The buddies here now, by the stands they are at. A tap on one gives `friend:<id>`. */
  setFriends(friends: readonly FriendHere<StoreDepartment>[], greeting?: Greeting): void;
  /** The child tapped this buddy: Koda says hello. */
  greet(id: string): void;
  /** The mall's name (first) on the edge of the first floor, and posters in the hall. */
  setPosters(posters: readonly Poster[]): void;
  /** Just bought: a happy jump. */
  cheer(): void;
}

const ROOM = { left: -4, right: 4, back: -6.2, front: 5.4, height: 6.3 };
/** The first floor: a deck over the back half, open to the hall at the front. */
export const DECK = { y: 3.1, edge: -1.6, thick: 0.18 };
/** The escalator along the right wall: from the front of the hall up to the deck. */
const RIDE = { x: 2.75, w: 1.15, from: 2.5, to: DECK.edge - 0.05 };
const LEVEL = [0, DECK.y] as const;
/** Koda's size here. */
const KODA = 0.8;
/** Koda's middle (and the panel under it): where the view looks when Koda walks about. */
const LOOK_UP = 1.2;
const DOOR = { x: 0.4, y: 0, z: 4.4 };
/** On the pavement, in front of the automatic doors. */
const OUTSIDE = { x: DOOR.x, y: 0, z: ROOM.front + 1.7 };
/** The name over the hall, then the wall beside the escalator. */
const POSTERS: readonly PosterSpot[] = [
  { x: -0.95, y: DECK.y + 0.02, z: DECK.edge + 0.1, w: 2.9, yaw: 0, tall: 0.2 },
  ...[4.1, 2].map((z) => ({ x: ROOM.right - 0.07, y: 3, z, w: 1.7, yaw: -Math.PI / 2 })),
];
const MIDDLE = { x: 0.4, y: 0, z: 1.7 };
const VIEW = { at: { x: DOOR.x, y: LOOK_UP, z: DOOR.z - 1.2 }, from: { x: DOOR.x, y: 3.15, z: DOOR.z + 7.7 }, fov: 38 };
const STAND = { w: 1.85, h: 2.15, d: 0.5 };
const COLS = 3;
/** The two shelves things stand on (top of the board). */
const SHELVES = [1.22, 0.5] as const;
export const PER_STAND = COLS * SHELVES.length;
const ZOOM = 1.85;
/** All the way out: both floors; and out past which it is the whole shop the child is looking at. */
const WHOLE_ZOOM = 0.55;
const WHOLE_FROM = 0.76;

/** A point given from a stand's own middle (`along` it, `out` in front of it), in the room. */
export const fromStand = (d: Stand, along: number, out: number) => ({
  x: d.x + Math.cos(d.yaw) * along + Math.sin(d.yaw) * out,
  y: LEVEL[d.floor],
  z: d.z - Math.sin(d.yaw) * along + Math.cos(d.yaw) * out,
});

export const buildShopRoom = (design: StoreDesign): PlaceBuilder<ShopRoomHandle> => ({ three, scene, camera, motion, avatar, motions, view, host }) => {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } = three;
  const DEPARTMENTS = standsOf(design);
  const departmentOf = (kind: string) => DEPARTMENTS.find((d) => d.id === kind);
  const look = LOOKS[design.look];
  const root = new three.Group();
  scene.add(root);
  scene.background = new three.Color(look.air);
  const kit = createRoomKit(three, root, motion, motions);
  const { add } = kit;
  const flat = { shadow: false } as const;
  const block = (parent: Object3D, color: string, w: number, h: number, d: number, x: number, y: number, z: number, radius = 0.03) =>
    add(parent, new RoundedBoxGeometry(w, h, d, 2, radius), color, x, y, z);

  /* Bright, even shop light, with one soft shadow. */
  const sun = new three.DirectionalLight("#fff7f2", 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 6.5, bottom: -6.5, near: 0.2, far: 12 });
  sun.shadow.bias = -0.0008;
  sun.shadow.radius = 5;
  root.add(new three.HemisphereLight("#ffffff", "#d9ccf6", 1.75), sun, sun.target);

  /* The light belongs to the floor Koda is on: it hangs just under that ceiling, so the other floor throws no shadow here. */
  const lightFloor = (y: number) => {
    sun.position.set(-1.1, y + 2.9, 1);
    sun.target.position.set(0.2, y, -1.2);
  };
  lightFloor(0);

  /*
   * The building. Walls and ceilings are single sheets facing in, so a view
   * from outside looks straight through them, as into a doll's house.
   */
  const { PlaneGeometry } = three;
  const width = ROOM.right - ROOM.left;
  const depth = ROOM.front - ROOM.back;
  const mid = (ROOM.front + ROOM.back) / 2;
  const deckDepth = DECK.edge - ROOM.back;
  const deckMid = (DECK.edge + ROOM.back) / 2;
  const hall = new three.Group();
  root.add(hall);
  const TILE = width / 8;
  const tiles = (y: number, front: number) => {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; ROOM.back + j * TILE < front - 0.01; j++) {
        const long = Math.min(TILE, front - ROOM.back - j * TILE);
        add(hall, new BoxGeometry(TILE - 0.012, 0.06, long - 0.012), look.floor[(i + j) % 2], ROOM.left + TILE * (i + 0.5), y - 0.03, ROOM.back + j * TILE + long / 2);
      }
    }
  };
  const sheet = (color: string, w: number, h: number, x: number, y: number, z: number, pitch = 0, yaw = 0) => {
    const mesh = add(hall, new PlaneGeometry(w, h), color, x, y, z);
    mesh.rotation.set(pitch, yaw, 0);
  };
  tiles(0, ROOM.front);
  tiles(DECK.y, DECK.edge);
  sheet(look.gap, width, depth, 0, -0.06, mid, -Math.PI / 2);
  sheet(look.gap, width, deckDepth, 0, DECK.y - 0.05, deckMid, -Math.PI / 2);
  sheet(look.wall, width, ROOM.height, 0, ROOM.height / 2, ROOM.back);
  sheet(look.sides, depth, ROOM.height, ROOM.left, ROOM.height / 2, mid, 0, Math.PI / 2);
  sheet(look.sides, depth, ROOM.height, ROOM.right, ROOM.height / 2, mid, 0, -Math.PI / 2);
  /* Ceilings are lit from within: no light of ours reaches their undersides. */
  for (const [y, d, z] of [[ROOM.height, depth, mid], [DECK.y - DECK.thick, deckDepth, deckMid]] as const) {
    const under = new three.Mesh(new PlaneGeometry(width, d), new three.MeshBasicMaterial({ color: new three.Color(look.air).lerp(new three.Color("#ffffff"), 0.35) }));
    under.position.set(0, y, z);
    under.rotation.x = Math.PI / 2;
    root.add(under);
  }
  /* Skirting on both floors, and the deck's front edge in the shop's colour. */
  for (const y of LEVEL) add(hall, new BoxGeometry(width, 0.12, 0.05), look.trim, 0, y + 0.06, ROOM.back + 0.03);
  for (const x of [ROOM.left + 0.03, ROOM.right - 0.03]) add(hall, new BoxGeometry(0.05, 0.12, depth), look.trim, x, 0.06, mid);
  add(hall, new BoxGeometry(width, DECK.thick + 0.06, 0.08), look.trim, 0, DECK.y - DECK.thick / 2, DECK.edge);
  /* Pillars hold the deck up. */
  for (const x of [ROOM.left + 0.16, ROOM.right - 0.16]) {
    add(hall, new CylinderGeometry(0.09, 0.09, DECK.y - DECK.thick, 20), "#ffffff", x, (DECK.y - DECK.thick) / 2, DECK.edge - 0.12);
    add(hall, new CylinderGeometry(0.13, 0.13, 0.1, 20), look.trim, x, 0.05, DECK.edge - 0.12);
  }
  /* The rail along the deck, open where the escalator arrives. */
  const railTo = RIDE.x - RIDE.w / 2 - 0.05;
  const railLong = railTo - ROOM.left;
  const railMid = (railTo + ROOM.left) / 2;
  add(hall, new CylinderGeometry(0.035, 0.035, railLong, 12), look.trim, railMid, DECK.y + 0.92, DECK.edge).rotation.z = Math.PI / 2;
  for (let i = 0; i <= 4; i++) add(hall, new CylinderGeometry(0.02, 0.02, 0.9, 10), "#ffffff", ROOM.left + 0.04 + (railLong - 0.08) * (i / 4), DECK.y + 0.45, DECK.edge);
  const pane = (w: number, h: number) => new three.Mesh(new PlaneGeometry(w, h), new three.MeshBasicMaterial({ color: "#dbeafe", transparent: true, opacity: 0.32, side: three.DoubleSide, depthWrite: false }));
  const glass = pane(railLong, 0.8);
  glass.position.set(railMid, DECK.y + 0.48, DECK.edge);
  root.add(glass);
  /* …and the bit of rail on its far side. */
  const farFrom = RIDE.x + RIDE.w / 2 + 0.05;
  add(hall, new CylinderGeometry(0.035, 0.035, ROOM.right - farFrom, 12), look.trim, (ROOM.right + farFrom) / 2, DECK.y + 0.92, DECK.edge).rotation.z = Math.PI / 2;
  const farGlass = pane(ROOM.right - farFrom, 0.8);
  farGlass.position.set((ROOM.right + farFrom) / 2, DECK.y + 0.48, DECK.edge);
  root.add(farGlass);
  /* Tall windows down the left of the open hall. */
  for (const z of [1.5, 3.7]) {
    const frame = block(hall, "#ffffff", 0.06, 3.5, 1.5, ROOM.left + 0.03, 3.1, z, 0.02);
    frame.position.x = ROOM.left + 0.03;
    add(root, new BoxGeometry(0.02, 3.3, 1.3), MALL_GLASS, ROOM.left + 0.065, 3.1, z, { ...flat, glow: MALL_GLASS });
    add(hall, new BoxGeometry(0.03, 3.3, 0.05), "#ffffff", ROOM.left + 0.075, 3.1, z);
    for (const y of [2.1, 4.1]) add(hall, new BoxGeometry(0.03, 0.05, 1.3), "#ffffff", ROOM.left + 0.075, y, z);
  }
  /* The till by the way in: a counter in the shop's colour with a screen on it. */
  const TILL = { x: -3.2, z: 1.7, w: 0.75, d: 1.7 };
  block(hall, "#ffffff", TILL.w, 0.86, TILL.d, TILL.x, 0.43, TILL.z, 0.06);
  block(hall, look.trim, TILL.w + 0.08, 0.07, TILL.d + 0.08, TILL.x, 0.89, TILL.z, 0.03);
  block(hall, look.trim, 0.03, 0.4, TILL.d - 0.3, TILL.x + TILL.w / 2 + 0.005, 0.45, TILL.z, 0.01);
  block(hall, "#334155", 0.07, 0.34, 0.46, TILL.x - 0.05, 1.16, TILL.z - 0.35, 0.02).rotation.z = 0.2;
  block(hall, "#c7d2fe", 0.02, 0.27, 0.38, TILL.x - 0.01, 1.17, TILL.z - 0.35, 0.008).rotation.z = 0.2;
  block(hall, "#475569", 0.2, 0.06, 0.2, TILL.x - 0.05, 0.95, TILL.z - 0.35, 0.02);
  /* Paper bags ready to take things home in. */
  for (const [z, color, h] of [[0.15, "#db2777", 0.3], [0.42, "#0284c7", 0.24]] as const) {
    block(hall, color, 0.17, h, 0.21, TILL.x, 0.92 + h / 2, TILL.z + z, 0.01);
    add(hall, new TorusGeometry(0.045, 0.008, 6, 16, Math.PI), "#ffffff", TILL.x, 0.92 + h, TILL.z + z).rotation.y = Math.PI / 2;
  }
  const floor = bake(hall);
  floor.castShadow = false;
  floor.receiveShadow = true;
  root.add(floor);
  for (const [y, z] of [[ROOM.height, 3.6], [ROOM.height, 0.6], [ROOM.height, -3.4], [DECK.y - DECK.thick, -3.9]]) {
    add(root, new BoxGeometry(2.6, 0.03, 0.26), "#ffffff", -0.3, y - 0.02, z, { ...flat, glow: "#ffffff" });
  }

  /* The same glass front as on the street. It is there while Koda walks in, then clears away so the child sees the hall. */
  const front = new three.Group();
  root.add(front);
  const frontParts = buildParts({ three, mat: (color, glow) => new three.MeshStandardMaterial({ color, roughness: 0.78, transparent: true, opacity: glow ? 0.3 : 1 }) }, front);
  const DOORWAY = { w: MALL_DOOR, h: 2.2 }, SILL = 2.95;
  mallEntrance(frontParts, { z: ROOM.front, hall: 6.4, sill: SILL, door: DOORWAY, roof: look.trim, at: DOOR.x });
  frontParts.box(look.wall, 0, (SILL + ROOM.height) / 2, ROOM.front, width, ROOM.height - SILL, 0.1);
  for (const [from, to] of [[ROOM.left, DOOR.x - 3.2], [DOOR.x + 3.2, ROOM.right]]) if (to > from) frontParts.box(look.wall, (from + to) / 2, SILL / 2, ROOM.front, to - from, SILL, 0.1);
  frontParts.box("#e9e2ef", 0, -0.04, ROOM.front + 3, width + 8, 0.08, 6);
  frontParts.done();
  const entrance = buildDoor(three, { width: DOORWAY.w, height: DOORWAY.h, color: look.trim, slides: true }, motion);
  entrance.root.position.set(DOOR.x, 0, ROOM.front + 0.08);
  front.add(entrance.root);
  const frontPaint = new Map<MeshStandardMaterial, number>();
  front.traverse((o) => {
    o.castShadow = false;
    const paint = (o as Mesh).material as MeshStandardMaterial | undefined;
    if (paint) frontPaint.set(paint, paint.opacity);
  });
  /** 1 while the front stands there, down to 0 once Koda is in. */
  let frontThere = motion ? 1 : 0;
  front.visible = motion;
  const clearFront = (dt: number) => {
    if (!front.visible) return;
    entrance.update(dt);
    if (koda.pose().z > DOOR.z + 0.4) return;
    frontThere = Math.max(0, frontThere - dt * 1.8);
    for (const [paint, full] of frontPaint) {
      paint.transparent = true;
      paint.opacity = full * frontThere;
    }
    front.visible = frontThere > 0;
  };

  /* The escalator: steps that really move, glass sides and a handrail. */
  const slope = Math.atan2(DECK.y, RIDE.from - RIDE.to);
  const long = Math.hypot(DECK.y, RIDE.from - RIDE.to);
  const escalator = new three.Group();
  escalator.position.set(RIDE.x, 0, 0);
  root.add(escalator);
  const frame = new three.Group();
  const middle = { y: DECK.y / 2, z: (RIDE.from + RIDE.to) / 2 };
  const along = (group: Object3D, color: string, w: number, h: number, x: number, up: number, extra = 0) => {
    const mesh = block(group, color, w, h, long + extra, x, middle.y + up, middle.z, 0.02);
    mesh.rotation.x = slope;
    return mesh;
  };
  along(frame, "#ffffff", RIDE.w, 0.2, 0, -0.3);
  for (const side of [-1, 1]) {
    along(frame, "#ffffff", 0.07, 0.36, side * (RIDE.w / 2 - 0.035), -0.05, 0.2);
    along(frame, look.trim, 0.075, 0.07, side * (RIDE.w / 2 - 0.035), 0.86, 0.3);
  }
  block(frame, "#94a3b8", RIDE.w - 0.14, 0.03, 0.55, 0, 0.012, RIDE.from + 0.15, 0.01);
  block(frame, "#94a3b8", RIDE.w - 0.14, 0.03, 0.5, 0, DECK.y + 0.012, RIDE.to - 0.12, 0.01);
  const built = bake(frame);
  built.receiveShadow = true;
  escalator.add(built);
  for (const side of [-1, 1]) {
    const side3 = pane(long, 0.72);
    side3.position.set(side * (RIDE.w / 2 - 0.035), middle.y + 0.48, middle.z);
    side3.rotation.set(0, Math.PI / 2, 0);
    const lean = new three.Group();
    lean.add(side3);
    /* A slanted pane: sheared, so its ends stay upright. */
    side3.geometry.applyMatrix4(new three.Matrix4().set(Math.cos(slope), 0, 0, 0, Math.sin(slope), 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
    escalator.add(lean);
  }
  const STEPS = 13;
  const PITCH = 1 / STEPS;
  const treads = new three.Group();
  for (let i = 0; i < STEPS; i++) {
    const k = i * PITCH;
    const y = DECK.y * k;
    const z = RIDE.from + (RIDE.to - RIDE.from) * k;
    block(treads, "#cbd5e1", RIDE.w - 0.16, 0.22, 0.34, 0, y - 0.1, z, 0.015);
    block(treads, look.trim, RIDE.w - 0.16, 0.03, 0.04, 0, y + 0.005, z + 0.15, 0.008);
  }
  const steps = bake(treads);
  steps.receiveShadow = true;
  steps.castShadow = false;
  escalator.add(steps);
  /** Which way the steps run: up unless Koda is coming down. */
  let running = 1;
  let rolled = 0;

  /* Where people meet: a round carpet in the hall, and plants. */
  add(root, new CylinderGeometry(1.05, 1.05, 0.02, 48), look.carpet, MIDDLE.x, 0.01, MIDDLE.z - 0.1, flat);
  add(root, new TorusGeometry(0.92, 0.02, 6, 48), "#ffffff", MIDDLE.x, 0.022, MIDDLE.z - 0.1, flat).rotation.x = Math.PI / 2;
  const PLANTS = [{ x: -3.55, z: 3.1, floor: 0 }, { x: 3.65, z: 3.2, floor: 0 }, { x: -3.6, z: -1.95, floor: 1 }, { x: 3.68, z: -1.95, floor: 1 }] as const;
  for (const p of PLANTS) buildPottedPlant(kit, look.pot).position.set(p.x, LEVEL[p.floor], p.z);

  /* The stands. */
  const targets = new Map<string, Object3D>([["escalator", escalator]]);
  const backdrops = new Set<string>(["escalator"]);
  const stands = new Map<Slot, Group>();
  for (const d of DEPARTMENTS) {
    const stand = new three.Group();
    stand.position.set(d.x, LEVEL[d.floor], d.z);
    stand.rotation.y = d.yaw;
    root.add(stand);
    stands.set(d.id, stand);
    const g = new three.Group();
    block(g, "#ffffff", STAND.w, STAND.h, 0.07, 0, STAND.h / 2, -STAND.d / 2 + 0.03);
    block(g, new three.Color(d.colour).lerp(new three.Color("#ffffff"), 0.84).getStyle(), STAND.w - 0.16, STAND.h - 0.42, 0.05, 0, 1.03, -STAND.d / 2 + 0.07);
    for (const side of [-1, 1]) block(g, "#ffffff", 0.07, STAND.h, STAND.d, side * (STAND.w / 2 - 0.035), STAND.h / 2, 0);
    block(g, d.colour, STAND.w, 0.3, STAND.d + 0.06, 0, 0.15, 0.02, 0.04);
    for (const y of SHELVES) {
      block(g, "#ffffff", STAND.w - 0.1, 0.05, STAND.d, 0, y - 0.025, 0, 0.02);
      block(g, d.colour, STAND.w - 0.1, 0.09, 0.02, 0, y - 0.05, STAND.d / 2, 0.008);
    }
    /* A shop front of its own: a sign with rounded ends and a striped awning under it. */
    block(g, d.colour, STAND.w + 0.06, 0.34, 0.14, 0, STAND.h + 0.12, 0.06, 0.07);
    const STRIPES = 8;
    for (let i = 0; i < STRIPES; i++) {
      const flap = block(g, i % 2 ? "#ffffff" : d.colour, STAND.w / STRIPES, 0.035, 0.36, -STAND.w / 2 + (STAND.w / STRIPES) * (i + 0.5), STAND.h - 0.09, 0.32, 0.012);
      flap.rotation.x = 0.45;
    }
    const built = bake(g);
    built.castShadow = false;
    built.receiveShadow = true;
    stand.add(built);
    targets.set(`dept:${d.id}`, stand);
    backdrops.add(`dept:${d.id}`);
  }
  /* What each stand sells, drawn on its sign: big enough to know from the door. */
  const SIGNS: Partial<Record<Slot, WearableStyle>> = { hat: "cap", hair: "pigtails", bag: "backpack", shoes: "sneakers", pants: "classic" };
  for (const d of DEPARTMENTS) {
    const stand = stands.get(d.id)!;
    if (d.id === "companion") {
      const face = new three.Group();
      face.position.set(0, STAND.h + 0.13, 0.15);
      stand.add(face);
      add(face, new SphereGeometry(0.1, 20, 14), "#ffffff", 0, 0, 0, flat).scale.z = 0.4;
      for (const side of [-1, 1]) {
        add(face, new SphereGeometry(0.042, 14, 10), "#ffffff", side * 0.08, 0.085, 0, flat).scale.z = 0.4;
        add(face, new SphereGeometry(0.014, 10, 8), d.colour, side * 0.036, 0.01, 0.04, flat);
      }
    } else {
      const mark = d.id === "ride" ? buildScooterPiece(three, "#ffffff", 0.3) : buildGarment(d.id, "#ffffff", SIGNS[d.id], d.id === "glasses" ? 0.34 : 0.26);
      mark.position.set(0, STAND.h + 0.12, 0.16);
      if (d.id === "ride") {
        mark.children[0].rotation.y = Math.PI / 2;
        mark.traverse((m) => {
          const paint = (m as Mesh).material as MeshStandardMaterial | undefined;
          if (paint) paint.vertexColors = false;
        });
      }
      mark.scale.z = 0.35;
      mark.traverse((m) => ((m as Mesh).castShadow = false));
      stand.add(mark);
    }
  }

  camera.position.set(VIEW.from.x, VIEW.from.y, VIEW.from.z);
  camera.lookAt(VIEW.at.x, VIEW.at.y, VIEW.at.z);
  camera.fov = VIEW.fov;
  camera.updateProjectionMatrix();

  /* Things on the shelves. */
  interface OnShelf { item: Stock; holder: Group; piece: Group; out: number; rest: { y: number; z: number; yaw: number } }
  const shelf = new Map<string, OnShelf>();
  let stock: readonly Stock[] = [];
  const page = new Map<Slot, number>();
  /** Stands still to fill: one thing a frame, so opening the shop never stutters. */
  let waiting: { item: Stock; cell: number }[] = [];
  let chosen: string | null = null;
  const pictures = new three.TextureLoader();
  const same = (a: Stock, b: Stock) => a.id === b.id && a.value === b.value && a.style === b.style && a.tag === b.tag && a.owned === b.owned;

  const drop = (thing: OnShelf) => {
    thing.holder.removeFromParent();
    thing.holder.traverse((node) => ((node as Mesh).material as MeshStandardMaterial | undefined)?.map?.dispose());
    disposeTree(thing.holder);
    shelf.delete(thing.item.id);
    targets.delete(`item:${thing.item.id}`);
  };

  const buildPiece = (item: Stock): Group => {
    if (item.kind !== "companion") return goodsPiece(three, { ...item, kind: item.kind }, item.kind === "ride" ? 0.5 : item.kind === "glasses" ? 0.42 : 0.44);
    /* A character: its picture in a round frame. */
    const g = new three.Group();
    const map = pictures.load(KODA_PORTRAITS[kodaAvatarId(item.value)]);
    map.colorSpace = three.SRGBColorSpace;
    for (const side of [0, Math.PI]) {
      const face = new three.Mesh(new three.CircleGeometry(0.2, 40), new three.MeshBasicMaterial({ map, transparent: true }));
      face.rotation.y = side;
      face.position.z = side ? -0.021 : 0.021;
      g.add(face);
    }
    const card = new three.Mesh(new CylinderGeometry(0.21, 0.21, 0.036, 40), new three.MeshStandardMaterial({ color: "#ffffff", roughness: 0.7 }));
    card.rotation.x = Math.PI / 2;
    card.castShadow = true;
    const rim = new three.Mesh(new TorusGeometry(0.21, 0.018, 10, 40), new three.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.6 }));
    g.add(card, rim);
    return g;
  };

  /** A price tag on the shelf's edge: a coin and the price, or a tick for what the child has. */
  const buildTag = (item: Stock): Mesh | null => {
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 72;
    const pen = canvas.getContext?.("2d");
    if (!pen) return null;
    pen.fillStyle = item.owned ? "#d1fae5" : "#ffffff";
    pen.beginPath();
    pen.roundRect(2, 2, 188, 68, 30);
    pen.fill();
    pen.fillStyle = item.owned ? "#047857" : "#4c1d95";
    pen.font = "800 42px system-ui, 'Noto Sans Khmer', sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(item.owned ? "✓" : item.tag, 96, 39, 168);
    const map = new three.CanvasTexture(canvas);
    map.colorSpace = three.SRGBColorSpace;
    return new three.Mesh(new three.PlaneGeometry(0.3, 0.1125), new three.MeshBasicMaterial({ map, transparent: true }));
  };

  const put = ({ item, cell }: { item: Stock; cell: number }) => {
    const stand = stands.get(item.kind);
    if (!stand) return;
    const row = Math.floor(cell / COLS);
    const holder = new three.Group();
    holder.position.set(((cell % COLS) - (COLS - 1) / 2) * 0.56, SHELVES[row], 0);
    const piece = buildPiece(item);
    /* Hats and shoes stand at an angle, as a shop sets them: from straight ahead a brim is only a line. */
    const rest = { y: 0, z: 0.02, yaw: item.kind === "ride" ? 0.95 : item.kind === "hat" || item.kind === "shoes" ? 0.55 : 0 };
    if (item.kind === "hat") piece.children[0].rotation.x = 0.22;
    piece.rotation.y = rest.yaw;
    rest.y = 0.005 - new three.Box3().setFromObject(piece).min.y;
    piece.position.set(0, rest.y, rest.z);
    holder.add(piece);
    const tag = buildTag(item);
    if (tag) {
      tag.position.set(0, -0.05, STAND.d / 2 + 0.02);
      holder.add(tag);
    }
    stand.add(holder);
    shelf.set(item.id, { item, holder, piece, out: 0, rest });
    /* The piece itself is the target: a tap near a small thing finds its middle. */
    targets.set(`item:${item.id}`, piece);
  };

  /** Make the shelves match the stock: only what changed is built again. */
  const restock = () => {
    const want = new Map<string, { item: Stock; cell: number }>();
    for (const d of DEPARTMENTS) {
      const mine = stock.filter((s) => s.kind === d.id);
      const pages = Math.max(1, Math.ceil(mine.length / PER_STAND));
      const at = Math.min(page.get(d.id) ?? 0, pages - 1);
      mine.slice(at * PER_STAND, (at + 1) * PER_STAND).forEach((item, cell) => want.set(item.id, { item, cell }));
    }
    const cellOf = (thing: OnShelf) => {
      const col = Math.round(thing.holder.position.x / 0.56 + (COLS - 1) / 2);
      return (thing.holder.position.y === SHELVES[0] ? 0 : COLS) + col;
    };
    for (const thing of [...shelf.values()]) {
      const next = want.get(thing.item.id);
      if (next && next.cell === cellOf(thing) && same(next.item, thing.item)) want.delete(thing.item.id);
      else drop(thing);
    }
    waiting = [...want.values()];
  };

  /* Koda comes in through the front door. */
  /* A child in a big mall: a little smaller here than at home. */
  const small = new three.Group();
  small.scale.setScalar(KODA);
  root.add(small);
  small.add(avatar.root);
  const koda = createActor(motion ? OUTSIDE : MIDDLE, motion ? Math.PI : 0, "planted", { expressive: motion });
  const RADIUS = 0.3;
  /** What Koda cannot walk through on each floor, and the floor's edge. */
  const FLOORS = LEVEL.map((_, floor) => ({
    radius: RADIUS,
    area: { left: ROOM.left, right: ROOM.right, back: ROOM.back, front: floor ? DECK.edge : ROOM.front },
    solids: [
      ...DEPARTMENTS.filter((d) => d.floor === floor).map((d) => ({ x: d.x, z: d.z, w: STAND.w, d: STAND.d, yaw: d.yaw })),
      ...PLANTS.filter((p) => p.floor === floor).map(({ x, z }) => ({ x, z, r: 0.28 })),
      ...(floor ? [] : [
        { x: RIDE.x, z: (RIDE.from + RIDE.to) / 2, w: RIDE.w, d: RIDE.from - RIDE.to },
        { x: TILL.x, z: TILL.z, w: TILL.w, d: TILL.d },
        { x: ROOM.left + 0.16, z: DECK.edge - 0.12, r: 0.13 },
        { x: ROOM.right - 0.16, z: DECK.edge - 0.12, r: 0.13 },
      ]),
    ],
  }));

  /* Company: the shopkeeper at the till and others looking round, one at a time once the shop is up, each in shop clothes. */
  const gone = new AbortController();
  const spots = companySpots(DEPARTMENTS);
  const company: Reader[] = [];
  /** Who stands where: Koda walks round them, and nobody stands between the eye and a stand. */
  const standing: { object: Object3D; x: number; z: number; floor: number; place?: string; solid: { x: number; z: number; r: number } }[] = [];
  const stand = (object: Object3D, at: { x: number; z: number; floor: number }) => {
    const solid = { x: at.x, z: at.z, r: 0.2 };
    standing.push({ object, x: at.x, z: at.z, floor: at.floor, place: spots.find((s) => s.floor === at.floor && s.x === at.x && s.z === at.z)?.place, solid });
    FLOORS[at.floor].solids.push(solid);
  };
  const leave = (object: Object3D) => {
    const i = standing.findIndex((s) => s.object === object);
    if (i < 0) return;
    const [{ floor, solid }] = standing.splice(i, 1);
    FLOORS[floor].solids.splice(FLOORS[floor].solids.indexOf(solid), 1);
  };
  /* Real buddies come first: whoever of the company is in their spot goes. */
  let friendSpots: ReadonlySet<number> = new Set();
  const companyAt = new Map<number, { one: Reader; here: boolean }>();
  const makeRoom = (spot: number) => {
    const c = companyAt.get(spot);
    const here = !friendSpots.has(spot);
    if (!c || c.here === here) return;
    c.here = c.one.root.visible = here;
    if (here) stand(c.one.root, spots[spot]);
    else leave(c.one.root);
  };
  const friends = createFriendActors(kit, {
    koda, me: avatar.root, root, camera, host, seats: spots, browsing: HALL_SPOTS, levels: LEVEL, shopping: true, most: lowMemoryDevice() ? 4 : 8, size: KODA,
    onSeats(taken) {
      friendSpots = taken;
      for (const spot of companyAt.keys()) makeRoom(spot);
    },
    onCome(id, object, at) {
      stand(object, at);
      targets.set(`friend:${id}`, object);
    },
    onGo(id, object) {
      leave(object);
      targets.delete(`friend:${id}`);
    },
  });
  const invite = async () => {
    const n = DEPARTMENTS.length;
    const others = [...new Set((lowMemoryDevice() ? [1] : [1, Math.floor(n / 2), n - 1]).filter((i) => i > 0 && i < n))];
    const people = [
      { x: TILL.x - 0.52, z: TILL.z + 0.1, yaw: Math.PI / 2, floor: 0, spot: -1 },
      ...others.map((spot) => ({ ...spots[spot], spot })),
    ];
    for (const [i, p] of people.entries()) {
      const one = await createReader(kit, { avatar: KODA_AVATAR_IDS[(i * 3 + 2) % KODA_AVATAR_IDS.length], outfit: companyOutfit(i + 2), book: null, standing: true }, gone.signal, i).catch(() => null);
      if (gone.signal.aborted) return one?.dispose();
      if (!one) continue;
      one.root.position.set(p.x, LEVEL[p.floor], p.z);
      one.root.rotation.y = p.yaw;
      one.root.scale.setScalar(KODA);
      root.add(one.root);
      company.push(one);
      if (p.spot < 0) continue;
      companyAt.set(p.spot, { one, here: false });
      makeRoom(p.spot);
      if (friendSpots.has(p.spot)) one.root.visible = false;
    }
  };
  void invite();

  let level: StoreFloor = 0;
  const stepOnto = (floor: StoreFloor) => {
    level = floor;
    koda.solids(FLOORS[floor].solids, { radius: RADIUS, area: FLOORS[floor].area });
  };
  stepOnto(0);
  koda.restFacing(0);
  let trip = 0;
  let turned: number | null = null;
  /** On the escalator: its trip is finished before anything else is asked of Koda. */
  let riding: Promise<void> | null = null;
  const lift = (p: { x: number; z: number }, floor: StoreFloor) => ({ x: p.x, y: LEVEL[floor], z: p.z });
  const FOOT = { x: RIDE.x, z: RIDE.from + 0.42 };
  const HEAD = { x: RIDE.x, z: RIDE.to - 0.55 };
  const walk = (to: { x: number; z: number }) => {
    const at = koda.pose();
    return koda.walkPath(floorRoute(at, to, FLOORS[level]).map((p) => lift(p, level)));
  };
  const ride = async (floor: StoreFloor) => {
    const up = floor === 1;
    running = up ? 1 : -1;
    koda.ghost(true);
    const low = { x: RIDE.x, y: 0, z: RIDE.from };
    const high = { x: RIDE.x, y: DECK.y, z: RIDE.to };
    await koda.walkPath(up ? [low, high, lift(HEAD, 1)] : [high, low, lift(FOOT, 0)], 1.7);
    koda.ghost(false);
    stepOnto(floor);
    running = 1;
  };
  /** Walk there, by the escalator when it is on the other floor. A newer trip takes over from this one. */
  const goTo = async (to: { x: number; z: number }, floor: StoreFloor, yaw: number, arrived?: () => void) => {
    const mine = ++trip;
    turned = null;
    if (!motion) {
      stepOnto(floor);
      koda.place(lift(to, floor), yaw);
      arrived?.();
      return;
    }
    koda.restFacing(null);
    if (riding) await riding;
    if (mine !== trip) return;
    if (level !== floor) {
      const door = level ? HEAD : FOOT;
      await walk(door);
      if (mine !== trip) return;
      riding = ride(floor);
      await riding;
      riding = null;
      if (mine !== trip) return;
    }
    arrived?.();
    await walk(to);
    if (mine !== trip) return;
    koda.restFacing(yaw);
    await koda.face(yaw);
  };
  /** In from the street by the automatic doors. Whatever the child asks meanwhile comes after it. */
  const comeIn = async () => {
    koda.ghost(true);
    await entrance.open();
    await koda.walkPath([DOOR]);
    koda.ghost(false);
    riding = null;
  };
  if (motion) riding = comeIn();
  void goTo(MIDDLE, 0, 0).then(() => trip === 1 && motion && void koda.waveHello(1.2));

  let here: Slot | null = null;
  /** The view goes along with Koda, except while it rests on a stand. */
  let withKoda = true;
  let lit = 0;
  let whole = false;
  const eye = () => {
    const p = koda.pose();
    return { x: p.x * 0.72, y: p.y + LOOK_UP, z: p.z };
  };
  const clearTheView = () => {
    const d = !withKoda && here && departmentOf(here);
    /* From a narrow phone the view stands so far back that it is behind the escalator. */
    const shown = !d || d.floor !== 0 || d.x > RIDE.x || camera.position.x < RIDE.x - RIDE.w / 2 - 0.15;
    if (shown !== escalator.visible) {
      escalator.visible = shown;
      if (shown) targets.set("escalator", escalator);
      else targets.delete("escalator");
    }
    for (const s of standing) {
      /* Who is at this stand stays beside Koda. */
      if (!d || s.floor !== d.floor || s.place === d.id) {
        s.object.visible = true;
        continue;
      }
      /* How near the line from the eye to the stand they are. */
      const from = camera.position;
      const dx = d.x - from.x, dz = d.z - from.z;
      const k = Math.max(-0.1, Math.min(0.85, ((s.x - from.x) * dx + (s.z - from.z) * dz) / (dx * dx + dz * dz || 1)));
      s.object.visible = Math.hypot(from.x + dx * k - s.x, from.z + dz * k - s.z) > 0.85;
    }
  };
  const walls = createWallPosters(three, root, POSTERS);
  const handle: ShopRoomHandle = {
    pickables: () => targets,
    backdrops: () => backdrops,
    frame: 0.86,
    orbit: {
      target: VIEW.at, yawLimit: 0.7, minPitch: 0.04, maxPitch: 0.42,
      zoom: { min: WHOLE_ZOOM, max: 3 }, whole: { x: 0, y: 2.9, z: -0.6 }, bounds: { minX: -3, maxX: 3, minZ: -6, maxZ: 4 }, ceiling: ROOM.height - 0.25,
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
    setFriends: (next, greeting) => friends.set(next, greeting),
    greet: (id) => friends.greet(id),
    follow: () => (withKoda ? eye() : null),
    setStock(next) {
      stock = next;
      restock();
    },
    visit(id) {
      if (id === here) return;
      here = id;
      const d = id && departmentOf(id);
      if (!d) {
        withKoda = true;
        koda.restFacing(0);
        view.flyTo(eye(), 1, 0);
        return;
      }
      /* The view stays with Koda until they are on the right floor, then settles on the stand and Koda beside it. */
      withKoda = true;
      const yaw = d.yaw * 0.86;
      void goTo(kodaSpot(d), d.floor, yaw, () => {
        withKoda = false;
        /* Someone beside Koda: a little wider, so all of them are in the picture. */
        const together = standing.some((s) => s.place === d.id);
        const spot = fromStand(d, d.side * (together ? 0.72 : 0.5), 0.45);
        view.flyTo({ ...spot, y: spot.y + 0.42 }, together ? ZOOM * 0.84 : ZOOM, yaw);
      });
    },
    goFloor(floor) {
      here = null;
      withKoda = true;
      view.flyTo(eye(), 1, 0);
      void goTo(floor ? { x: -0.3, z: -2.9 } : MIDDLE, floor, 0);
    },
    setPosters: (posters) => walls.show(posters),
    show(id) {
      chosen = id;
      const item = stock.find((s) => s.id === id);
      if (!item || shelf.has(item.id)) return;
      const index = stock.filter((s) => s.kind === item.kind).indexOf(item);
      const wanted = Math.floor(index / PER_STAND);
      if (wanted !== (page.get(item.kind) ?? 0)) {
        page.set(item.kind, wanted);
        restock();
      }
    },
    cheer() {
      if (motion) void koda.cheer(1.4);
    },
    tapKoda() {
      if (motion) void koda.waveHello(1.1);
    },
    turnKoda(by) {
      if (koda.pose().speed > 0.2) return;
      koda.restFacing(null);
      turned = (turned ?? koda.pose().yaw) - by;
      void koda.face(turned);
    },
    tapGround(at) {
      if (here || riding) return false;
      const { area } = FLOORS[level];
      if (at.x < area.left || at.x > area.right || at.z < area.back || at.z > area.front) return false;
      void goTo(at, level, 0);
      return true;
    },
    update(dt) {
      clearTheView();
      clearFront(dt);
      for (const one of company) one.update(dt);
      const next = waiting.shift();
      if (next) put(next);
      for (const thing of shelf.values()) {
        const goal = thing.item.id === chosen ? 1 : 0;
        if (goal === 0 && thing.out === 0) continue;
        thing.out = motion ? thing.out + Math.max(-dt * 3, Math.min(dt * 3, goal - thing.out)) : goal;
        const k = thing.out * thing.out * (3 - 2 * thing.out);
        thing.piece.position.set(0, thing.rest.y + k * 0.1, thing.rest.z + k * 0.34);
        thing.piece.scale.setScalar(1 + k * 0.18);
        if (goal && motion) thing.piece.rotation.y += dt * 1.1;
        else if (!goal) thing.piece.rotation.y = thing.out === 0 ? thing.rest.yaw : thing.rest.yaw + (thing.piece.rotation.y - thing.rest.yaw) * Math.max(0, 1 - dt * 6);
      }
      if (motion) {
        rolled = (rolled + dt * running * 0.16 + PITCH) % PITCH;
        steps.position.set(0, DECK.y * rolled, (RIDE.to - RIDE.from) * rolled);
      }
      const pose = koda.step(dt);
      if (pose.y !== lit) lightFloor((lit = pose.y));
      const hello = friends.update(dt, whole ? null : level, { floor: level, free: !riding, far: withKoda });
      driveAvatar(avatar, { ...pose, x: pose.x / KODA, y: pose.y / KODA, z: pose.z / KODA }, hello ? { arms: hello.arms, armsBy: hello.armsBy, delight: Math.max(pose.delight, hello.delight), talk: hello.talk, headTurn: hello.headTurn } : undefined);
    },
    dispose() {
      gone.abort();
      friends.dispose();
      walls.dispose();
      for (const one of company) one.dispose();
      for (const thing of [...shelf.values()]) drop(thing);
      small.remove(avatar.root);
      scene.remove(root);
      disposeTree(root);
    },
  };
  return handle;
};
