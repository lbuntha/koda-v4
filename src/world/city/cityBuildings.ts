import type { Group, Object3D } from "three";
import type { Solid } from "../../skills/kit/world3d/avatar/solids";
import type { Obstacle } from "../../skills/kit/world3d/activities/route";
import { buildDoor, doorSizeFor, type Door } from "../../skills/kit/world3d/props/door";
import { buildPortal, type Portal } from "../../skills/kit/world3d/props/portal";
import { translate } from "../../lib/i18n";
import { footprint } from "./buildingGeometry";
import { facingOf, type CityPlaceId } from "./places";
import { cityLabels } from "./cityLabels";
import type { CityKit } from "./cityKit";
import { OUTDOORS } from "../worldLook";
import { HOME_SCALE } from "./townHomes";
import type { HouseRoomId } from "../../lib/houseParts";
import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import type { HouseLook } from "../house/looks";
import { houseShape, ROOM_D, ROOM_H, ROOM_W } from "../house/rooms";
import { createHouseKit, FRONT_DOOR_X } from "../house/shell";

/** The child's own house, to stand where the City keeps "My Home". */
export interface OwnHouse { look: HouseLook; rooms: readonly HouseRoomId[] }

export function cityBuildings(kit: CityKit, onDoorSwing?: (open: boolean, at: { x: number; z: number }) => void, own?: OwnHouse) {
  const { three, camera, host, pick, avatar, motion, motions, CITY_PLACES, group, add, root } = kit;
  const { BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, TorusGeometry } = three;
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

  /* One building, by style. Local +z is the front. */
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
    const box = footprint(place, g.rotation.y);
    if (box) solids.push(box);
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
    } else if (place.id === "home" && own) {
      /* The same house Koda just left: its style, its colour, every room built. Its door is where the City's Home door is. */
      const s = HOME_SCALE;
      const house = group(-FRONT_DOOR_X * s, 0, d / 2 - (ROOM_D / 2 + 0.12) * s, g);
      house.scale.setScalar(s);
      createHouseKit(createRoomKit(three, house, false, motions)).drawHouse(house, { ...own.look, stilts: false }, own.rooms, {
        night: false, far: false, door: { width: DOOR.w / s, height: Math.min(ROOM_H - 0.3, DOOR.h / s) },
      });
      house.traverse((o) => void (o.castShadow = true));
      /* The same bushes along its front. */
      for (let x = -ROOM_W + 0.3; x < houseShape(own.rooms).right; x += 0.62) if (Math.abs(x - FRONT_DOOR_X) > 1.05) add(house, new SphereGeometry(0.3, 8, 6), OUTDOORS.leaf, x, 0.12, ROOM_D / 2 + 0.42).scale.y = 0.8;
      /* Koda walks round all of it, also the rooms beside the door. */
      const wide = (houseShape(own.rooms).right + ROOM_W) * s;
      const mid = (houseShape(own.rooms).right - ROOM_W) / 2 * s - FRONT_DOOR_X * s;
      const yaw = g.rotation.y;
      const back = house.position.z;
      solids.push({ x: place.at.x + mid * Math.cos(yaw) + back * Math.sin(yaw), z: place.at.z - mid * Math.sin(yaw) + back * Math.cos(yaw), w: wide, d: ROOM_D * s, yaw });
    } else {
      add(g, new BoxGeometry(w, h, d), place.wall, 0, h / 2, 0);
      add(g, new BoxGeometry(w + 0.12, 0.25, d + 0.12), "#e9dcc6", 0, 0.12, 0);
      windows(g, w, h, d, place.style === "school" || place.style === "tower" ? 3 : 1, Math.max(2, Math.round(w / 1.1)));
      if (place.style === "house" || place.style === "library" || place.style === "studio" || place.style === "shop" || place.style === "cafe") gable(g, w, d, h, place.roof);
      if (place.style === "house" && kit.CITY.scenery.town) {
        const front = d / 2;
        add(g, new BoxGeometry(w + 0.38, 0.18, 0.44), "#fff5dc", 0, h, front);
        add(g, new BoxGeometry(2.1, 0.18, 1.1), place.roof, 0, 2.55, front + 0.4);
        add(g, new BoxGeometry(0.6, 1.8, 0.7), "#c47554", 1.32, h + 1, -0.65);
        for (const side of [-1, 1]) {
          const x = side * 1.63;
          add(g, new BoxGeometry(1, 1.34, 0.12), "#fff9e8", x, 1.5, front);
          add(g, new BoxGeometry(0.86, 1.2, 0.12), "#609cb1", x, 1.5, front + 0.05);
          add(g, new BoxGeometry(0.07, 1.2, 0.1), "#fff9e8", x, 1.5, front + 0.1);
          add(g, new BoxGeometry(1, 0.08, 0.1), "#fff9e8", x, 1.55, front + 0.1);
          add(g, new BoxGeometry(1.1, 0.35, 0.48), "#b56749", x, 0.7, front + 0.2);
          for (const dx of [-0.35, 0, 0.35]) {
            add(g, new SphereGeometry(0.21, 7, 5), "#5da056", x + dx, 0.9, front + 0.26);
            add(g, new SphereGeometry(0.11, 6, 4), "#ff8caf", x + dx, 1.07, front + 0.32);
          }
        }
      }
      if (place.style === "library") {
        // Stepped eaves, jade tips and an open book over the entrance.
        const jade = "#79e6d6";
        const front = d / 2 + .24;
        for (const [y, span, z] of [[h, w+.72, front], [h+.8, w+.34, front-.8]]) {
          add(g, new BoxGeometry(span,.2,.38), "#57299a", 0,y,z);
          add(g, new BoxGeometry(span,.075,.41), jade, 0,y-.1,z);
          for (const side of [-1,1]) {
            add(g, new ConeGeometry(.15,.68,6), jade, side*span/2,y+.21,z).rotation.z = -side*.55;
          }
        }
        for (const side of [-1,1]) {
          add(g, new BoxGeometry(.68,.42,.1), jade, side*.34,h-.46,front).rotation.z = side*.19;
          add(g, new BoxGeometry(.59,.36,.1), "#f8f5ff", side*.31,h-.4,front+.06).rotation.z = side*.19;
        }
      }
      if (place.style === "market") {
        // A corner shop with a setback upper storey, glazing and a wraparound canopy.
        add(g, new BoxGeometry(w + 0.35, 0.3, d + 0.35), place.roof, 0, 3, 0);
        add(g, new BoxGeometry(w - 0.5, 0.22, d - 0.25), place.roof, 0, h + 0.35, 0);
        add(g, new BoxGeometry(w + 0.3, 0.22, 1.4), "#ef8558", 0, 2.68, d / 2 + 0.55);
        add(g, new BoxGeometry(w - 0.8, 1, 0.12), "#57939d", 0, 3.85, d / 2);
        for (const side of [-1, 1]) {
          add(g, new BoxGeometry(2, 1.72, 0.12), "#356574", side * 2.05, 1.4, d / 2);
          add(g, new BoxGeometry(1.8, 0.35, 0.4), place.roof, side * 2.05, 0.46, d / 2 + 0.1);
          for (const x of [-0.75, 0, 0.75]) add(g, new BoxGeometry(0.07, 1.6, 0.15), "#fff6d8", side * 2.05 + x, 1.4, d / 2);
        }
      }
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
      const door = buildDoor(three, {
        width: DOOR.w, height: DOOR.h, ...(own && place.id === "home" ? { color: own.look.rug, frame: own.look.trim, knob: "#d9dde8" } : { color: "#c08a55", frame: "#ffffff" }), hinge: "left",
        onSwing: onDoorSwing && ((open) => onDoorSwing(open, door.approach(0, root))),
      }, motion);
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

  return { labels, signs, doors, portals, pickables, obstacles, solids };
}
