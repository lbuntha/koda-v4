import type { Group, Object3D } from "three";
import type { Solid } from "../../skills/kit/world3d/avatar/solids";
import type { Obstacle } from "../../skills/kit/world3d/activities/route";
import { buildDoor, doorSizeFor, type Door } from "../../skills/kit/world3d/props/door";
import { buildPortal, type Portal } from "../../skills/kit/world3d/props/portal";
import { translate } from "../../lib/i18n";
import { buildParts } from "./buildParts";
import { PLACE_LOOKS } from "./placeLooks";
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
import { MALL_DOOR, shopLook } from "../shop/mallFront";
import { createHouseKit, FRONT_DOOR_X, signSpot } from "../house/shell";

/** The child's own house, to stand where the City keeps "My Home". */
export interface OwnHouse {
  look: HouseLook;
  rooms: readonly HouseRoomId[];
  /** The real house is drawn by My house itself, right here: only keep its ground. */
  stands?: boolean;
}

/** The middle of My house's floor plan in the City: its front door is Home's door. */
export const houseSpot = (home: { at: { x: number; z: number }; size: { d: number } }) => ({ x: home.at.x - FRONT_DOOR_X, z: home.at.z + home.size.d / 2 - (ROOM_D / 2 + 0.12) });

export function cityBuildings(kit: CityKit, onDoorSwing?: (open: boolean, at: { x: number; z: number }) => void, own?: OwnHouse) {
  const { three, camera, host, pick, avatar, motion, motions, CITY_PLACES, group, add, root } = kit;
  const { BoxGeometry, SphereGeometry } = three;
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
  /** What Koda walks round: the child's house with all its rooms. It grows as they build. */
  const homeGround = (rooms: readonly HouseRoomId[]) => {
    const home = CITY_PLACES.find((p) => p.id === "home")!;
    const { x, z } = houseSpot(home);
    const right = houseShape(rooms).right;
    return { x: x + (right - ROOM_W) / 2, z, w: right + ROOM_W, d: ROOM_D + 0.2 };
  };
  const ownGround = { x: 0, z: 0, w: 0, d: 0 };
  /* The sign in the garden: a body cannot pass it, and a route goes round it. */
  const ownSign = { x: 0, z: 0, w: 0, d: 0 };
  const roundSign = { x: 0, z: 0, r: 0 };
  const growHome = (rooms: readonly HouseRoomId[]) => {
    const spot = houseSpot(CITY_PLACES.find((p) => p.id === "home")!);
    const { x, z, w, d } = signSpot(rooms.length);
    Object.assign(ownGround, homeGround(rooms));
    Object.assign(ownSign, { x: spot.x + x, z: spot.z + z, w, d });
    Object.assign(roundSign, { x: spot.x + x, z: spot.z + z, r: w / 2 + 0.32 });
  };
  for (const place of CITY_PLACES) {
    const g = group(place.at.x, 0, place.at.z);
    g.rotation.y = facingOf(place);
    g.name = `place:${place.id}`;
    pickables.set(g.name, g);
    const { w, h, d } = place.size;
    const box = place.id === "home" && own?.stands ? null : footprint(place, g.rotation.y);
    if (box) solids.push(box);
    obstacles.push({ x: place.at.x, z: place.at.z, r: Math.hypot(w, d) / 2 * 0.92 });
    const withDoor = place.style !== "park" && place.style !== "forest";
    const look = PLACE_LOOKS[place.style];
    const mall = place.style === "market", way = mall ? { w: MALL_DOOR, h: DOOR.h } : DOOR;
    if (look) {
      const parts = buildParts(kit, g);
      const yaw = g.rotation.y, cos = Math.cos(yaw), sin = Math.sin(yaw);
      look(parts, place, { kit, g, door: way, block: (x, z, r) => void solids.push({ x: place.at.x + x * cos + z * sin, z: place.at.z - x * sin + z * cos, r }) });
      parts.done();
      if (place.style === "forest") {
        /* Adventure Zone: the way into the forest is a ring of light between two old trees. */
        const portal = buildPortal(three, motions, { tone: place.roof, radius: 0.95 }, motion);
        portal.root.position.set(0, 0, d / 2 + 0.6);
        g.add(portal.root);
        portals.set(place.id, portal);
      }
    } else if (place.id === "home" && own?.stands) {
      growHome(own.rooms);
      solids.push(ownGround, ownSign);
      obstacles.push(roundSign);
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
      windows(g, w, h, d, 1, Math.max(2, Math.round(w / 1.1)));
      gable(g, w, d, h, place.roof);
      if (kit.CITY.scenery.town) {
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
    }
    if (withDoor) {
      const door = buildDoor(three, {
        width: way.w, height: way.h, slides: mall, ...(mall ? { color: shopLook().trim } : own && place.id === "home" ? { color: own.look.rug, frame: own.look.trim, knob: "#d9dde8" } : { color: "#c08a55", frame: "#ffffff" }), hinge: "left",
        onSwing: onDoorSwing && ((open) => onDoorSwing(open, door.approach(0, root))),
      }, motion);
      door.root.position.set(0, 0, d / 2 + (mall ? 0.08 : 0.02));
      g.add(door.root);
      if (place.id === "home" && own?.stands) door.root.visible = false;
      else if (!mall) add(g, new BoxGeometry(DOOR.w, DOOR.h, 0.02), "#4c1d95", 0, DOOR.h / 2, d / 2 + 0.005, { shadow: false });
      doors.set(place.id, door);
    }
    /* The name hangs on the front, over the door, as a shop sign does (forest and park: over the gate). */
    const label = translate(place.label) + (place.opens.kind === "soon" ? ` · ${translate("world.city.soon")}` : "");
    const board = labels.add(label, mall ? shopLook().trim : place.roof, place.style === "forest" ? 5.2 : place.style === "park" ? 4.4 : DOOR.h + 0.75, place.id, place.opens.kind === "soon");
    board.position.z = d / 2 + (place.id === "home" ? 0.5 : 1.7);
    g.add(board);
    signs.set(place.id, board);
  }

  /** The child built a room: the house takes more ground. */
  return { labels, signs, doors, portals, pickables, obstacles, solids, growHome, garden: own?.stands ? [roundSign] : [] };
}
