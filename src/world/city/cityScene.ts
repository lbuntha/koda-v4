import { walkPace } from "../../skills/kit/world3d/avatar/walk";
import { closest, planRoute, reachable } from "../../skills/kit/world3d/activities/route";
import type { Solid } from "../../skills/kit/world3d/avatar/solids";
import type { Group, Object3D, Mesh, BufferGeometry, MeshStandardMaterial } from "three";
import { createActor, type Actor } from "../../skills/kit/world3d/avatar/actor";
import { driveAvatar } from "../../skills/kit/world3d/avatar/drive";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import { createDust } from "../../skills/kit/world3d/effects/dust";
import { buildDoor, doorSizeFor, type Door } from "../../skills/kit/world3d/props/door";
import { buildPortal, type Portal } from "../../skills/kit/world3d/props/portal";
import { comeOutOfDoor, enterPortal, goThroughDoor, walkAround, type ActivityEnv } from "../../skills/kit/world3d/activities/activities";
import type { Obstacle } from "../../skills/kit/world3d/activities/route";
import { createRoads, roadRoute, type Roads } from "../../skills/kit/world3d/activities/roads";
import { createCrowd } from "../../skills/kit/world3d/activities/crowd";
import { createNearby } from "../../skills/kit/world3d/activities/nearby";
import type { PlaceBuilder, PlaceHandle } from "../../skills/kit/world3d/World3D";
import type { Vec3 } from "../../skills/kit/world3d/physics";
import { translate } from "../../lib/i18n";
import type { CityFriend } from "../../lib/presence/types";
import { CITY_PLACES, ENTRANCE, PLAZA, doorFront, facingOf, placeById, visitablePlaces, type CityPlaceId } from "./places";
import { cityLabels } from "./cityLabels";
import { doorWaiting } from "./doorWaiting";
import { friendAvatar } from "./friendAvatar";
import { neighbours, type CityVisitor } from "./visitors";

/**
 * Koda City in 3D: Koda Plaza with its Koda statue in the middle, every
 * building round it facing the plaza, paths, trees, a river with a boat, an
 * airship, and city life that keeps moving (cars on the plaza road, other
 * Kodas walking about). The child's Koda walks in from the front, the camera
 * following behind. Tap a building: Koda walks there round everything in the
 * way, opens its door and goes in. Simple shapes and batched trees, for phones.
 */
/** Just above Koda's head (and hat), in scene units. */
const KODA_HEAD = 1.75;

export interface CityHandle extends PlaceHandle {
  setRunning(on: boolean): void;
  setFriends(friends: readonly CityFriend[], label: string): void;
  /** How far down the stage the top of Koda's head is (0 top … 1 bottom); null when off screen. The "Go in?" bubble sits on it. */
  kodaHead(): number | null;
  /** Koda walks along the paths to a place and stops in front of it, facing it. "changed" = the child picked elsewhere on the way. */
  walkTo(place: CityPlaceId): Promise<"there" | "changed">;
  /** Tap open ground: Koda changes course and walks there along the paths. */
  tapGround(at: Vec3): boolean;
  /** Koda stops where it is, turns to the child and thinks where to go (the page shows the thought bubble). */
  wonder(): void;
  /** Koda, standing in front, goes in (opens the door, or hops into the portal). */
  goIn(place: CityPlaceId): Promise<"in" | "changed">;
  /** Settles once Koda has come into the city (out of a door, or onto the avenue), or once the child has taken over. */
  readonly arrived: Promise<void>;
  /** The city's paths (where everyone walks), for a map. */
  readonly roads: Roads;
  /** Where everyone else is now: other Kodas and cars. */
  others(): { x: number; z: number; radius: number }[];
  /** Zoom the view (above 1 = closer): the page's + / − buttons. */
  zoom(factor: number): void;
}

export interface CityOptions {
  /** Koda comes out of this place's door (back from it); none = walks in from the city's entrance. */
  from?: CityPlaceId;
  /** Where the child chose to go before coming out: Koda walks there and stops in front (the page then asks to go in). */
  to?: CityPlaceId;
  /** Koda stopped near a place's door or gate (null = walked away): the page asks "Go in?". */
  onNear?(place: CityPlaceId | null): void;
  /** Other Koda users in the city; default the city's own neighbours. */
  visitors?: readonly CityVisitor[];
}

