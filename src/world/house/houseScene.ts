import type { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Scene } from "three";
import type { HouseRoomId } from "../../lib/houseParts";
import { createActor } from "../../skills/kit/world3d/avatar/actor";
import { driveAvatar } from "../../skills/kit/world3d/avatar/drive";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import type { Area, Solid } from "../../skills/kit/world3d/avatar/solids";
import { walkPace } from "../../skills/kit/world3d/avatar/walk";
import { comeOutOfDoor, goThroughDoor, lieOn, sitOn, walkAround, type ActivityEnv } from "../../skills/kit/world3d/activities/activities";
import { reachable } from "../../skills/kit/world3d/activities/route";
import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import { buildDoor, doorSizeFor, type Door } from "../../skills/kit/world3d/props/door";
import type { DayPhase } from "../../skills/kit/world3d/time/clock";
import type { PlaceBuilder, PlaceHandle } from "../../skills/kit/world3d/World3D";
import { FURNITURE_SETS } from "../home/homeStyles";
import { housePiece, pointIn, solidIn, type HousePiece } from "./housePieces";
import type { HouseStyle } from "./houseState";
import { inside, outside } from "./looks";
import { ROOM_D as D, ROOM_H as H, ROOM_W as W, WALL_T as T, houseShape, roomAt, roomById, type HouseRoom } from "./rooms";
import { createHouseKit, FRONT_DOOR_X, signSpot, LEAF } from "./shell";
import { OUTDOOR_SKY } from "../worldLook";
import { buildStreet, GARDEN, PAVEMENT_Z } from "./street";
import { createVisitors, type HouseAct, type HouseVisitor } from "./visitors";

/** Everything the scene draws from: what is built, how it is decorated, what the child owns. */
export interface HouseView {
  built: readonly HouseRoomId[];
  style: HouseStyle;
  /** Furniture the child owns ("bed:khmer"), shown when the house has that look. */
  have: ReadonlySet<string>;
  /** The words on the sign by the path: small, big, small. */
  sign: readonly [string, string, string];
}

export interface HouseHandle extends PlaceHandle {
  /** Show the house like this. `grown`: a room just built pops up, and Koda cheers. */
  show(view: HouseView, grown?: HouseRoomId): void;
  /**
   * From the garden: Koda walks up to the front door, opens it, goes in and
   * closes it. True once inside (at once if already in), false if called off.
   */
  goIn(): Promise<boolean>;
  /** Koda goes out to the pavement (by the front door first when inside), on the way to the City; true when it got there. */
  leave(): Promise<boolean>;
  /** The other children here now. */
  setVisitors(list: readonly HouseVisitor[]): void;
  /** Koda waves or dances, as a friend sees it too. */
  act(kind: HouseAct["kind"]): void;
  /** A door starts to open or close: the page gives it its sound. */
  onDoor?(open: boolean): void;
  /** The child tapped the street or a neighbour: past the garden is Koda City. Without it Koda stays in the garden. */
  onStreet?(): void;
  /** Closer or further, for the + and − buttons. */
  zoom(factor: number): void;
  /** The child is looking at the house (true), or off with Koda in the City (false). */
  watch(on: boolean): void;
  /** Back at the house: Koda comes out into the garden, or home from the City. */
  settle(): void;
  /** The ground was tapped here: past the garden the page goes on to the City. */
  strayedTo(at: { x: number; z: number }): void;
  /** The whole house, for a tap on it from the City. */
  body(): Object3D;
  /** Look into a room (from the garden Koda goes in first, then through the room's own door), or back at the whole house (null). */
  visit(room: HouseRoomId | null): void;
  /** Swing the front of the house open once Koda is in, or shut: Koda comes out again. */
  openFront(open: boolean): void;
  /** What Koda does in the room it is in: sit on the sofa, study, nap, bath, dance. */
  play(): void;
  /** How much of the stage's foot is covered by the page's panel (0 to 1): the house stays above it. */
  setCover(part: number): void;
  setPhase(phase: DayPhase): void;
  /** A picture of the whole house as it stands, for a card. */
  photo(): string | null;
}

const SKY = OUTDOOR_SKY;
/** 0 bright day … 1 night. */
const DUSK: Record<DayPhase, number> = { morning: 0.06, day: 0, evening: 0.4, night: 1 };
const BODY = 0.31;
const DOOR_Z = 0.5;
const HEAD_ROOM = 0.1;
const PITCH = 0.09;
const YAW = 0.06;
/** How the child sees the house, and where Koda waits in the garden. */
export const HOUSE_EYE = { pitch: PITCH, yaw: YAW, home: { x: FRONT_DOOR_X - 1.5, z: 3.4 } };
/** Koda left further off than this walks only the last of the way home. */
const FAR_FROM_HOME = 26;

/** The City this house stands in (town/townScene.ts). Outdoors Koda is the City's; none = a street of its own (a friend's house). */
export interface HouseTown {
  /** The eye's distance at zoom 1, and half its height at 1 metre on a screen of this shape. */
  unit: number;
  tan(aspect: number): number;
  scene: Scene;
  at: { x: number; z: number };
  /** The house takes Koda (true) or gives Koda back. */
  hold(on: boolean): void;
  /** Koda outdoors, in the house's own measures. */
  outdoors: {
    pose(): { x: number; y: number; z: number; yaw: number };
    walkTo(to: { x: number; z: number }): Promise<boolean>;
    put(at: { x: number; z: number; yaw: number }, away: boolean): void;
    act(kind: "wave" | "dance" | "cheer"): void;
  };
}
/** Outside: in front of the house. */
const YARD_BACK = D / 2 + 0.95;

