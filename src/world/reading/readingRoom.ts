import { createActor } from "../../skills/kit/world3d/avatar/actor";
import { driveAvatar } from "../../skills/kit/world3d/avatar/drive";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import { ARMCHAIR_SEAT, buildArmchair, buildBookcase, buildFloorLamp, buildOpenBook, buildPottedPlant, buildRainyWindow } from "../../skills/kit/world3d/props/readingNook";
import { createSkyLight, type SkyLook } from "../../skills/kit/world3d/time/skyLight";
import type { DayPhase } from "../../skills/kit/world3d/time/clock";
import type { PlaceBuilder, PlaceHandle } from "../../skills/kit/world3d/World3D";

/**
 * SC15-01 · The Reading Room: Koda in an armchair by a rainy window, reading a
 * book and turning its pages. Calm on purpose: nothing hops, nothing asks to
 * be tapped. The light follows the phone's clock like the City's.
 */
export interface ReadingRoomHandle extends PlaceHandle {
  /** Koda reads (the book up, pages turning), or puts the book in the lap and looks at the child. */
  setReading(on: boolean): void;
  /**
   * Koda rests: book in the lap, eyes shut, breathing with `breath` (asked each
   * frame, 0 empty … 1 full). null: back to the book.
   */
  setRest(breath: (() => number) | null): void;
  /** Rain on the window, to match the sound chosen; dry and clear for any other. */
  setRaining(on: boolean): void;
  /** A panel covers the foot of the screen: look lower, so Koda sits above it. */
  makeRoom(on: boolean): void;
  /** Hold one time of day (a preview); null follows the clock again. */
  holdPhase(phase: DayPhase | null): void;
}

const ROOM = { left: -2.3, right: 2.3, back: -1.35, front: 6.6, height: 3.9 };
const CHAIR = { x: 0.1, z: -0.05, yaw: -0.16 };
const CAMERA = { at: { x: 0, y: 1.16, z: -0.1 }, from: { x: 0.25, y: 2.15, z: 4.9 }, fov: 36 };

/** Where the camera looks (height) while a panel is open. */
const PANEL_LOOK = 0.25;

/** The room's light at each time of day; never so dim that the room is gloomy. No yellow. */
const LOOKS: Record<DayPhase, SkyLook> = {
  morning: { sky: "#ddd4fb", fog: "#ddd4fb", hemiSky: "#fff6f8", hemiGround: "#cbbdf2", hemi: 1.5, sunColor: "#ffeef2", sun: 1.35, glow: 0.15, stars: 0 },
  day: { sky: "#ddd4fb", fog: "#ddd4fb", hemiSky: "#fffaf8", hemiGround: "#cbbdf2", hemi: 1.6, sunColor: "#fff4ee", sun: 1.5, glow: 0, stars: 0 },
  evening: { sky: "#b8a5ea", fog: "#b8a5ea", hemiSky: "#f6d9ee", hemiGround: "#9a86d6", hemi: 1.05, sunColor: "#fbcfe8", sun: 0.7, glow: 0.8, stars: 0 },
  night: { sky: "#5b4d96", fog: "#5b4d96", hemiSky: "#c9bff5", hemiGround: "#5a4b94", hemi: 0.85, sunColor: "#c7d2fe", sun: 0.35, glow: 1, stars: 0 },
};
const LAMP: Record<DayPhase, number> = { morning: 0.2, day: 0, evening: 0.8, night: 1 };

/** Seconds on each page, in turn. */
const PAGE_SECONDS = [7.5, 9, 8, 10] as const;
/** After this many pages Koda looks up for a moment, with a small smile. */
const LOOK_UP_EVERY = 3;
const LOOK_UP_SECONDS = 2.2;
/** Where the book is held, from the middle of the seated Koda: up while reading, in the lap when not. */
const HELD = { y: 0.93, z: 0.56, tilt: -0.72 };
const LAP = { y: 0.72, z: 0.5, tilt: -0.12 };

const ease = (from: number, to: number, step: number) => from + Math.max(-step, Math.min(step, to - from));