/** A small seeded random, so the trees stand in the same spots every time. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildCity(options: CityOptions = {}): PlaceBuilder<CityHandle> {
  return ({ three, scene, camera, motion, avatar, motions, view, host, pick }) => {
    const { Group: GroupCtor, BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, TorusGeometry } = three;
    const root = new GroupCtor();
    scene.add(root);
    scene.background = new three.Color("#bde4fb");
    scene.fog = new three.Fog("#d6ecfb", 55, 150);

    const materials = new Map<string, MeshStandardMaterial>();
    const mat = (color: string, glow = false) => {
      const key = `${color}|${glow}`;
      let m = materials.get(key);
      if (!m) {
        m = new three.MeshStandardMaterial({ color, roughness: 0.78, flatShading: true, ...(glow ? { emissive: color, emissiveIntensity: 0.6 } : {}) });
        materials.set(key, m);
      }
      return m;
    };
    const add = (parent: Object3D, geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0, opts: { glow?: boolean; shadow?: boolean } = {}): Mesh => {
      const mesh = new three.Mesh(geometry, mat(color, opts.glow));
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

    /* Light. */
    root.add(new three.HemisphereLight("#f2f8ff", "#86b060", 1.3));
    const sun = new three.DirectionalLight("#fff4e2", 2);
    /* The sun's shadows cover the streets round Koda, and move with Koda. */
    const SUN = { x: 10, y: 18, z: 12 };
    sun.position.set(SUN.x, SUN.y, SUN.z);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 70 });
    sun.shadow.bias = -0.0006;
    root.add(sun, sun.target);

    /* Ground, the river on the right, mountains and the skyline far away. */
    const RIVER = { x: 60, w: 8 };
    add(root, new BoxGeometry(260, 0.2, 260), "#8fcb67", 0, -0.1, -10, { shadow: false });
    const river = add(root, new BoxGeometry(RIVER.w, 0.05, 200), "#5ec4ee", RIVER.x, 0.02, -10, { shadow: false });
    river.material = new three.MeshStandardMaterial({ color: "#5ec4ee", emissive: "#2aa6dd", emissiveIntensity: 0.25, roughness: 0.2, metalness: 0.1 });
    for (const x of [RIVER.x - RIVER.w / 2 - 0.2, RIVER.x + RIVER.w / 2 + 0.2]) add(root, new BoxGeometry(0.4, 0.2, 200), "#d8c7a8", x, 0.08, -10, { shadow: false });
    const bridge = group(RIVER.x, 0, 6);
    add(bridge, new BoxGeometry(RIVER.w + 1.2, 0.22, 2.4), "#c08a55", 0, 0.4, 0);
    for (const z of [-1.1, 1.1]) add(bridge, new BoxGeometry(RIVER.w + 1.2, 0.45, 0.1), "#a16f43", 0, 0.7, z);
    for (const [x, z, h, c] of [[-80, -120, 40, "#a7c4e0"], [-45, -125, 52, "#b6cde6"], [-12, -130, 34, "#a7c4e0"], [-110, -90, 36, "#b6cde6"]] as const) {
      add(root, new ConeGeometry(h * 0.75, h, 6), c, x, h / 2 - 0.5, z, { shadow: false });
      add(root, new ConeGeometry(h * 0.22, h * 0.3, 6), "#ffffff", x, h - 0.5 - h * 0.15, z, { shadow: false });
    }
    const towers = seeded(7);
    for (let i = 0; i < 18; i++) {
      const h = 14 + towers() * 30;
      const w = 4 + towers() * 4;
      add(root, new BoxGeometry(w, h, w), i % 3 ? "#b9cde6" : "#a9bfdc", 15 + i * 6.5, h / 2, -100 - towers() * 15, { shadow: false });
    }

    /* Koda Plaza: paving, a road round it, paths out to every door, the Koda statue fountain. */
    add(root, new CylinderGeometry(PLAZA.r, PLAZA.r, 0.06, 48), "#f4ece0", 0, 0.03, 0, { shadow: false });
    const ROAD = { r: PLAZA.r + 1.5, w: 1.4 };
    const ring = add(root, new TorusGeometry(ROAD.r, ROAD.w, 4, 72), "#d4cce4", 0, 0.01, 0, { shadow: false });
    ring.rotation.x = Math.PI / 2;
    ring.scale.z = 0.05;
    add(root, new BoxGeometry(3.6, 0.05, ENTRANCE.z + 6 - PLAZA.r), "#efe5d6", 0, 0.025, (ENTRANCE.z + 6 + PLAZA.r) / 2, { shadow: false });
    /*
     * Each door's path: out from the plaza road, bending round any other
     * building in the way (never through one), to the door. One line for
     * both the paving drawn here and the road everyone walks (below).
     */
    const pathOf = new Map<CityPlaceId, { x: number; z: number }[]>();
    for (const place of CITY_PLACES) {
      const door = doorFront(place, 0.3);
      const dir = Math.atan2(door.x, door.z);
      const start = { x: Math.sin(dir) * (ROAD.r + ROAD.w), z: Math.cos(dir) * (ROAD.r + ROAD.w) };
      if (Math.hypot(door.x, door.z) <= ROAD.r + ROAD.w) continue;
      const others: Obstacle[] = CITY_PLACES.filter((p) => p.id !== place.id).map((p) => ({ x: p.at.x, z: p.at.z, r: Math.hypot(p.size.w, p.size.d) / 2 + 1.6 }));
      const line = [start, ...planRoute(start, door, others).map((p) => ({ x: p.x, z: p.z }))];
      pathOf.set(place.id, line);
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1];
        const b = line[i];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        /* A touch longer than the stretch, so the bends join with no gap. */
        const piece = add(root, new BoxGeometry(2, 0.04, len + (i < line.length - 1 ? 1.6 : 0)), "#efe5d6", (a.x + b.x) / 2, 0.022, (a.z + b.z) / 2, { shadow: false });
        piece.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      }
    }
    const fountain = group(0, 0, 0);
    fountain.scale.setScalar(1.6);
    add(fountain, new CylinderGeometry(1.7, 1.85, 0.42, 32), "#c7d2fe", 0, 0.21);
    const water = add(fountain, new CylinderGeometry(1.52, 1.52, 0.06, 32), "#7dd3fc", 0, 0.42, 0, { glow: true, shadow: false });
    if (motion) motions.add(water, { motion: "breathe", amount: 0.015, speed: 1.2 });
    add(fountain, new CylinderGeometry(0.55, 0.65, 0.7, 16), "#e0e7ff", 0, 0.75);
    /* The Koda statue: a friendly violet bear holding a star. */
    const statue = group(0, 1.1, 0, fountain);
    add(statue, new SphereGeometry(0.6, 16, 12), "#8b5cf6", 0, 0.55, 0).scale.set(1, 1.1, 0.9);
    add(statue, new SphereGeometry(0.55, 16, 12), "#8b5cf6", 0, 1.45, 0);
    for (const x of [-0.42, 0.42]) add(statue, new SphereGeometry(0.2, 12, 8), "#7c3aed", x, 1.9, 0);
    add(statue, new SphereGeometry(0.26, 12, 8), "#ede9fe", 0, 1.33, 0.42).scale.set(1, 0.75, 0.6);
    for (const x of [-0.18, 0.18]) add(statue, new SphereGeometry(0.06, 8, 6), "#1e1b4b", x, 1.55, 0.48);
    const star = add(statue, new ConeGeometry(0.22, 0.1, 5), "#c4b5fd", 0, 0.65, 0.62, { glow: true });
    star.rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const jet = add(fountain, new SphereGeometry(0.09, 8, 6), "#bae6fd", Math.cos(a) * 1.05, 0.62, Math.sin(a) * 1.05, { glow: true, shadow: false });
      if (motion) motions.add(jet, { motion: "bob", amount: 0.18, speed: 2.2 }, { phase: i });
    }

    /* Signs over the buildings, in the child's language. */
    const labels = cityLabels(three, camera, host, pick);

    const windows = (g: Group, w: number, h: number, d: number, rows: number, cols: number) => {
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const x = -w / 2 + (w / (cols + 1)) * (c + 1);
          if (Math.abs(x) < DOOR.w / 2 + 0.4 && r === 0) continue; // the door's spot
          add(g, new BoxGeometry(0.55, 0.6, 0.04), "#bfe6ff", x, 1.2 + r * (h / (rows + 0.5)), d / 2 + 0.02, { glow: true, shadow: false });
        }
    };
    /* A pitched roof: a triangle the depth of the building, run along its width. */
    const gable = (g: Group, w: number, d: number, y: number, color: string) => {
      const shape = new three.Shape();
      shape.moveTo(-d / 2 - 0.2, 0);
      shape.lineTo(d / 2 + 0.2, 0);
      shape.lineTo(0, d * 0.5);
      shape.closePath();
      const geometry = new three.ExtrudeGeometry(shape, { depth: w + 0.3, bevelEnabled: false });
      geometry.translate(0, 0, -(w + 0.3) / 2);
      add(g, geometry, color, 0, y, 0).rotation.y = Math.PI / 2;
    };

    /* One building, by style. Its front (+z) faces the plaza. */
    const doors = new Map<CityPlaceId, Door>();
    const portals = new Map<CityPlaceId, Portal>();
    const pickables = new Map<string, Object3D>();
    const obstacles: Obstacle[] = [{ x: 0, z: 0, r: 3.4 }];
    /** What Koda cannot walk through: the fountain's basin, every building, trees and lamp posts. */
    const solids: Solid[] = [{ x: 0, z: 0, r: 1.85 * 1.6 }];
    /* Doors fit the child's own Koda (ears and hat included), with room to spare. */
    const fit = doorSizeFor(three, avatar.root, { width: 1.1, height: 2 });
    const DOOR = { w: fit.width, h: fit.height };
    const signs = new Map<CityPlaceId, Object3D>();
    for (const place of CITY_PLACES) {
      const g = group(place.at.x, 0, place.at.z);
      g.rotation.y = facingOf(place);
      g.name = `place:${place.id}`;
      pickables.set(g.name, g);
      const { w, h, d } = place.size;
      if (place.style === "castle") {
        /* The castle stands back from its gate (the portal stays open in front). */
        solids.push({ x: place.at.x - 1.4 * Math.sin(g.rotation.y), z: place.at.z - 1.4 * Math.cos(g.rotation.y), w, d, yaw: g.rotation.y });
      } else if (place.style !== "park") solids.push({ x: place.at.x, z: place.at.z, w: w + 0.12, d: d + 0.12, yaw: g.rotation.y });
      obstacles.push({ x: place.at.x, z: place.at.z, r: Math.hypot(w, d) / 2 * 0.92 });
      const withDoor = place.style !== "park" && place.style !== "castle";
      if (place.style === "park") {
        /* Fun Park: a turning wheel with cabins, and a gate. */
        const wheel = group(0, h * 0.55, -0.3, g);
        add(wheel, new TorusGeometry(h * 0.42, 0.08, 8, 40), place.roof);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const spoke = add(wheel, new BoxGeometry(0.05, h * 0.84, 0.05), "#fbcfe8");
          spoke.rotation.z = a;
          add(wheel, new BoxGeometry(0.4, 0.34, 0.34), ["#38bdf8", "#34d399", "#a78bfa", "#f472b6"][i % 4], Math.cos(a) * h * 0.42, Math.sin(a) * h * 0.42, 0);
        }
        if (motion) motions.add(wheel, { motion: "spin", speed: 0.25, axis: "z" });
        for (const x of [-0.5, 0.5]) add(g, new BoxGeometry(0.16, h * 0.6, 0.16), "#db2777", x * h * 0.5, h * 0.3, -0.3);
        for (const x of [-1.2, 1.2]) add(g, new BoxGeometry(0.18, 1.8, 0.18), "#ec4899", x, 0.9, d / 2);
        add(g, new BoxGeometry(2.6, 0.35, 0.22), "#f472b6", 0, 1.9, d / 2);
      } else if (place.style === "castle") {
        /* Adventure Zone: a castle on a hill, with a portal at its gate. */
        add(g, new SphereGeometry(4.5, 20, 12), "#86c162", 0, -3.2, -1.5, { shadow: false });
        add(g, new BoxGeometry(w, h, d), place.wall, 0, h / 2 + 0.6, -1.4);
        for (const [x, z] of [[-w / 2, -0.2], [w / 2, -0.2], [-w / 2, -2.6], [w / 2, -2.6]] as const) {
          add(g, new CylinderGeometry(0.45, 0.5, h + 1.2, 12), place.wall, x, (h + 1.2) / 2 + 0.6, z);
          add(g, new ConeGeometry(0.6, 1.1, 12), place.roof, x, h + 2.4, z);
        }
        const portal = buildPortal(three, motions, { tone: place.roof, radius: 0.75 }, motion);
        portal.root.position.set(0, 0, d / 2 + 0.6);
        g.add(portal.root);
        portals.set(place.id, portal);
      } else {
        add(g, new BoxGeometry(w, h, d), place.wall, 0, h / 2, 0);
        add(g, new BoxGeometry(w + 0.12, 0.25, d + 0.12), "#e9dcc6", 0, 0.12, 0);
        windows(g, w, h, d, place.style === "school" || place.style === "tower" ? 3 : 1, Math.max(2, Math.round(w / 1.1)));
        if (place.style === "house" || place.style === "library" || place.style === "studio" || place.style === "shop" || place.style === "cafe") gable(g, w, d, h, place.roof);
        if (place.style === "school") {
          gable(g, w, d, h, place.roof);
          const tower = group(0, h, 0.2, g);
          add(tower, new BoxGeometry(1.6, 2.2, 1.6), place.wall, 0, 1.1, 0);
          add(tower, new ConeGeometry(1.3, 1.5, 4), place.roof, 0, 2.95, 0).rotation.y = Math.PI / 4;
          add(tower, new CylinderGeometry(0.55, 0.55, 0.06, 24), "#ffffff", 0, 1.3, 0.81).rotation.x = Math.PI / 2;
          const hand = add(tower, new BoxGeometry(0.05, 0.42, 0.03), "#1e1b4b", 0, 1.42, 0.86);
          if (motion) motions.add(hand, { motion: "spin", speed: 0.4, axis: "z" });
          add(tower, new BoxGeometry(0.05, 0.8, 0.05), "#4c1d95", 0, 4.1, 0);
          const flag = add(tower, new BoxGeometry(0.5, 0.3, 0.03), "#f472b6", 0.26, 4.35, 0);
          if (motion) motions.add(flag, { motion: "sway", amount: 0.15, speed: 1.6 });
        }
        if (place.style === "dome" || place.style === "lab" || place.style === "hall") {
          add(g, new SphereGeometry(Math.min(w, d) * 0.45, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), place.style === "lab" ? "#bae6fd" : place.roof, 0, h, 0);
        }
        if (place.style === "hall") {
          for (const x of [-1.5, -0.75, 0.75, 1.5]) add(g, new CylinderGeometry(0.12, 0.12, h - 0.3, 10), "#ffffff", x, (h - 0.3) / 2 + 0.25, d / 2 + 0.25);
          add(g, new BoxGeometry(w, 0.2, 0.7), place.wall, 0, h - 0.05, d / 2 + 0.25);
          const flag = add(g, new BoxGeometry(0.6, 0.36, 0.03), "#8b5cf6", 0.32, h + Math.min(w, d) * 0.45 + 0.9, 0);
          add(g, new BoxGeometry(0.05, 1.2, 0.05), "#4c1d95", 0, h + Math.min(w, d) * 0.45 + 0.6, 0);
          if (motion) motions.add(flag, { motion: "sway", amount: 0.15, speed: 1.6 });
        }
        if (place.style === "tower") {
          add(g, new CylinderGeometry(0.06, 0.06, 1.4, 8), "#4c1d95", 0, h + 0.7, 0);
          const tip = add(g, new SphereGeometry(0.16, 10, 8), "#22d3ee", 0, h + 1.45, 0, { glow: true });
          if (motion) motions.add(tip, { motion: "twinkle", amount: 0.6, speed: 1.5 });
        }
        if (place.style === "shop" || place.style === "cafe") {
          for (let i = 0; i < 7; i++) {
            const stripe = add(g, new BoxGeometry(w / 7, 0.06, 0.9), i % 2 ? "#ffffff" : place.style === "shop" ? "#8b5cf6" : "#e11d48", -w / 2 + (w / 7) * (i + 0.5), 1.9, d / 2 + 0.4);
            stripe.rotation.x = 0.35;
          }
        }
        if (place.style === "cafe") {
          for (const x of [-1.9, 1.9]) {
            add(g, new CylinderGeometry(0.3, 0.3, 0.05, 14), "#ffffff", x, 0.6, d / 2 + 0.9);
            add(g, new CylinderGeometry(0.04, 0.04, 0.6, 6), "#9a3412", x, 0.3, d / 2 + 0.9);
          }
        }
        if (place.style === "pavilion") {
          add(g, new ConeGeometry(Math.hypot(w, d) * 0.6, 1.2, 8), place.roof, 0, h + 0.6, 0);
        }
      }
      if (withDoor) {
        const door = buildDoor(three, { width: DOOR.w, height: DOOR.h, color: "#c08a55", frame: "#ffffff", hinge: "left" }, motion);
        door.root.position.set(0, 0, d / 2 + 0.02);
        g.add(door.root);
        add(g, new BoxGeometry(DOOR.w, DOOR.h, 0.02), "#4c1d95", 0, DOOR.h / 2, d / 2 + 0.005, { shadow: false });
        doors.set(place.id, door);
      }
      /* The name hangs on the front, over the door, as a shop sign does (castle and park: over the gate). */
      const label = translate(place.label) + (place.opens.kind === "soon" ? ` · ${translate("world.city.soon")}` : "");
      const board = labels.add(label, place.roof, place.style === "castle" ? 4.6 : place.style === "park" ? 3.6 : DOOR.h + 0.75, place.id, place.opens.kind === "soon");
      board.position.z = place.style === "castle" ? d / 2 + 0.6 : d / 2 + 0.5;
      g.add(board);
      signs.set(place.id, board);
    }

    /* Trees (green, and pink in flower), in two batched meshes each part: light on a phone. */
    {
      const random = seeded(42);
      const spots: { x: number; z: number; s: number; pink: boolean }[] = [];
      const clear = (x: number, z: number) => {
        if (Math.hypot(x, z) < PLAZA.r + 2.2) return false;
        if (Math.abs(x) < 3.5 && z > 0) return false; // the avenue
        if (Math.abs(x - RIVER.x) < RIVER.w / 2 + 1.5) return false; // the river
        for (const line of pathOf.values()) {
          // Keep every path to a door clear, bends and all.
          for (let i = 1; i < line.length; i++) {
            const a = line[i - 1];
            const b = line[i];
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
            if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < 2.6) return false;
          }
        }
        for (const o of obstacles) if (Math.hypot(x - o.x, z - o.z) < o.r + 1.1) return false;
        for (const p of CITY_PLACES) {
          const f = doorFront(p, 1.2);
          if (Math.hypot(x - f.x, z - f.z) < 2.2) return false;
        }
        return spots.every((t) => Math.hypot(x - t.x, z - t.z) > 2.6);
      };
      for (let i = 0; i < 3000 && spots.length < 260; i++) {
        const x = -75 + random() * 150;
        const z = -70 + random() * 120;
        if (clear(x, z)) spots.push({ x, z, s: 0.8 + random() * 0.5, pink: random() < 0.25 });
      }
      const trunk = new three.InstancedMesh(new CylinderGeometry(0.14, 0.2, 1.2, 6), mat("#8a5d3b"), spots.length);
      const green = new three.InstancedMesh(new three.IcosahedronGeometry(0.85, 0), mat("#5aa646"), spots.filter((t) => !t.pink).length);
      const pink = new three.InstancedMesh(new three.IcosahedronGeometry(0.85, 0), mat("#f9a8d4"), spots.filter((t) => t.pink).length);
      const m = new three.Matrix4();
      const q = new three.Quaternion();
      let gi = 0;
      let pi = 0;
      spots.forEach((t, i) => {
        m.compose(new three.Vector3(t.x, 0.6 * t.s, t.z), q, new three.Vector3(t.s, t.s, t.s));
        trunk.setMatrixAt(i, m);
        m.compose(new three.Vector3(t.x, 1.75 * t.s, t.z), q, new three.Vector3(t.s, t.s * 1.05, t.s));
        if (t.pink) pink.setMatrixAt(pi++, m);
        else green.setMatrixAt(gi++, m);
      });
      for (const mesh of [trunk, green, pink]) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        root.add(mesh);
      }
      for (const t of spots) {
        obstacles.push({ x: t.x, z: t.z, r: 0.55 * t.s });
        solids.push({ x: t.x, z: t.z, r: 0.25 * t.s });
      }
    }

    /*
     * The roads everyone keeps to: the avenue from the city's entrance, a walk
     * round the plaza (on the paving, clear of the fountain), and the path up
     * to each door.
     */
    const roads: Roads = (() => {
      const r = createRoads();
      const WALK_R = PLAZA.r - 1.4;
      const spokes = [...CITY_PLACES.map((p) => ({ id: p.id as string, end: doorFront(p, 3.2) })), { id: "avenue", end: { x: ENTRANCE.x, z: ENTRANCE.z } }];
      const angles = [...Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2), ...spokes.map((s) => Math.atan2(s.end.z, s.end.x))].map((a) => (a + Math.PI * 2) % (Math.PI * 2));
      const ring = [...new Set(angles.map((a) => Math.round(a * 1000) / 1000))].sort((a, b) => a - b).map((a) => ({ a, id: r.point({ x: Math.cos(a) * WALK_R, z: Math.sin(a) * WALK_R }) }));
      ring.forEach((p, i) => r.link(p.id, ring[(i + 1) % ring.length].id));
      for (const spoke of spokes) {
        const a = (Math.atan2(spoke.end.z, spoke.end.x) + Math.PI * 2) % (Math.PI * 2);
        const on = ring.reduce((best, p) => (Math.abs(p.a - a) < Math.abs(best.a - a) ? p : best), ring[0]);
        const out = r.point({ x: Math.cos(a) * (ROAD.r + ROAD.w + 0.5), z: Math.sin(a) * (ROAD.r + ROAD.w + 0.5) });
        /* Along the door's own path, bends included (see pathOf). */
        const bends = (pathOf.get(spoke.id as CityPlaceId) ?? []).slice(1, -1).map((p) => r.point(p));
        r.line(on.id, out, ...bends, r.point(spoke.end));
      }
      return r;
    })();

    /* Lamps along the avenue and every path, and round the plaza. */
    {
      const lamps: Obstacle[] = [];
      roads.hazards = lamps;
      const spots: { x: number; z: number }[] = [];
      for (let z = PLAZA.r + 5; z < ENTRANCE.z + 4; z += 7) spots.push({ x: -2.6, z }, { x: 2.6, z });
      /* Along each door's path (its bends too), every 8 m, side to side. */
      for (const line of pathOf.values()) {
        let i = 0;
        for (let k = 1; k < line.length; k++) {
          const a = line[k - 1];
          const b = line[k];
          const len = Math.hypot(b.x - a.x, b.z - a.z);
          const ux = (b.x - a.x) / len;
          const uz = (b.z - a.z) / len;
          for (let d = k === 1 ? 4 : 3; d < len - (k === line.length - 1 ? 2.5 : 1); d += 8, i++) {
            const side = i % 2 ? 1.7 : -1.7;
            spots.push({ x: a.x + ux * d - uz * side, z: a.z + uz * d + ux * side });
          }
        }
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        spots.push({ x: Math.cos(a) * PLAZA.r, z: Math.sin(a) * PLAZA.r });
      }
      for (const { x, z } of spots) {
        // A lamp beside one path can sit directly across another at a junction.
        if (roads.links.some(([a, b]) => closest(roads.points[a], roads.points[b], { x, z }).d < 1.2)) continue;
        if (lamps.some((other) => Math.hypot(other.x - x, other.z - z) < 1.8)) continue;
        const lamp = group(x, 0, z);
        lamp.name = "city-lamp";
        add(lamp, new CylinderGeometry(0.07, 0.1, 2.4, 8), "#312e81", 0, 1.2);
        const bulb = add(lamp, new SphereGeometry(0.2, 10, 8), "#f9a8d4", 0, 2.5, 0, { glow: true });
        if (motion) motions.add(bulb, { motion: "twinkle", amount: 0.3, speed: 0.8 }, { phase: x + z });
        const clearance = { x, z, r: 0.85 };
        lamps.push(clearance);
        obstacles.push(clearance);
        solids.push({ x, z, r: 0.28 });
      }
    }

    /* City life: cars round the plaza road, a boat on the river, an airship in the sky. */
    /* Everyone moving about: walkers step round each other, cars stop for people. */
    const crowd = createCrowd();
    const cars: { g: Group; angle: number; speed: number; pace: number }[] = [];
    ["#ef4444", "#3b82f6", "#10b981", "#8b5cf6"].forEach((color, i) => {
      const car = group(0, 0, 0);
      add(car, new BoxGeometry(0.62, 0.3, 1.0), color, 0, 0.28, 0);
      add(car, new BoxGeometry(0.52, 0.26, 0.55), "#e0f2fe", 0, 0.55, -0.05);
      for (const [x, z] of [[-0.3, -0.32], [0.3, -0.32], [-0.3, 0.32], [0.3, 0.32]] as const) add(car, new CylinderGeometry(0.12, 0.12, 0.08, 10), "#1f2937", x, 0.13, z).rotation.z = Math.PI / 2;
      car.scale.setScalar(0.85);
      const entry = { g: car, angle: (i / 4) * Math.PI * 2, speed: 0.22 + i * 0.03, pace: 1 };
      cars.push(entry);
      crowd.add({ id: `car-${i}`, at: () => ({ x: car.position.x, z: car.position.z }), radius: 0.6 });
    });
    const boat = group(RIVER.x, 0.05, 0);
    add(boat, new BoxGeometry(1.2, 0.4, 2.4), "#ffffff", 0, 0.2, 0);
    add(boat, new BoxGeometry(1.24, 0.12, 2.44), "#e11d48", 0, 0.05, 0);
    add(boat, new BoxGeometry(0.8, 0.45, 0.9), "#bae6fd", 0, 0.6, 0.2);
    const airship = group(-40, 16, -30);
    airship.scale.setScalar(1.8);
    add(airship, new SphereGeometry(1, 20, 12), "#c4b5fd", 0, 0, 0, { shadow: false }).scale.set(2.4, 1, 1);
    add(airship, new BoxGeometry(0.8, 0.35, 0.45), "#8b5cf6", 0, -1.05, 0, { shadow: false });
    for (const y of [-0.5, 0.5]) add(airship, new BoxGeometry(0.6, 0.06, 0.5), "#8b5cf6", -2.3, y, 0, { shadow: false });

    /* Other Koda users: little Kodas strolling from place to place. */
    const people: { id: string; g: Group; actor: Actor; rest: number; next: () => Vec3; visiting?: boolean; away?: { left: number; done: () => void } }[] = [];
    /* Spots to stroll to: beside each door (never on the path in), and round the plaza. */
    const beside = (p: (typeof CITY_PLACES)[number], i: number) => {
      const f = doorFront(p, 2.6);
      const len = Math.hypot(f.x, f.z) || 1;
      const side = i % 2 ? 1.9 : -1.9;
      return { x: f.x - (f.z / len) * side, z: f.z + (f.x / len) * side };
    };
    const strollSpots = () => [...CITY_PLACES.filter((place) => place.id !== "home").map(beside), { x: 3.2, z: 3.2 }, { x: -3.2, z: 3.2 }, { x: 0, z: 14 }, { x: -3.2, z: -3.2 }, { x: 3.2, z: -3.2 }];
    const wander = seeded(99);
    const visitorBody = (tone: string) => {
      const g = group(0, 0, 0);
      add(g, new SphereGeometry(0.3, 14, 10), tone, 0, 0.42, 0).scale.set(1, 1.12, 0.9);
      add(g, new SphereGeometry(0.28, 14, 10), tone, 0, 0.92, 0);
      for (const x of [-0.2, 0.2]) add(g, new SphereGeometry(0.1, 8, 6), tone, x, 1.17, 0);
      add(g, new SphereGeometry(0.14, 10, 8), "#fdf2f8", 0, 0.86, 0.22).scale.set(1, 0.75, 0.6);
      for (const x of [-0.09, 0.09]) add(g, new SphereGeometry(0.035, 6, 5), "#1e1b4b", x, 0.98, 0.25);
      for (const x of [-0.12, 0.12]) add(g, new CylinderGeometry(0.07, 0.07, 0.22, 8), tone, x, 0.11, 0);
      return g;
    };
    (options.visitors ?? neighbours(14)).forEach((visitor) => {
      const g = visitorBody(visitor.tone);
      if (visitor.name) {
        const tag = labels.add(visitor.name, visitor.tone, 1.6);
        g.add(tag);
      }
      const spots = strollSpots();
      const start = spots[Math.floor(wander() * spots.length)];
      const actor = createActor({ x: start.x, y: 0, z: start.z }, wander() * 6);
      crowd.add({ id: visitor.id, at: () => actor.pose(), radius: 0.35 });
      actor.steer(crowd.steerFor(visitor.id));
      /* Neighbours keep out of buildings, the fountain, trees and lamps too. */
      actor.solids(solids, { radius: 0.3 });
      people.push({ id: visitor.id, g, actor, rest: wander() * 3, next: () => {
        const s = spots[Math.floor(wander() * spots.length)];
        return { x: s.x + (wander() - 0.5) * 0.6, y: 0, z: s.z + (wander() - 0.5) * 0.6 };
      } });
    });

    /**
     * A neighbour's visit: along the road to the door, open it, walk in (gone
     * from sight and from the crowd), a while inside, then out the same door.
     */
    /** Set on dispose: visits in progress stop where they are. */
    let disposed = false;
    const visit = async (person: (typeof people)[number], door: Door) => {
      person.visiting = true;
      const theirs: ActivityEnv = { actor: person.actor, motion, space: root, obstacles, roads, live: () => !disposed, who: person.id };
      await goThroughDoor(theirs, door, {
        hide: () => {
          person.g.visible = false;
          crowd.remove(person.id);
        },
      });
      if (disposed) return;
      await new Promise<void>((done) => {
        person.away = { left: 4 + wander() * 8, done };
      });
      if (disposed) return;
      await comeOutOfDoor(theirs, door, {
        show: () => {
          person.g.visible = true;
          crowd.add({ id: person.id, at: () => person.actor.pose(), radius: 0.35 });
        },
      });
      person.visiting = false;
      person.rest = 1 + wander() * 3;
    };

    /* The child's Koda. */
    root.add(avatar.root);
    const koda = createActor({ x: ENTRANCE.x, y: 0, z: ENTRANCE.z }, Math.PI, "planted", { expressive: motion });
    koda.restFacing(Math.PI);
    crowd.add({ id: "koda", at: () => koda.pose(), radius: 0.4 });
    koda.steer(crowd.steerFor("koda"));
    koda.solids(solids, { radius: 0.3 });
    const dust = createDust(three, root, "#e7dccb");
    /** Where a drag on Koda has turned Koda to (null once Koda walks). */
    let cityTurned: number | null = null;
    const env: ActivityEnv = { actor: koda, motion, space: root, obstacles, roads, pace: walkPace };
    const AVENUE = { x: 0, z: PLAZA.r + 18 };
    const show = (on: boolean) => void (avatar.root.visible = on);
    let trip = 0;

    /* Start outside the actual door. Keep the camera on the plaza side until Koda clears the roof. */
    const origin = options.from && doors.has(options.from) ? placeById(options.from) : undefined;
    const opening = origin ? doorFront(origin, 1.2) : { x: ENTRANCE.x, z: ENTRANCE.z - 3.2 };
    const at = { ...opening, y: 1.1 };
    const openingYaw = origin ? facingOf(origin) + 0.42 : 0;
    let exiting = Boolean(origin);
    camera.position.set(at.x + Math.sin(openingYaw) * 11, at.y + 6.2, at.z + Math.cos(openingYaw) * 11);
    camera.lookAt(at.x, at.y, at.z);
    camera.fov = 48;
    camera.updateProjectionMatrix();

    /* Where Koda stands to go into a place: before its door, or before the castle's portal. */
    const frontOf = (id: CityPlaceId): Vec3 => {
      const portal = portals.get(id);
      if (portal) return portal.front(0.9, root);
      const f = doorFront(placeById(id), 1.3);
      return { x: f.x, y: 0, z: f.z };
    };
    const friendTone = "#7c3aed";
    type FriendActor = {
      id: string;
      crowdId: string;
      visual: ReturnType<typeof friendAvatar>;
      generation: string;
      revision: number;
      g: Group;
      actor: Actor;
      label: string;
      tag?: Object3D;
      door?: Door;
    };
    const friends = new Map<string, FriendActor>();
    const waiting = doorWaiting(frontOf);
    const waitingSpot = (who: string, place: CityPlaceId) => {
      const occupied = people.filter((person) => person.g.visible).map((person) => person.actor.pose());
      if (who !== "koda") occupied.push(koda.pose());
      for (const other of friends.values()) {
        if (other.crowdId !== who) occupied.push(other.actor.pose());
      }
      return waiting.reserve(who, place, occupied);
    };
    const clearTag = (friend: FriendActor) => {
      if (!friend.tag) return;
      labels.remove(friend.tag);
      friend.tag = undefined;
    };
    const stopFriend = (friend: FriendActor) => {
      const pose = friend.actor.pose();
      friend.actor.place(pose, pose.yaw);
      friend.door?.release(friend.crowdId);
      friend.door = undefined;
    };
    const removeFriend = (friend: FriendActor) => {
      friends.delete(friend.id);
      waiting.release(friend.crowdId);
      stopFriend(friend);
      crowd.remove(friend.crowdId);
      clearTag(friend);
      friend.visual.clear();
      friend.g.traverse((part) => (part as Mesh).geometry?.dispose());
      root.remove(friend.g);
    };
    const setFriends = (roster: readonly CityFriend[], label: string) => {
      if (disposed) return;
      const generations = new Map(roster.map((value) => [value.id, value.generation]));
      for (const friend of friends.values()) {
        if (generations.get(friend.id) !== friend.generation) removeFriend(friend);
      }
      for (const value of roster) {
        let friend = friends.get(value.id);
        if (!friend) {
          // A late viewer doesn't see a walk into a building that already happened.
          if (value.state === "entered") continue;
          const start = value.state === "arrived" ? frontOf(value.place) : { x: 2, y: 0, z: AVENUE.z };
          const actor = createActor(start, Math.PI);
          const g = group(0, 0, 0);
          const fallback = visitorBody(friendTone);
          g.add(fallback);
          const visual = friendAvatar(three, root, fallback);
          g.position.set(start.x, start.y, start.z);
          const crowdId = `city-friend-${value.generation}`;
          g.name = crowdId;
          actor.solids(solids, { radius: 0.3 });
          actor.steer(crowd.steerFor(crowdId));
          crowd.add({ id: crowdId, at: () => actor.pose(), radius: 0.35 });
          friend = { id: value.id, crowdId, generation: value.generation, revision: -1, g, actor, visual, label: "" };
          friends.set(value.id, friend);
        }
        friend.visual.dress(value.appearance);
        const nickname = value.nickname || label;
        const name = value.state === "arrived" ? translate("world.city.friendWaiting", { name: nickname }) : nickname;
        if (friend.label !== name) {
          clearTag(friend);
          friend.label = name;
          friend.tag = labels.add(name, friendTone, 1.6);
          friend.g.add(friend.tag);
        }
        if (friend.tag) friend.tag.position.y = value.appearance ? 2.45 : 1.6;
        if (friend.revision >= value.revision) continue;
        friend.revision = value.revision;
        stopFriend(friend);
        const active = friend;
        const live = () => friends.get(value.id) === active && active.revision === value.revision;
        const env: ActivityEnv = { actor: active.actor, motion, space: root, obstacles, roads, live, who: active.crowdId, pace: walkPace };
        if (value.state === "walking") {
          const spot = waitingSpot(active.crowdId, value.place);
          if (motion) void walkAround(env, spot);
        } else if (value.state === "arrived") {
          // Confirm the actual publisher's door state even if local animation lagged.
          const front = waitingSpot(active.crowdId, value.place);
          const place = placeById(value.place);
          active.actor.place(front, Math.atan2(place.at.x - front.x, place.at.z - front.z));
        } else if (value.state === "idle") {
          waiting.release(active.crowdId);
        } else if (value.state === "entered") {
          const door = doors.get(value.place);
          const portal = portals.get(value.place);
          if (motion && portal) {
            void enterPortal(env, portal, { hide: () => { if (live()) removeFriend(active); } });
            continue;
          }
          if (!motion || !door) {
            removeFriend(active);
            continue;
          }
          active.door = door;
          const enter = async () => {
            if (exiting && origin?.id === value.place) await exitComplete;
            if (!live()) return;
            await goThroughDoor(env, door);
            if (live()) removeFriend(active);
          };
          void enter();
        }
      }
    };
    const openingTrip = ++trip;
    const exitDoor = async () => {
      if (!origin) return;
      const out = doorFront(origin, 4.2);
      const go: ActivityEnv = { ...env, live: () => !disposed };
      const door = doors.get(origin.id)!;
      await comeOutOfDoor(go, door, { to: { ...out, y: 0 } });
      exiting = false;
      if (!motion || disposed) return;
      // Look down the path from over one shoulder, without swinging through the house.
      const ahead = doorFront(origin, 5.8);
      view.flyTo({ ...ahead, y: 1.1 }, 0.92, facingOf(origin) + 2.45);
    };
    const exitComplete = exitDoor();
    const arrive = async () => {
      if (origin) {
        await exitComplete;
        if (options.to || disposed || openingTrip !== trip) return;
      } else if (options.to) {
        koda.place({ ...AVENUE, y: 0 }, Math.PI);
        return;
      }
      await walkAround({ ...env, live: () => openingTrip === trip }, { ...AVENUE, y: 0 });
      if (openingTrip === trip && motion) await koda.face(Math.PI);
    };
    const arrived = arrive();
    /** Which door or gate Koda stands by (within 2.2 m of its front): the page asks "Go in?". */
    const doorSpots = CITY_PLACES.map((place) => ({ id: place.id, at: frontOf(place.id) }));
    const nearby = createNearby(() => doorSpots, 2.2, (id) => options.onNear?.(id));

    const handle: CityHandle = {
      setFriends,
      setRunning: on => koda.setRunning(motion && on),
      frame: 1,
      /* Zoom far out to see the whole city as a map, or in close; the view may wander the city. */
      orbit: { target: at, yawLimit: 0.7, minPitch: -0.15, maxPitch: 0.35, zoom: { min: 0.22, max: 1.8 }, lift: 0.95, bounds: { minX: -50, maxX: 50, minZ: -48, maxZ: 40 } },
      /* The camera keeps up with Koda while Koda walks; standing still, the child's own view stays put. */
      follow: () => {
        const p = koda.pose();
        if (exiting || !p.speed) return null;
        /* Look a little past Koda, the way Koda is heading. */
        const ahead = 1.92;
        return { x: p.x + Math.sin(p.yaw) * ahead, y: 1.1, z: p.z + Math.cos(p.yaw) * ahead };
      },
      zoom: (factor) => view.zoomBy(factor),
      roads,
      others: () => [
        ...people.filter((p) => p.g.visible).map((p) => ({ ...p.actor.pose(), radius: 0.35 })),
        ...Array.from(friends.values(), ({ actor }) => ({ ...actor.pose(), radius: 0.35 })),
        ...cars.map((c) => ({ x: c.g.position.x, z: c.g.position.z, radius: 0.6 })),
      ],
      pickables: () => pickables,
      arrived,
      async walkTo(id) {
        const place = placeById(id);
        const mine = ++trip;
        // A new choice supersedes the destination, never the step through Home's door.
        if (exiting) await exitComplete;
        if (mine !== trip || disposed) return "changed";
        /* This trip only: if the child taps somewhere else, it stops where it is. */
        const go: ActivityEnv = { ...env, live: () => mine === trip };
        koda.restFacing(null);
        await walkAround(go, waitingSpot("koda", id));
        if (mine !== trip) return "changed";
        /* Frame Koda and the building together: Koda low on the screen, the "Go in?" bubble above. */
        if (motion) {
          /* From behind Koda, looking at the door the way Koda does. */
          const k = koda.pose();
          const toward = Math.atan2(place.at.x - k.x, place.at.z - k.z);
          view.flyTo({ x: (k.x * 2 + place.at.x) / 3, y: 1.6, z: (k.z * 2 + place.at.z) / 3 }, 1.15, toward + Math.PI);
        }
        await koda.lookAt({ x: place.at.x, y: 0, z: place.at.z });
        if (mine !== trip) return "changed";
        if (motion) {
          if (place.opens.kind === "soon") koda.think(1.4);
          else void koda.waveHello(1.2);
        }
        return "there";
      },
      kodaHead() {
        const k = koda.pose();
        camera.updateMatrixWorld();
        const point = new three.Vector3(k.x, KODA_HEAD, k.z).project(camera);
        if (Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || point.y > 1 || point.y < -1) return null;
        return (1 - point.y) / 2;
      },
      wonder() {
        const mine = ++trip;
        waiting.release("koda");
        if (exiting) return;
        const here = koda.pose();
        koda.walkTo({ x: here.x, y: 0, z: here.z });
        /* Turn round to the child (the camera is behind Koda), so the thinking face shows. */
        koda.restFacing(0);
        if (motion) void koda.face(0).then(() => mine === trip && koda.think(2.4));
      },
      async goIn(id) {
        const mine = ++trip;
        const go: ActivityEnv = { ...env, live: () => mine === trip };
        const portal = portals.get(id);
        const door = doors.get(id);
        if (portal) await enterPortal(go, portal, { hide: () => show(false) });
        else if (door) await goThroughDoor(go, door, { hide: () => show(false) });
        else if (placeById(id).style === "park") {
          // The open gate has no door leaf or portal to hide Koda.
          const gate = doorFront(placeById(id), -0.45);
          await walkAround(go, { ...gate, y: 0 });
          if (mine === trip) show(false);
        }
        return mine === trip && !avatar.root.visible ? "in" : "changed";
      },
      turnKoda(by) {
      if (koda.pose().speed > 0.2) return;
      koda.restFacing(null);
      cityTurned = (cityTurned ?? koda.pose().yaw) - by;
      void koda.face(cityTurned);
    },
    tapKoda() {
      if (!motion) return;
      /* Standing still, Koda waves hello; walking, a happy hop on the way. */
      if (koda.pose().speed < 0.2) void koda.waveHello(1.1);
      else {
        koda.jump();
        void koda.yay();
      }
    },
    tapGround(spot) {
        /* Tap anywhere: Koda changes course and walks there, along the paths. */
        if (Math.abs(spot.x) > 70 || spot.z < -70 || spot.z > 50) return false;
        const mine = ++trip;
        koda.restFacing(null);
        cityTurned = null;
        /* Not into a building, a tree or the fountain: beside it, then look at it. */
        waiting.release("koda");
        void (async () => {
          if (exiting) await exitComplete;
          if (disposed || mine !== trip) return;
          const { at, hit } = reachable(spot, koda.pose(), obstacles);
          await walkAround({ ...env, live: () => mine === trip }, { x: at.x, y: 0, z: at.z });
          if (hit && mine === trip) await koda.lookAt({ x: hit.x, y: 0, z: hit.z });
        })();
        return true;
      },
      update(dt) {
        for (const d of doors.values()) d.update(dt);
        for (const p of portals.values()) p.update(dt);
        cars.forEach((car, i) => {
          /* Someone crossing the road ahead: the car slows and waits. */
          const heading = { x: -Math.sin(car.angle), z: Math.cos(car.angle) };
          const stop = crowd.blocked(`car-${i}`, { x: car.g.position.x, z: car.g.position.z }, heading, 2.6);
          car.pace += ((stop ? 0 : 1) - car.pace) * Math.min(1, dt * 4);
          car.angle += car.speed * car.pace * dt * (motion ? 1 : 0);
          const r = ROAD.r;
          car.g.position.set(Math.cos(car.angle) * r, 0, Math.sin(car.angle) * r);
          car.g.rotation.y = -car.angle;
        });
        if (motion) {
          boat.position.z += dt * 1.2;
          if (boat.position.z > 60) boat.position.z = -90;
          airship.position.x += dt * 1.2;
          if (airship.position.x > 80) airship.position.x = -80;
        }
        for (const person of people) {
          if (motion && !person.visiting && !person.actor.pose().speed && person.rest <= 0) {
            /* Now and then a neighbour visits a place, in through its door; otherwise a stroll. */
            const open = visitablePlaces().filter((p) => doors.has(p.id));
            if (open.length && wander() < 0.35) void visit(person, doors.get(open[Math.floor(wander() * open.length)].id)!);
            else {
              const here = person.actor.pose();
              void person.actor.walkPath(roadRoute(roads, here, person.next()).map((p) => ({ x: p.x, y: 0, z: p.z })), 1.3);
              person.rest = 2 + wander() * 5;
            }
          }
          if (!person.actor.pose().speed) person.rest -= dt;
          if (person.away) {
            person.away.left -= dt;
            if (person.away.left <= 0) {
              const { done } = person.away;
              person.away = undefined;
              done();
            }
          }
          const pose = person.actor.step(dt);
          person.g.position.set(pose.x, pose.y + pose.bob, pose.z);
          person.g.rotation.y = pose.yaw;
        }
        for (const { actor, g, visual } of friends.values()) {
          const pose = actor.step(dt);
          visual.draw(pose);
          g.position.set(pose.x, pose.y + pose.bob, pose.z);
          g.rotation.y = pose.yaw;
        }
        const pose = koda.step(dt);
        /* Standing still by a door or gate? Say which (once per change). */
        nearby.check(pose, !exiting && !pose.speed && avatar.root.visible);
        if (pose.footfall && motion) dust.puff(pose.x, 0.04, pose.z, 0.18);
        sun.position.set(pose.x + SUN.x, SUN.y, pose.z + SUN.z);
        sun.target.position.set(pose.x, 0, pose.z);
        /* Only nearby places show their name, so the far ones never crowd the screen. */
        for (const [id, board] of signs) {
          const at = placeById(id).at;
          board.visible = Math.hypot(at.x - pose.x, at.z - pose.z) < 42;
        }
        labels.update();
        dust.update(dt);
        driveAvatar(avatar, pose);
      },
      dispose() {
        disposed = true;
        for (const friend of friends.values()) removeFriend(friend);
        trip += 1;
        show(true);
        labels.dispose();
        dust.dispose();
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
      },
    };
    return handle;
  };
}