/** The same door, used from its other side. */
const fromBehind = (door: Door): Door => ({
  root: door.root,
  open: () => door.open(),
  close: () => door.close(),
  get openness() { return door.openness; },
  approach: (d, space) => door.beyond(d, space),
  beyond: (d, space) => door.approach(d, space),
  get inward() { return door.inward + Math.PI; },
  claim: (who) => door.claim(who),
  release: (who) => door.release(who),
  ahead: (who) => door.ahead(who),
  update: (dt) => door.update(dt),
});

export const buildHouse = (first: HouseView, start: { cover: number; phase: DayPhase; room: HouseRoomId | null; avatar?: string; guest?: boolean; town?: HouseTown }): PlaceBuilder<HouseHandle> => ({ three: M, scene, camera, motion, avatar, motions, view: eye, host }) => {
  const root = new M.Group();
  scene.add(root);
  const { town } = start;
  /* The rooms are redrawn as the child decorates, so their things keep still: nothing is left swaying behind. */
  const draw = createHouseKit(createRoomKit(M, root, false, motions));
  const { kit, box, ball, rod, settle } = draw;

  /* Light. */
  const sky = new M.HemisphereLight("#ffffff", "#d8d2ee", 1.9);
  const sun = new M.DirectionalLight("#fff6ee", 1.7);
  sun.position.set(-7, 15, 15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -9, right: 11, top: 12, bottom: -6, far: 50 });
  sun.target.position.set(1, 3, 0);
  const fill = new M.DirectionalLight("#ffffff", 1.15);
  fill.position.set(2, 5, 16);
  /** One lamp's glow, wherever Koda is: the other rooms are lit by their own paint (see `glow`). */
  const lamp = new M.PointLight("#ffe4dc", 0, 7, 1.4);
  /* In the City the City lights it. */
  if (!town) root.add(sky, sun, sun.target, fill, lamp);
  const background = new M.Color(SKY[start.phase]);
  if (!town) scene.background = background;
  const wantSky = new M.Color(SKY[start.phase]);
  let phase = start.phase;
  let dusk = DUSK[phase];

  /* The garden: grass, a path to the gate, flowers. Drawn once; the street round it is street.ts. */
  {
    const garden = new M.Group();
    root.add(garden);
    if (!town) box(garden, "#efe6da", 1.7, 0.04, 4, FRONT_DOOR_X, 0.02, 4.1, { shadow: false });
    if (!town) for (let i = 0; i < 4; i++) box(garden, "#d9cabb", 1.5, 0.02, 0.06, FRONT_DOOR_X, 0.045, 3 + i, { shadow: false });
    for (let i = 0; i < 16; i++) ball(garden, ["#f472b6", "#ffffff", "#a78bfa"][i % 3], 0.1, (i % 2 ? 1 : -1.6) * (2.9 + ((i * 1.7) % 5)), 0.1, 3.2 + ((i * 0.9) % 2.4), { shadow: false });
    settle(garden);
  }
  const street: ReturnType<typeof buildStreet> = town
    ? { solids: [], setNight() {}, showPeople() {}, update: () => false, dispose() {} }
    : buildStreet({ draw, root, motions, motion, avoid: start.avatar });

  const house = new M.Group();
  root.add(house);
  let now = first;
  let lift = 0;
  const wipe = (g: Object3D) => {
    disposeTree(g);
    g.clear();
  };

  /* ---- the house itself ---- */
  const shell = new M.Group();
  /** The street side of each room, hung on the left edge: it swings open like a doll's house. */
  const front = new M.Group();
  front.position.x = -W;
  house.add(shell, front);
  const faces = new Map<HouseRoomId, Group>();
  const rooms = new Map<HouseRoomId, { group: Group; still: Mesh | null; things: { piece: HousePiece; at: { x: number; z: number }; yaw: number; tuck?(t: number): void }[] }>();
  /** A flat, unseen box over each room: a tap anywhere on the room, wall or inside, means that room. */
  const taps = new Map<HouseRoomId, Mesh>();
  const unseen = new M.MeshBasicMaterial({ visible: false });

  /** The door between two rooms (or out to the terrace), by the room Koda comes into. */
  const doors = new Map<string, Door>();
  const doorKey = (r: HouseRoom) => `${r.col === 0 ? 0 : r.col - 1}|${r.floor}`;
  const fit = doorSizeFor(M, avatar.root, { width: 0.9, height: 1.88 });
  const DOOR = { width: Math.min(fit.width, 1.25), height: Math.min(fit.height, H - 0.3) };
  const doorX = (key: string) => (key.startsWith("1") ? W : 0);

  /** Is there a doorway in this side wall of the room? */
  const doorway = (r: HouseRoom, side: -1 | 1) => {
    const edge = side < 0 ? r.col - 1 : r.col;
    return doors.has(`${edge}|${r.floor}`);
  };

  const litNow = (id: HouseRoomId) => phase !== "day" && phase !== "morning" && !now.style.off.includes(id);

  const drawDoors = () => {
    const want = new Set(houseShape(now.built).rooms.filter((r) => r.door).map(doorKey));
    for (const [key, d] of doors) if (!want.has(key)) {
      house.remove(d.root);
      disposeTree(d.root);
      doors.delete(key);
    }
    const L = outside(now.style.look, now.style.out);
    for (const key of want) {
      const was = doors.get(key);
      if (was) {
        house.remove(was.root);
        disposeTree(was.root);
      }
      const door = buildDoor(M, { width: DOOR.width, height: DOOR.height, color: L.rug, frame: "#ffffff", hinge: "left", onSwing: heard }, motion);
      door.root.position.set(doorX(key), Number(key.split("|")[1]) * H + 0.02, DOOR_Z);
      door.root.rotation.y = Math.PI / 2;
      house.add(door.root);
      doors.set(key, door);
    }
  };

  const heard = (open: boolean) => handle.onDoor?.(open);

  const drawRoom = (id: HouseRoomId) => {
    const r = roomById(id);
    let room = rooms.get(id);
    if (!now.built.includes(id)) {
      if (room) {
        wipe(room.group);
        house.remove(room.group);
        rooms.delete(id);
      }
      return;
    }
    const at = roomAt(r);
    if (!room) {
      room = { group: new M.Group(), still: null, things: [] };
      room.group.position.set(at.x, at.y, 0);
      house.add(room.group);
      rooms.set(id, room);
    }
    const g = room.group;
    wipe(g);
    const { look, out, paint, off } = now.style;
    const L = inside(look, paint[id] ?? r.paint, out);
    const w = r.w;
    box(g, L.floor, w, T, D, 0, -T / 2 + 0.01, 0);
    for (let i = 1; i < 7; i++) box(g, L.base, 0.015, 0.004, D, -w / 2 + (i * w) / 7, 0.012, 0, { shadow: false });
    box(g, L.back, w, H, 0.08, 0, H / 2, -D / 2);
    box(g, "#ffffff", w, 0.14, 0.1, 0, 0.08, -D / 2 + 0.05);
    for (const side of [-1, 1] as const) {
      const x = side * (w / 2 - 0.05);
      if (!doorway(r, side)) {
        box(g, L.back, 0.1, H, D, x, H / 2, 0);
        continue;
      }
      const from = DOOR_Z - DOOR.width / 2 - 0.08;
      const to = DOOR_Z + DOOR.width / 2 + 0.08;
      box(g, L.back, 0.1, H, from + D / 2, x, H / 2, (from - D / 2) / 2);
      box(g, L.back, 0.1, H, D / 2 - to, x, H / 2, (to + D / 2) / 2);
      box(g, L.back, 0.1, H - DOOR.height - 0.08, to - from, x, (H + DOOR.height + 0.08) / 2, (from + to) / 2);
    }
    box(g, L.trim, w + 0.02, T, 0.1, 0, H - 0.02, D / 2);
    rod(g, L.rug, 0.85, 0.85, 0.02, -0.1, 0.03, 0.75, { shadow: false }).scale.z = 0.62;
    const window = new M.Group();
    window.position.set(r.window.x, r.window.y ?? 0, -D / 2 + 0.07);
    window.scale.set(r.window.scale ?? 1, r.window.scale ?? 1, 1);
    g.add(window);
    draw.windows[L.window](window, { ...L, wall: outside(look, out).wall }, false);
    if (r.tiled) for (let a = 0; a < 10; a++) for (let c = 0; c < 3; c++) box(g, (a + c) % 2 ? "#ffffff" : "#bfe6f2", w / 10 - 0.02, 0.27, 0.03, -w / 2 + w / 20 + (a * w) / 10, 0.3 + c * 0.29, -D / 2 + 0.06, { shadow: false });
    /* The lamp on the ceiling. */
    const on = !off.includes(id);
    rod(g, L.trim, 0.015, 0.015, 0.22, 0, H - 0.16, 0.3);
    kit.add(g, new M.ConeGeometry(0.3, 0.22, 24), L.rug, 0, H - 0.34, 0.3);
    ball(g, on ? "#fff1e6" : "#d8dbe6", 0.11, 0, H - 0.47, 0.3, on ? { glow: "#ffd2ae", shadow: false } : { shadow: false });

    /* A set the child has pieces of (Khmer, Space) shows when the house has that look. */
    const set = FURNITURE_SETS.find((s) => s === look) ?? null;
    room.things = r.things.map((thing) => {
      const piece = housePiece(thing.shape, set, now.have);
      const built = piece.build(kit);
      const yaw = thing.yaw ?? 0;
      built.root.position.set(thing.x, 0.02, thing.z);
      built.root.rotation.y = yaw;
      g.add(built.root);
      return { piece, at: { x: thing.x, z: thing.z }, yaw, tuck: built.tuck };
    });
    room.still = settle(g);
  };

  /** On the way in from the garden, and what to do once inside. */
  let entering: ((inside: boolean) => void) | null = null;
  let frontDoor: Door | null = null;
  const drawFront = () => {
    /* The door Koda was walking to is about to be drawn anew: in at once. */
    if (entering) arrive(true);
    wipe(front);
    faces.clear();
    const shape = houseShape(now.built);
    const L = outside(now.style.look, now.style.out);
    for (const r of shape.rooms) {
      const face = new M.Group();
      const at = roomAt(r);
      /* The next wall laps a hair over this one: no crack, and no two faces in one place. */
      face.position.set(at.x + W, at.y, D / 2 + 0.1 + r.col * 0.008);
      front.add(face);
      faces.set(r.id, face);
      const isDoor = r.id === "bedroom";
      draw.drawFace(face, L, r, { lit: litNow(r.id), night: phase === "night" || phase === "evening", door: DOOR });
      if (isDoor) {
        frontDoor = buildDoor(M, { width: DOOR.width, height: DOOR.height, color: L.rug, frame: L.trim, knob: "#d9dde8", hinge: "left", onSwing: heard }, motion);
        frontDoor.root.position.set(FRONT_DOOR_X + W / 2, 0.02, 0);
        face.add(frontDoor.root);
      }
    }
    if (!L.stilts) {
      const bushes = new M.Group();
      front.add(bushes);
      for (let x = -W + 0.3; x < shape.right; x += 0.62) if (Math.abs(x - FRONT_DOOR_X) > 1.05) ball(bushes, LEAF, 0.3, x + W, 0.1, D / 2 + 0.42).scale.y = 0.8;
      settle(bushes);
    }
  };

  /* The sign by the path: what the child did to build this. */
  const sign = new M.Group();
  root.add(sign);
  let words = "";
  const drawSign = () => {
    const spot = signSpot(now.built.length);
    sign.position.set(spot.x, 0, spot.z);
    sign.scale.setScalar(spot.size);
    const next = now.sign.join("|");
    if (next === words) return;
    words = next;
    sign.traverse((o) => ((o as Mesh).material as MeshBasicMaterial | undefined)?.map?.dispose());
    wipe(sign);
    for (const x of [-0.6, 0.6]) box(sign, "#7a5238", 0.1, 1.1, 0.1, x, 0.5, -0.1);
    box(sign, "#7a5238", 1.9, 0.98, 0.08, 0, 1.15, 0);
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const x = canvas.getContext?.("2d") ?? null;
    if (!x) return;
    x.fillStyle = "#fffaf5";
    x.fillRect(0, 0, 512, 256);
    x.textAlign = "center";
    const family = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    const line = (text: string, y: number, size: number, color: string) => {
      x.fillStyle = color;
      let px = size;
      do x.font = `800 ${px}px ${family}`;
      while (x.measureText(text).width > 470 && (px -= 3) > 14);
      x.fillText(text, 256, y);
    };
    line(now.sign[0], 72, 44, "#574d7d");
    line(now.sign[1], 168, 100, "#6d28d9");
    line(now.sign[2], 226, 44, "#574d7d");
    const map = new M.CanvasTexture(canvas);
    map.colorSpace = M.SRGBColorSpace;
    const board = new M.Mesh(new M.PlaneGeometry(1.74, 0.86), new M.MeshBasicMaterial({ map }));
    board.position.set(0, 1.15, 0.05);
    sign.add(board);
  };

  const drawTaps = () => {
    for (const t of taps.values()) {
      house.remove(t);
      t.geometry.dispose();
    }
    taps.clear();
    for (const r of houseShape(now.built).rooms) {
      const at = roomAt(r);
      const t = new M.Mesh(new M.BoxGeometry(r.w - 0.1, H - 0.1, D + 0.4), unseen);
      t.position.set(at.x, at.y + H / 2, 0);
      house.add(t);
      taps.set(r.id, t);
    }
  };

  const drawAll = () => {
    const L = outside(now.style.look, now.style.out);
    lift = L.stilts ? 0.95 : 0.18;
    house.position.y = lift;
    wipe(shell);
    draw.drawShell(shell, L, houseShape(now.built), lift);
    settle(shell);
    drawDoors();
    for (const id of new Set([...rooms.keys(), ...now.built])) drawRoom(id);
    drawFront();
    drawSign();
    drawTaps();
  };

  /* ---- Koda ---- */
  /** The floor Koda is on: a room's, or the garden. Koda always moves in its space. */
  const stage = new M.Group();
  root.add(stage);
  stage.add(avatar.root);
  const koda = createActor({ x: FRONT_DOOR_X - 1.5, y: 0, z: 3.4 }, 0, "planted", { expressive: motion });
  koda.restFacing(0);
  let where: HouseRoomId | null = null;
  let trip = 0;
  let solids: Solid[] = [];
  let area: Area = { ...GARDEN, back: YARD_BACK };
  let obstacles: { x: number; z: number; r: number }[] = [];
  const env = (mine: number): ActivityEnv => ({ actor: koda, motion, space: stage, obstacles, floor: { solids, radius: BODY, area }, pace: walkPace, live: () => mine === trip });
  const enter = (id: HouseRoomId | null) => {
    where = id;
    if (id === null) {
      stage.position.set(0, 0.02, 0);
      area = { ...GARDEN, back: YARD_BACK + (lift > 0.5 ? 1 : 0) };
      solids = [signSpot(now.built.length), ...street.solids];
      /* Round the pool, not across it. */
      if (outside(now.style.look).beside === "pool" && now.built.length > 2) solids.push({ x: -W - 3.7, z: 2.2, r: 1.35 }, { x: -W - 1.5, z: 2.2, r: 1.35 });
    } else {
      const r = roomById(id);
      const at = roomAt(r);
      stage.position.set(at.x, at.y + lift + 0.02, 0);
      area = { left: -r.w / 2 + 0.1, right: r.w / 2 - 0.1, back: -D / 2 + 0.1, front: D / 2 - 0.05 };
      solids = rooms.get(id)?.things.flatMap((t) => (t.piece.solids ?? []).filter(() => t.piece.id.split(":")[0] !== "shelf" && t.piece.id.split(":")[0] !== "mirror").map((s) => solidIn(s, t.at, t.yaw))) ?? [];
    }
    obstacles = solids.map((s) => ("r" in s ? { x: s.x, z: s.z, r: s.r + BODY } : { x: s.x, z: s.z, r: Math.max(s.w, s.d) / 2 + BODY }));
    koda.solids(solids, { radius: BODY, area });
  };
  const visitors = createVisitors(M, root, {
    floor: (room) => {
      if (!room) return { x: 0, y: 0.02 };
      const at = roomAt(roomById(room));
      return { x: at.x, y: at.y + lift + 0.02 };
    },
    step: (x, z) => climb().at(x, z),
    door: () => frontDoor,
    foot: () => ({ x: FRONT_DOOR_X, z: climb().foot + 0.35 }),
    open: () => swing > 0.3,
  }, motion);
  const show = (on: boolean) => void (avatar.root.visible = on);
  /** Koda is out in the City, and the City moves Koda. */
  let out = Boolean(town);
  const who = () => (out && town ? town.outdoors.pose() : koda.pose());
  /** Koda steps out of the City's hands into the house's, on the same spot. */
  const take = () => {
    if (!town || !out) return;
    const p = town.outdoors.pose();
    enter(null);
    koda.place({ x: p.x, y: 0, z: p.z }, p.yaw);
    town.outdoors.put(p, true);
    out = false;
    town.hold(true);
    show(true);
  };
  const giveBack = () => {
    if (!town || out) return;
    const p = koda.pose();
    out = true;
    town.outdoors.put(p, false);
    town.hold(false);
  };
  const MIDDLE = { x: 0.1, y: 0, z: 0.75 };
  const standIn = (id: HouseRoomId) => {
    enter(id);
    koda.place(MIDDLE, 0);
    koda.restFacing(0);
    show(true);
  };
  /** Where Koda waits in the garden. */
  const home = () => ({ x: FRONT_DOOR_X + (start.guest ? 0.3 : -1.5), y: 0, z: 3.4 + (lift > 0.5 ? 0.5 : 0) });
  const standOutside = () => {
    enter(null);
    koda.place(home(), 0);
    koda.restFacing(0);
    show(true);
    giveBack();
  };
  const climb = () => {
    const steps = lift > 0.5 ? { foot: D / 2 + 1.95, top: D / 2 + 0.5 } : { foot: D / 2 + 0.95, top: D / 2 + 0.4 };
    return { ...steps, at: (x: number, z: number) => (Math.abs(x - FRONT_DOOR_X) > 1 ? 0 : Math.max(0, Math.min(1, (steps.foot - z) / (steps.foot - steps.top))) * lift) };
  };
  /** Koda is inside, in the bedroom behind the front door. `now`: skip the walk. */
  const arrive = (skip: boolean) => {
    const done = entering;
    entering = null;
    const at = koda.pose();
    if (skip) {
      trip += 1;
      take();
      standIn("bedroom");
    } else {
      const from = stage.position.x;
      enter("bedroom");
      koda.place({ x: at.x + from - stage.position.x, y: 0, z: at.z }, at.yaw);
      const mine = ++trip;
      koda.restFacing(null);
      void walkAround(env(mine), MIDDLE).then(() => {
        if (mine === trip) koda.restFacing(0);
      });
    }
    done?.(true);
  };
  const callOff = () => {
    const done = entering;
    entering = null;
    done?.(false);
  };
  const goIn = (): Promise<boolean> => {
    if (where !== null) return Promise.resolve(true);
    callOff();
    return new Promise<boolean>((done) => {
      entering = done;
      if (!motion || !frontDoor) return arrive(true);
      const mine = ++trip;
      koda.sleep(false);
      koda.restFacing(null);
      const open = () => {
        show(true);
        /* The way in is open now: the steps, the doorway and the room behind it. */
        area = { ...area, back: 0 };
        koda.solids(solids, { radius: BODY, area });
      };
      if (!out) open();
      void (async () => {
        if (out && town) {
          const there = await town.outdoors.walkTo({ x: FRONT_DOOR_X, z: climb().foot + 0.8 });
          if (mine !== trip) return;
          /* The child sent Koda somewhere else on the way. */
          if (!there) return callOff();
          take();
          koda.restFacing(null);
          open();
        }
        await walkAround(env(mine), { x: FRONT_DOOR_X, y: 0, z: climb().foot + 0.35 });
        if (mine !== trip || !frontDoor) return;
        await goThroughDoor(env(mine), frontDoor);
        if (mine === trip) arrive(false);
      })();
    });
  };
  /** Resolves when the front has swung shut. */
  let shut: (() => void) | null = null;
  /** Koda opens the front door from inside and steps out into the garden. */
  const comeOut = async (stay = false) => {
    const wasIn = where !== null;
    callOff();
    const mine = ++trip;
    koda.sleep(false);
    if (out && town) return stay ? undefined : void (await town.outdoors.walkTo(home()));
    if (!motion || !wasIn) return standOutside();
    show(false);
    if (swing > 0.02) await new Promise<void>((done) => (shut = done));
    if (mine !== trip || !frontDoor) return;
    enter(null);
    const yard = area;
    area = { ...area, back: 0 };
    koda.solids(solids, { radius: BODY, area });
    koda.restFacing(null);
    await comeOutOfDoor(env(mine), frontDoor, { to: { x: FRONT_DOOR_X, y: 0, z: climb().foot + 0.35 }, show: () => mine === trip && show(true) });
    if (mine !== trip) return;
    area = yard;
    koda.solids(solids, { radius: BODY, area });
    if (town) {
      giveBack();
      if (!stay) await town.outdoors.walkTo(home());
      return;
    }
    await walkAround(env(mine), home());
    if (mine !== trip) return;
    koda.restFacing(0);
  };
  /** Koda comes in through the room's door and stands in the middle, facing the child. */
  const comeIn = async (id: HouseRoomId) => {
    const mine = ++trip;
    const r = roomById(id);
    const door = r.door && doors.get(doorKey(r));
    koda.sleep(false);
    if (!motion || !door) return standIn(id);
    enter(id);
    koda.restFacing(null);
    show(false);
    const side = r.door === "left" ? door : fromBehind(door);
    await comeOutOfDoor(env(mine), side, { to: MIDDLE, show: () => mine === trip && show(true) });
    if (mine !== trip) return;
    show(true);
    koda.restFacing(0);
    await koda.face(0);
    if (mine === trip) void koda.waveHello(1);
  };

  /* ---- the child's eye ---- */
  let looking: HouseRoomId | null = start.room;
  let wanted = start.room;
  let cover = start.cover;
  let slid = -1;
  let opened = start.room !== null;
  let swing = opened ? 1 : 0;
  if (!town) camera.fov = 30;
  camera.far = 190;
  /** How far back the eye must be for the whole house (or one room) to fit above the panel. */
  const frameFor = (aspect: number, looking: HouseRoomId | null) => {
    const free = Math.max(0.28, 1 - cover - HEAD_ROOM);
    const t = town ? town.tan(aspect) : Math.tan(Math.PI / 12);
    let w: number, h: number, x: number, y: number;
    if (looking) {
      const r = roomById(looking);
      const at = roomAt(r);
      [w, h, x, y] = [r.w + 0.35, H + 0.35, at.x, at.y + H / 2 + lift];
    } else {
      const s = houseShape(now.built);
      const L = outside(now.style.look);
      const room = L.beside && s.rooms.length > 2 ? 3 : 2.2;
      const alone = s.rooms.length === 1 ? 1 : 0;
      [w, h, x, y] = [W + s.right + room + alone, s.height + lift + 3, (s.right - W + alone) / 2, (s.height + lift + 2.4) / 2 - 0.1];
    }
    return { target: { x, y, z: 0 }, distance: Math.max(h / (2 * t * free), w / (2 * t * aspect)) + D / 2 };
  };
  const stageShape = () => {
    const box3 = (host?.parentElement ?? host)?.getBoundingClientRect();
    return box3 && box3.width > 1 && box3.height > 1 ? box3.width / box3.height : 0.5;
  };
  let aspect = stageShape();
  const base = frameFor(aspect, looking);
  /** The eye's distance at zoom 1. */
  const unit = town?.unit ?? base.distance;
  if (!town) camera.position.set(
    base.target.x + Math.sin(YAW) * Math.cos(PITCH) * unit,
    base.target.y + Math.sin(PITCH) * unit,
    base.target.z + Math.cos(YAW) * Math.cos(PITCH) * unit,
  );
  /** From the whole street (from a room: the whole house) to close enough to see a face. */
  const limits = (now: number) => ({ min: unit / (frameFor(aspect, null).distance * (looking ? 1.25 : 2.1)), max: now * 2.5 });
  const zoom = limits(unit / base.distance);
  let zoomNow = unit / base.distance;
  let zoomSeen = zoomNow;
  /** The child is looking at the house. */
  let watching = !town;
  let framed = base.target;
  const smooth = (x: number) => ((k) => k * k * (3 - 2 * k))(Math.max(0, Math.min(1, x)));
  /** How far Koda is from the middle of the garden. */
  const strayed = () => {
    const p = who();
    return where !== null ? -9 : Math.max(-W - 1.6 - p.x, p.x - Math.max(3, houseShape(now.built).right + 1), p.z - 7.6);
  };
  /** What to look at: the house while Koda is by it; Koda once it walks off, or once the child has come in close. */
  const lookAt = () => {
    const p = who();
    const visible = out || avatar.root.visible;
    const k = visible ? smooth((strayed() + 1.5) / 4) : 0;
    const near = visible ? smooth(zoomSeen / zoomNow - 1) : 0;
    const mix = (a: number, b: number, t: number) => a + (b - a) * t;
    const x = stage.position.x + p.x;
    /* Nearer the child (over the road), the eye steps back, so Koda is never under the card. */
    const back = where === null ? Math.max(0, p.z - 5.6) * 0.9 : 0;
    return { x: mix(mix(framed.x, x, k), x, near), y: mix(framed.y, stage.position.y + p.y + 0.8, near), z: mix(framed.z + back, p.z, near) };
  };
  let settling = 0;
  const aim = () => {
    const f = frameFor(aspect, looking);
    const next = unit / f.distance;
    /* Room to fly from one view to the next; the limits close in on the new one after. */
    const to = limits(next);
    zoom.min = Math.min(zoom.min, to.min);
    zoom.max = Math.max(zoom.max, to.max);
    zoomNow = next;
    framed = f.target;
    settling = town ? 1.5 : 0.9;
    eye.flyTo(f.target, next);
  };
  /** Slide the picture up above the page's panel, so the eye itself never goes under the grass. */
  const slide = (part: number) => {
    camera.view = { enabled: true, fullWidth: 1000, fullHeight: 1000, offsetX: 0, offsetY: ((part - HEAD_ROOM * 0.8) / 2) * 1000, width: 1000, height: 1000 };
    camera.updateProjectionMatrix();
  };

  /** Night: a lit room's own paint shines, so no phone has to work out six lamps. */
  const glow = () => {
    for (const [id, room] of rooms) {
      const m = room.still?.material as MeshStandardMaterial | undefined;
      const on = !now.style.off.includes(id);
      if (m) m.color.setRGB(on ? 1 + dusk * 1.05 : 1, on ? 1 + dusk * 0.9 : 1, on ? 1 + dusk * 0.95 : 1);
    }
    sky.intensity = 1.9 - 1.3 * dusk;
    sun.intensity = 1.7 - 1.45 * dusk;
    fill.intensity = 1.15 - 0.85 * dusk;
    const on = where ? !now.style.off.includes(where) : true;
    lamp.intensity = on ? dusk * 5 : 0;
    lamp.position.set(stage.position.x, stage.position.y + (where ? 1.75 : 2.4), where ? 2.4 : 5.4);
  };

  /** Koda walks (or, far off, runs) to a spot outside or in its room, then turns to the child. */
  const stroll = async (to: { x: number; z: number }) => {
    const mine = ++trip;
    koda.sleep(false);
    koda.restFacing(null);
    const walked = walkAround(env(mine), { x: to.x, y: 0, z: to.z });
    /* No gliding for a child who asked for less motion: the view is simply there. */
    if (!motion) eye.flyTo(lookAt(), zoomSeen);
    await walked;
    if (mine !== trip) return false;
    koda.restFacing(0);
    return true;
  };

  const growing: { o: Object3D; t: number }[] = [];
  drawAll();
  street.setNight(phase === "night" || phase === "evening");
  if (start.room && start.room !== "bedroom") standIn(start.room);
  else standOutside();
  glow();

  const spots = new Map<string, Object3D>();
  const handle: HouseHandle = {
    frame: 0.3,
    orbit: { target: base.target, yawLimit: 0.42, minPitch: 0.02, maxPitch: 0.42, zoom, lift: 0.3 },
    pickables() {
      spots.clear();
      for (const [id, t] of taps) if (id !== looking) spots.set(`room:${id}`, t);
      if (sign.visible && !start.guest) spots.set("sign", sign);
      return spots;
    },
    floorHeight: () => (out ? 0 : stage.position.y),
    focus() {
      const p = koda.pose();
      return { x: stage.position.x + p.x, y: stage.position.y + p.y, z: p.z };
    },
    show(next, grown) {
      const was = now;
      now = next;
      const same = JSON.stringify([was.built, was.style.look, was.style.out, [...was.have]]) === JSON.stringify([next.built, next.style.look, next.style.out, [...next.have]]);
      if (!same) {
        drawAll();
        visitors.refloor();
      }
      else {
        for (const id of next.built) if (was.style.paint[id] !== next.style.paint[id] || was.style.off.includes(id) !== next.style.off.includes(id)) drawRoom(id);
        if (JSON.stringify(was.style.off) !== JSON.stringify(next.style.off)) drawFront();
        drawSign();
      }
      if (looking && !next.built.includes(looking)) handle.visit(null);
      else {
        /* The floor under Koda may have moved (stilts), or its furniture changed. */
        const at = koda.pose();
        const old = area;
        enter(where && next.built.includes(where) ? where : null);
        if (at.z < area.back && old.back !== area.back) koda.place({ x: at.x, y: 0, z: area.back + 0.4 }, at.yaw);
        if (!same) aim();
      }
      if (grown && out) town?.outdoors.act("cheer");
      if (grown && motion) {
        const room = rooms.get(grown)?.group;
        const face = faces.get(grown);
        for (const o of [room, face]) if (o) growing.push({ o, t: 0 });
        trip += 1;
        void koda.cheer(1.6);
      }
      glow();
    },
    visit(id) {
      wanted = id;
      if (id === looking) return;
      if (id && where === null) {
        /* From the garden: in by the front door first. */
        void goIn().then((inside) => {
          if (inside && wanted === id) handle.visit(id);
        });
        return;
      }
      looking = id;
      if (id) opened = true;
      aim();
      if (!id) {
        /* Changed their mind on the way to the door. */
        if (entering) void comeOut();
        return;
      }
      if (id !== where && id !== "bedroom") void comeIn(id);
    },
    goIn,
    async leave() {
      /* From a room: out by the front door first. Tapped something else on the way? Then this walk is over. */
      if (where !== null || entering) {
        wanted = null;
        opened = false;
        looking = null;
        const way = comeOut(true);
        const mine = trip;
        aim();
        await way;
        if (mine !== trip || where !== null) return false;
      }
      /* Koda is out: the City takes it from here, from this very step. */
      return town ? true : stroll({ x: FRONT_DOOR_X, z: PAVEMENT_Z });
    },
    watch(on) {
      watching = on;
      if (on) aim();
    },
    settle() {
      if (!town) return;
      if (!out) return handle.openFront(false);
      const p = who(), to = home();
      if (Math.hypot(p.x - to.x, p.z - to.z) > FAR_FROM_HOME) town.outdoors.put({ x: Math.sign(p.x) * 11, z: PAVEMENT_Z - 1, yaw: 0 }, false);
      void town.outdoors.walkTo(to);
    },
    strayedTo(at) {
      if (at.z > GARDEN.front || at.x < GARDEN.left - 1 || at.x > GARDEN.right + 1) handle.onStreet?.();
    },
    body: () => house,
    setVisitors: (list) => visitors.set(list),
    act(kind) {
      if (out && town) return town.outdoors.act(kind);
      if (!motion || koda.pose().lie > 0) return;
      void (kind === "dance" ? koda.dance(3) : koda.waveHello(1.8));
    },
    follow: () => (motion && settling <= 0 ? lookAt() : null),
    onView: (v) => void (zoomSeen = v.zoom),
    zoom(factor) {
      eye.zoomBy(factor);
      if (!motion) eye.flyTo(lookAt(), zoomSeen);
    },
    openFront(on) {
      wanted = null;
      if (on) {
        void goIn().then((inside) => {
          if (inside) opened = true;
        });
        return;
      }
      opened = false;
      looking = null;
      void comeOut();
      aim();
    },
    play() {
      const id = where;
      const r = id && roomById(id);
      if (!r?.play) return;
      const mine = ++trip;
      const live = () => mine === trip;
      const thing = (shape: string) => rooms.get(r.id)?.things.find((t) => t.piece.id.split(":")[0] === shape);
      const sit = thing(r.play === "study" ? "study" : r.play === "bath" ? "tub" : "sofa");
      const bed = thing("bed");
      if (r.play === "nap" && bed?.piece.bed) {
        koda.restFacing(null);
        void lieOn(env(mine), { ...bed.piece.bed, foot: pointIn(bed.piece.bed.foot, bed.at, bed.yaw), facing: bed.piece.bed.facing + bed.yaw }, { sleep: true });
        return;
      }
      if (sit?.piece.seat && r.play !== "dance") {
        const facing = (sit.piece.facing ?? 0) + sit.yaw;
        koda.restFacing(facing);
        void sitOn(env(mine), { at: pointIn(sit.piece.seat, sit.at, sit.yaw), approach: pointIn({ ...sit.piece.stand, y: 0 }, sit.at, sit.yaw), facing }).then(() => {
          if (!live()) return;
          if (r.play === "study") koda.think(3);
          else void koda.yay();
        });
        return;
      }
      koda.restFacing(0);
      void walkAround(env(mine), MIDDLE).then(() => (live() ? koda.dance(3) : undefined));
    },
    tapGround(at) {
      /* A tap on the grass while Koda is going in: the way in wins. */
      if (entering) return true;
      if (where === null && handle.onStreet && (at.z > GARDEN.front || at.x < GARDEN.left - 1 || at.x > GARDEN.right + 1)) {
        handle.onStreet();
        return true;
      }
      const p = { x: at.x - stage.position.x, z: at.z };
      const to = reachable(p, koda.pose(), obstacles, { left: area.left + BODY, right: area.right - BODY, back: area.back + BODY, front: area.front - BODY }).at;
      void stroll(to);
      return true;
    },
    tapKoda() {
      if (!motion) return;
      const p = koda.pose();
      if (p.lie > 0) return void koda.nod();
      void koda.yay();
      if (p.sit === 0) koda.jump();
    },
    setCover(part) {
      const next = Math.max(0, Math.min(0.62, part));
      if (Math.abs(next - cover) < 0.005) return;
      cover = next;
      if (watching) aim();
    },
    setPhase(next) {
      if (next === phase) return;
      phase = next;
      wantSky.set(SKY[next]);
      street.setNight(next === "night" || next === "evening");
      drawFront();
    },
    photo() {
      try {
        const renderer = new M.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        renderer.setSize(800, 600, false);
        const s = houseShape(now.built);
        const lens = new M.PerspectiveCamera(30, 4 / 3, 0.1, 170);
        const tall = s.height + lift + 2.8;
        const far = Math.max(tall, (W + s.right + 2.6) * 0.75) / (2 * Math.tan(Math.PI / 12)) + D;
        const at = town?.at ?? { x: 0, z: 0 };
        lens.position.set((s.right - W) / 2 + 1.5 + at.x, tall / 2 + 1, far + at.z);
        lens.lookAt((s.right - W) / 2 + at.x, tall / 2 - 0.1, at.z);
        const turned = [front.rotation.y, front.visible] as const;
        [front.rotation.y, front.visible] = [0, true];
        renderer.render(town?.scene ?? scene, lens);
        [front.rotation.y, front.visible] = turned;
        const picture = renderer.domElement.toDataURL("image/jpeg", 0.85);
        renderer.dispose();
        renderer.forceContextLoss();
        return picture;
      } catch {
        return null;
      }
    },
    update(dt) {
      /* The screen turned or the panel changed: frame the house again. */
      if (Math.abs(camera.aspect - aspect) > 0.01) {
        aspect = camera.aspect;
        if (watching) aim();
      }
      if (settling > 0 && (settling -= dt) <= 0) {
        Object.assign(zoom, limits(zoomNow));
      }
      const ease = motion ? 1 - Math.exp(-dt * 5) : 1;
      /* Off in the City nothing covers the foot of the picture. */
      const under = watching ? cover : HEAD_ROOM * 0.8;
      if (Math.abs(slid - under) > 0.001) {
        slid = slid < 0 ? under : slid + (under - slid) * ease;
        slide(slid);
      }
      const want = opened ? 1 : 0;
      swing = motion ? swing + (want - swing) * Math.min(1, dt * 4) : want;
      if (shut && swing < 0.02) {
        const done = shut;
        shut = null;
        done();
      }
      front.rotation.y = -swing * 1.9;
      front.visible = swing < 0.97;
      sign.visible = swing < 0.3;
      street.showPeople(swing < 0.3 && !looking);
      const wantDusk = DUSK[phase];
      if (dusk !== wantDusk || !background.equals(wantSky)) {
        dusk = Math.abs(wantDusk - dusk) < 0.01 ? wantDusk : dusk + (wantDusk - dusk) * ease;
        background.lerp(wantSky, dusk === wantDusk ? 1 : ease);
      }
      glow();
      for (const d of doors.values()) d.update(dt);
      frontDoor?.update(dt);
      for (const g of [...growing]) {
        g.t = Math.min(1, g.t + dt / 0.9);
        const k = g.t;
        /* Drops in, a little over, and settles. */
        g.o.scale.setScalar(k >= 1 ? 1 : Math.max(0.01, 1 - Math.pow(2, -9 * k) * Math.cos(k * 9)));
        if (k >= 1) growing.splice(growing.indexOf(g), 1);
      }
      const pose = koda.step(dt);
      if (!out) driveAvatar(avatar, pose);
      const outside = where === null && !entering && avatar.root.visible;
      if (street.update(dt, outside ? pose : null, camera.position) && Math.abs(pose.stride) < 0.05 && pose.lie === 0) void koda.waveHello(1.8);
      visitors.update(dt);
      if (where === null) stage.position.y = 0.02 + climb().at(pose.x, pose.z);
      /* The duvet comes up over Koda in bed. */
      if (where) for (const thing of rooms.get(where)?.things ?? []) thing.tuck?.(pose.lie);
    },
    dispose() {
      trip += 1;
      street.dispose();
      visitors.dispose();
      show(true);
      stage.remove(avatar.root);
      scene.remove(root);
      sign.traverse((o) => ((o as Mesh).material as MeshBasicMaterial | undefined)?.map?.dispose());
      disposeTree(root);
      draw.dispose();
      unseen.dispose();
    },
  };
  return handle;
};