export const buildReadingRoom: PlaceBuilder<ReadingRoomHandle> = ({ three, scene, camera, motion, avatar, motions, view }) => {
  const { BoxGeometry, CylinderGeometry, TorusGeometry } = three;
  const root = new three.Group();
  scene.add(root);
  scene.background = new three.Color(LOOKS.day.sky);
  const kit = createRoomKit(three, root, motion, motions);
  const { add } = kit;
  const flat = { shadow: false } as const;

  const hemi = new three.HemisphereLight();
  const sun = new three.DirectionalLight();
  sun.position.set(-3, 5.5, 5);
  sun.target.position.set(0, 0.6, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3.5, bottom: -2, near: 1, far: 14 });
  sun.shadow.bias = -0.0008;
  sun.shadow.radius = 5;
  root.add(hemi, sun, sun.target);

  /* The room: planks, violet walls, a lower panel, a ceiling. It goes on past the camera, so no edge ever shows. */
  const width = ROOM.right - ROOM.left;
  const depth = ROOM.front - ROOM.back;
  const mid = (ROOM.front + ROOM.back) / 2;
  const PLANKS = 8;
  for (let i = 0; i < PLANKS; i++) {
    add(root, new BoxGeometry(width / PLANKS - 0.015, 0.08, depth), i % 2 ? "#c99468" : "#d6a377", ROOM.left + (width / PLANKS) * (i + 0.5), -0.04, mid, flat);
  }
  add(root, new BoxGeometry(width, ROOM.height, 0.12), "#d9cdfb", 0, ROOM.height / 2, ROOM.back - 0.06, flat);
  add(root, new BoxGeometry(width, 0.8, 0.04), "#bfaef4", 0, 0.4, ROOM.back + 0.02, flat);
  add(root, new BoxGeometry(width, 0.06, 0.06), "#a28bec", 0, 0.82, ROOM.back + 0.04, flat);
  for (const x of [ROOM.left - 0.06, ROOM.right + 0.06]) add(root, new BoxGeometry(0.12, ROOM.height, depth), "#cfc1f8", x, ROOM.height / 2, mid, flat);
  add(root, new BoxGeometry(width + 0.24, 0.12, depth), "#ece6fe", 0, ROOM.height + 0.06, mid, flat);

  const rain = buildRainyWindow(kit);
  rain.root.position.set(-0.98, 1.18, ROOM.back + 0.02);
  const shelves = buildBookcase(kit, { width: 1.25, rows: 5 });
  shelves.position.set(1.5, 0, ROOM.back + 0.2);

  /* Rug, chair, lamp, plant. */
  add(root, new CylinderGeometry(1.45, 1.45, 0.02, 48), "#8b6cf0", 0, 0.01, 0.45, flat);
  for (const [r, c] of [[1.24, "#c4b5fd"], [0.8, "#f9a8d4"]] as const) add(root, new TorusGeometry(r, 0.025, 6, 48), c, 0, 0.02, 0.45, flat).rotation.x = Math.PI / 2;
  const chair = buildArmchair(kit);
  chair.position.set(CHAIR.x, 0, CHAIR.z);
  chair.rotation.y = CHAIR.yaw;
  const lamp = buildFloorLamp(kit);
  /* A little in front of the chair, so its light falls on Koda's face and the page. */
  lamp.root.position.set(1.1, 0, 0.32);
  const plant = buildPottedPlant(kit);
  plant.position.set(-1.42, 0, -0.5);

  const light = { phase: undefined as DayPhase | undefined, lamp: 0 };
  let shown: DayPhase = "day";
  const sky = createSkyLight(three, {
    scene, hemi, sun, motion, looks: LOOKS,
    get fixed() { return light.phase; },
    onPhase(phase) {
      shown = phase;
      rain.setPhase(phase);
    },
  });
  light.lamp = LAMP[shown];
  lamp.light(light.lamp);

  camera.position.set(CAMERA.from.x, CAMERA.from.y, CAMERA.from.z);
  camera.lookAt(CAMERA.at.x, CAMERA.at.y, CAMERA.at.z);
  camera.fov = CAMERA.fov;
  camera.updateProjectionMatrix();

  /* Koda stands in front of the chair and sits down as the room opens. */
  root.add(avatar.root);
  const out = (forward: number) => ({ x: CHAIR.x + Math.sin(CHAIR.yaw) * forward, z: CHAIR.z + Math.cos(CHAIR.yaw) * forward });
  const koda = createActor({ ...out(0.62), y: 0 }, CHAIR.yaw, "planted", { expressive: motion });
  koda.restFacing(CHAIR.yaw);
  void koda.sitDown({ ...out(ARMCHAIR_SEAT.z), y: ARMCHAIR_SEAT.y });
  if (!motion) for (let i = 0; i < 60; i++) koda.step(1 / 30); // already sitting: no moving about

  const book = buildOpenBook(kit);
  book.root.rotation.order = "YXZ";
  let reading = true;
  let breath: (() => number) | null = null;
  /** 0 awake … 1 resting: eyes shut, the breath deep enough to see. */
  let calm = 0;
  /** 0 book in the lap, eyes on the child … 1 reading. */
  let held = motion ? 0 : 1;
  let pageTime = 0;
  let pages = 0;
  let lookUp = 0;
  let clock = 0;

  return {
    pickables: () => new Map(),
    frame: 0.95,
    orbit: { target: CAMERA.at, yawLimit: 0.32, minPitch: 0.06, maxPitch: 0.42, zoom: { min: 0.95, max: 1.7 }, bounds: { minX: -0.7, maxX: 0.7, minZ: -0.6, maxZ: 0.6 }, ceiling: ROOM.height - 0.5 },
    setReading(on) {
      reading = on;
      pageTime = 0;
      lookUp = 0;
    },
    setRest(next) {
      breath = next;
      pageTime = 0;
      lookUp = 0;
    },
    setRaining: rain.setRaining,
    makeRoom(on) {
      view.flyTo(on ? { ...CAMERA.at, y: PANEL_LOOK } : CAMERA.at, 1);
    },
    holdPhase(phase) {
      light.phase = phase ?? undefined;
    },
    /* A tap is answered quietly: Koda looks up and smiles, then goes back to the page. */
    tapKoda() {
      lookUp = LOOK_UP_SECONDS;
    },
    update(dt) {
      clock += dt;
      rain.update(dt);
      sky.update(dt);
      light.lamp = motion ? ease(light.lamp, LAMP[shown], dt / 2.5) : LAMP[shown];
      lamp.light(light.lamp);

      const pose = koda.step(dt);
      const open = reading && !breath;
      if (open && lookUp === 0 && motion) {
        pageTime += dt;
        if (pageTime >= PAGE_SECONDS[pages % PAGE_SECONDS.length] && book.turn()) {
          pageTime = 0;
          pages += 1;
        }
      }
      book.update(dt);
      const page = book.turning();
      /* Every few pages, once the page has settled, a look up at the child. */
      if (page === null && pages > 0 && pages % LOOK_UP_EVERY === 0 && pageTime > 1 && pageTime - dt <= 1) lookUp = LOOK_UP_SECONDS;
      const up = open && lookUp === 0;
      if (lookUp > 0) lookUp = Math.max(0, lookUp - dt);
      held = motion ? ease(held, up ? 1 : open ? 0.55 : 0, dt / 0.6) : open ? 1 : 0;
      calm = motion ? ease(calm, breath ? 1 : 0, dt / 1.2) : breath ? 1 : 0;
      const full = breath && motion ? breath() : 0;
      /* Tapped while resting, Koda peeks for a moment. */
      const shut = lookUp > 0 ? 0 : calm;
      const k = held * held * (3 - 2 * held);

      const mix = (a: number, b: number) => a + (b - a) * k;
      const forward = mix(LAP.z, HELD.z);
      book.root.visible = pose.sit > 0.6;
      book.root.position.set(pose.x + Math.sin(pose.yaw) * forward, pose.y + calm * full * 0.02 + mix(LAP.y, HELD.y), pose.z + Math.cos(pose.yaw) * forward);
      book.root.rotation.set(mix(LAP.tilt, HELD.tilt), pose.yaw, 0);
      driveAvatar(avatar, pose, {
        hold: pose.sit * mix(0.8, 1),
        /* Chin down to the page, eyes going along the lines. */
        landing: pose.nod + k * 3.4,
        headTurn: (pose.headTurn ?? 0) + (motion ? k * 0.07 * Math.sin(clock * 1.3) : 0),
        point: page === null ? pose.point : 0.16 * Math.sin(page * Math.PI),
        stretch: pose.stretch * (1 + calm * (full * 0.07 - 0.015)),
        blink: Math.max(pose.blink, shut * 0.94),
        delight: Math.max(pose.delight, lookUp > 0 ? 0.32 * Math.sin((lookUp / LOOK_UP_SECONDS) * Math.PI) : 0),
      });
    },
    dispose() {
      sky.dispose();
      root.remove(avatar.root);
      scene.remove(root);
      disposeTree(root);
    },
  };
};
