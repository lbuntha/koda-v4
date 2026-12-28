import { paintBusStops } from "./cityBus";
import { cityParking } from "./cityParking";
import { pushOut } from "../../skills/kit/world3d/avatar/solids";
import { cityVehicles, type CityBus } from "./cityVehicles";
import { crossingSignals } from "./crossingSignals";
import { crossingView } from "./crossingView";
import { createWallPosters, libraryPosterSpots, mallPosterSpots, type Poster } from "./wallPosters";
import { cityTraffic } from "./cityTraffic";
import { growthCatalog, growingPlaces, type GrowingPlace } from "../../lib/cityGrowth";
import { growthArt } from "./growthProps";
import type { stagedProp } from "../../skills/kit/world3d/props/stagedProp";
import { cityPeople, farColour, looksFor } from "./cityPeople";
import type { Walker as WalkingKoda } from "../../skills/kit/world3d/avatar/walker";
import { residentCount } from "./residentBudget";
import { residentBenches } from "./residentBenches";
import { tripRouter } from "./learning/tripRoute";
import type { TripRequest, TripResult } from "./learning/types";
import type { CityLayout } from "./cityLayout";
import { cityKit, seeded } from "./cityKit";
import { OUTDOOR_LIGHT } from "../worldLook";
import { cityBuildings, type OwnHouse } from "./cityBuildings";
import { cityScenery } from "./cityScenery";
import { walkPace } from "../../skills/kit/world3d/avatar/walk";
import { closest, reachable } from "../../skills/kit/world3d/activities/route";
import type { Group, Object3D, Mesh } from "three";
import { createActor, type Actor, type ActorPose } from "../../skills/kit/world3d/avatar/actor";
import { driveAvatar } from "../../skills/kit/world3d/avatar/drive";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import { createDust } from "../../skills/kit/world3d/effects/dust";
import type { Door } from "../../skills/kit/world3d/props/door";
import { comeOutOfDoor, enterPortal, goThroughDoor, seatFront, sitOn, walkAround, type ActivityEnv, type Seat } from "../../skills/kit/world3d/activities/activities";
import { objectPickId, type PlayMove, type PublicObject } from "../../skills/kit/world3d/objects/publicObjects";
import { cityObjects } from "./cityObjects";
import { createSkyLight } from "../../skills/kit/world3d/time/skyLight";
import { buildDecoration } from "../../skills/kit/world3d/time/decorations";
import type { CityEvent } from "../../skills/kit/world3d/time/events";
import type { DayPhase, PhaseRules } from "../../skills/kit/world3d/time/clock";
import { cardFor, signArt } from "./signCards";
import { svgMarkupFor } from "../../assets/svg/SvgAsset";
import { createRiding, type Riding } from "../../skills/kit/world3d/activities/riding";
import type { ParkingPlace } from "../../skills/kit/world3d/props/scooter";
import { hopOff, leaveScooter, parkScooter, takeScooter, type Rider } from "../../skills/kit/world3d/activities/parkScooter";
import { createWayEye, type WaySource } from "../../skills/kit/world3d/guide/way";
import { roadRoute, validPath, type RoadPoint, type Roads } from "../../skills/kit/world3d/activities/roads";
import { createCrowd } from "../../skills/kit/world3d/activities/crowd";
import { createNearby } from "../../skills/kit/world3d/activities/nearby";
import type { PlaceBuilder, PlaceHandle } from "../../skills/kit/world3d/World3D";
import type { Vec3 } from "../../skills/kit/world3d/physics";
import { translate } from "../../lib/i18n";
import type { CityFriend } from "../../lib/presence/types";
import { CITY, doorFront, facingOf, type CityPlaceId } from "./places";
import { doorWaiting } from "./doorWaiting";
import { friendAvatar } from "./friendAvatar";
import { createFriendHello, FRIEND_TONE, type Greeting } from "../company/friendHello";
import { HELLO_SECONDS, helloAt, openTo } from "../../skills/kit/world3d/avatar/hello";
import type { CityVisitor } from "./visitors";
import type { ObjectSounds } from "../../skills/kit/world3d/sound/objectSounds";
import { residentRoutes } from "./residentRoutes";
import { openStop, residentSchedules, visitLoop, type ResidentVisit } from "./residents";

/**
 * Koda City in 3D: Koda Plaza with a turning world in the middle, every
 * building round it facing the plaza, paths, trees, a river with a boat, an
 * airship, and city life that keeps moving (cars on the plaza road, other
 * Kodas walking about). The child's Koda walks in from the front, the camera
 * following behind. Tap a building: Koda walks there round everything in the
 * way, opens its door and goes in. Simple shapes and batched trees, for phones.
 */
/** Just above Koda's head (and hat), in scene units. */
const KODA_HEAD = 1.75;
/** Put down further away than this, Koda did not walk there. */
const A_JUMP = 14;
/** A few steps: not worth getting on the scooter. */
const ON_FOOT = 6;
/** The name over a friend, and what Koda says to one. */
const FRIEND_NAME = 2.45;

export type BusPhase = "toStop" | "waitingBus" | "riding" | "toDoor";
export interface CityTravel {
  ride?(request: TripRequest, report: (result: TripResult) => void, signal: AbortSignal, phase: (value: BusPhase) => void): void;
  seconds(destination: CityPlaceId): number | null;
  walk(request: TripRequest, report: (result: TripResult) => void, signal: AbortSignal): void;
}

export interface CityHandle extends PlaceHandle {
  readonly travel?: CityTravel;
  showVisit?(place?: CityPlaceId, kind?: "visitor" | "event"): void;
  showGrowth?(place: GrowingPlace, stage: number, pending: boolean): void;
  /** SC13-06: droop a place nobody has learned at for a while; false perks it up. */
  showThirst?(place: GrowingPlace, thirsty: boolean): void;
  setRunning(on: boolean): void;
  /** The child's own scooter (its colour), or none. While Koda does not ride, it waits in the stand it was left in. */
  setScooter(tone: string | null): void;
  /** What kinds of books the library has: pictures on its outside walls. */
  setPosters(place: "library" | "shop", posters: readonly Poster[]): void;
  /** Grass with nothing on it: a flower may grow here. */
  grass(at: { x: number; z: number }): boolean;
  /** On the scooter of this colour, or on foot (null). `asked`: the child wants it now, so Koda walks back to it from anywhere; else one left far away comes to a stand near Koda. Koda steps off by itself at a door, a bench or the bus. */
  setRiding(tone: string | null, asked?: boolean): void;
  /** Koda is home: off the scooter, and the scooter into its stand until the next ride. */
  parkScooter(): void;
  /** `greeting`: what Koda and a friend say when they meet. */
  setFriends(friends: readonly CityFriend[], label: string, greeting?: Greeting): void;
  /** The child tapped this friend: Koda says hello. */
  greet(id: string): void;
  /** How far down the stage the top of Koda's head is (0 top … 1 bottom); null when off screen. The "Go in?" bubble sits on it. */
  kodaHead(): number | null;
  /** Where Koda and every place are on the screen, for showing the way. */
  readonly way: WaySource;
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
  readonly traffic: ReturnType<typeof cityTraffic>;
  /** Where everyone else is now: other Kodas and cars. */
  others(): { x: number; z: number; radius: number }[];
  /** Zoom the view (above 1 = closer): the page's + / − buttons. */
  zoom(factor: number): void;
  /** Benches and other things a child can use (SC4). Their pick ids are `object:<id>`. */
  readonly objects: readonly PublicObject[];
  /** Koda walks to a bench and sits. False when another tap took over first. */
  sit(pickId: string): Promise<boolean>;
  /** Koda walks up to a sign or a flower bed and faces it. False when another tap took over first. */
  lookAt(pickId: string): Promise<boolean>;
  /** At a playground Koda is already beside: hop the stones, dance or spin. Fun only. */
  play(pickId: string, move: PlayMove): Promise<boolean>;
  /** Koda gets up from a seat. Any later walk gets up first anyway. */
  getUp(): void;
  /** Koda outdoors, for My house, which takes over once Koda steps through its door. */
  pose(): { x: number; y: number; z: number; yaw: number };
  /** Walk to this spot along the streets; false when something else came first. `stay`: Koda has business there, so a scooter is parked first. */
  stroll(to: { x: number; z: number }, stay?: boolean): Promise<boolean>;
  /** Koda is here now. `away`: gone inside, out of the City's hands. */
  put(at: { x: number; z: number; yaw: number }, away: boolean): void;
  act(kind: "wave" | "dance" | "cheer"): void;
  /** The place Koda is by now, for "You are here" on the map. */
  beside(): CityPlaceId | null;
  growHome(rooms: OwnHouse["rooms"]): void;
  /** The name over Home: not while the child looks at the house itself. */
  nameHome(on: boolean): void;
}

export interface CityOptions {
  layout?: CityLayout;
  /** Koda comes out of this place's door (back from it); none = walks in from the city's entrance. */
  from?: CityPlaceId;
  /** Koda is already outside, here: no door opens. */
  start?: { x: number; z: number; yaw: number };
  /** Where the child chose to go before coming out: Koda walks there and stops in front (the page then asks to go in). */
  to?: CityPlaceId;
  /** Koda stopped near a place's door or gate (null = walked away): the page asks "Go in?". */
  onNear?(place: CityPlaceId | null): void;
  /** Other Koda users in the city; default the city's own neighbours. */
  visitors?: readonly CityVisitor[];
  /** SC10: hold one time of day (a preview or a test); none = the phone's clock. */
  phase?: DayPhase;
  /** SC10: told the time of day when the City opens and whenever it changes. */
  onPhase?(phase: DayPhase): void;
  /** The phase hours (admin settings); default PHASE_RULES. */
  rules?: PhaseRules;
  /** SC10-03: today's holidays and events for this child; each hangs its look round the plaza. */
  events?: readonly CityEvent[];
  /** What the neighbours do today: another number, other walks. Independent of the learner and online presence. */
  residentSeed?: number;
  /** SC10-08: whether a place is open now (opening hours). Residents skip closed places; none = all open. */
  isOpen?(place: CityPlaceId): boolean;
  /** SC13-08: how things here make sounds (`sounds.play("bell", bus.position)`); none = a silent city. */
  sounds?: ObjectSounds;
  /** Where the child's scooter was left; none = at home. */
  scooterAt?: CityPlaceId;
  /** The scooter stands by this place now. */
  onScooterAt?(id: CityPlaceId): void;
  /** The child's own house, standing where the City keeps Home; none = the City's small house. */
  ownHouse?: OwnHouse;
}

/** Metres up that a place's picture floats while Koda is on the way: over the door and its name. */
const WAY_PICTURE = 5;

export function buildCity(options: CityOptions = {}): PlaceBuilder<CityHandle> {
  return ctx => {
    const { three, scene, camera, motion, avatar, view } = ctx;
    const { BoxGeometry, CylinderGeometry, SphereGeometry } = three;
    const root = new three.Group();
    const kit = cityKit(ctx, root, options.layout ?? CITY);
    const { group, add, CITY_PLACES, ENTRANCE, placeById, visitablePlaces } = kit;
    scene.add(root);
    scene.background = new three.Color("#bde4fb");
    scene.fog = new three.Fog("#d6ecfb", 72, 210);

    /* Light. */
    const hemi = new three.HemisphereLight("#fffbf5", "#dfe9cf", 1.65);
    root.add(hemi);
    const sun = new three.DirectionalLight("#fff4e2", 2);
    /* The sun's shadows cover the streets round Koda, and move with Koda. */
    const SUN = { x: 10, y: 18, z: 12 };
    sun.position.set(SUN.x, SUN.y, SUN.z);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 70 });
    sun.shadow.bias = -0.0006;
    root.add(sun, sun.target);

    const framing = kit.CITY.camera;
    const sounds = options.sounds;
    const buildings = cityBuildings(kit, sounds && ((open, at) => sounds.play(open ? "door" : "doorClose", at)), options.ownHouse);
    const { doors, portals, pickables, obstacles, solids, signs, labels } = buildings;
    const displays = new Map<GrowingPlace, ReturnType<typeof stagedProp>>();
    for (const id of growingPlaces) {
      const building = pickables.get("place:" + id);
      const size = CITY_PLACES.find(place => place.id === id)?.size;
      if (!building || !size) continue;
      const art = growthArt[growthCatalog[id].art];
      if (!art) continue;
      const display = art.build(kit, building, size.w, size.d);
      displays.set(id, display);
      const { x, z } = display.base;
      const r = art.radius;
      solids.push({ x, z, r });
      obstacles.push({ x, z, r: r + .14 });
    }
    const { roads, surface, RIVER, updateDistricts } = cityScenery(kit, buildings);
    const traffic = cityTraffic(kit.CITY, roads);
    const signals = crossingSignals(traffic);
    const drawSignals = crossingView(kit, roads, signals.lights, traffic.width);
    let crossingCooldown = 0;
    /* SC10-03: holiday decorations round the plaza, one per look (kit recipes). */
    for (const look of new Set((options.events ?? []).map((e) => e.look))) {
      const decor = buildDecoration(three, look, kit.PLAZA);
      if (decor) root.add(decor);
    }
    /* SC10-01: sky, light, lamps and stars follow the phone's clock (kit tool). */
    let lampsLit = false;
    const bulbs = root.getObjectByName("city-lamp-bulb") as Mesh | undefined;
    const sky = createSkyLight(three, {
      scene, hemi, sun, motion, starsParent: root, fixed: options.phase, onPhase: (phase) => { lampsLit = phase === "night" || phase === "evening"; options.onPhase?.(phase); }, rules: options.rules,
      looks: OUTDOOR_LIGHT,
      lamps: bulbs ? [bulbs.material as InstanceType<typeof three.MeshStandardMaterial>] : [],
    });
    /* SC4: benches are drawn in batches, so each gets its own invisible tap box. */
    const objects = cityObjects(kit.CITY);
    /* A scooter stand by every door that opens, clear of all that stands there. */
    const inTheWay = [...solids, ...objects.map((o) => ({ x: o.at.x, z: o.at.z, r: o.kind === "garden" ? 5 : o.kind === "playground" ? 3 : 1 }))];
    const parking = cityParking(kit, CITY_PLACES.filter((p) => p.opens.kind !== "soon"), inTheWay);
    solids.push(...parking.stands);
    for (const object of objects) {
      const sign = object.kind === "sign", garden = object.kind === "garden";
      const [w, h, d] = sign ? [1.5, 2.2, 0.9] : garden ? [10, 1, 7] : object.kind === "playground" ? [6, 2.4, 4.5] : [2.2, 1.2, 1.1];
      const hit = new three.Mesh(new three.BoxGeometry(w, h, d), new three.MeshBasicMaterial({ visible: false }));
      hit.position.set(object.at.x, h / 2, object.at.z);
      hit.name = objectPickId(object);
      root.add(hit);
      pickables.set(hit.name, hit);
    }
    /* SC4-02: each board shows the picture of the fact it carries today, on both faces, so
       signs differ from afar. The picture is shared art: the Art page can replace it. */
    const wallOf = (id: "library" | "shop", spots: typeof mallPosterSpots) => {
      const place = CITY_PLACES.find((p) => p.id === id);
      return place && createWallPosters(three, buildings.pickables.get(`place:${id}`)!, spots(place.size));
    };
    const walls = { library: wallOf("library", libraryPosterSpots), shop: wallOf("shop", mallPosterSpots) };
    const signTextures: import("three").Texture[] = [];
    objects.filter((o) => o.kind === "sign").forEach((sign, i) => {
      const markup = svgMarkupFor(signArt(cardFor(i)));
      if (!markup || typeof Image === "undefined" || typeof document === "undefined") return;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const texture = new three.CanvasTexture(canvas);
      texture.colorSpace = three.SRGBColorSpace;
      signTextures.push(texture);
      const picture = new Image();
      picture.onload = () => {
        const g = canvas.getContext("2d");
        if (!g || disposed) return;
        g.fillStyle = "#fff2d9";
        g.fillRect(0, 0, 256, 256);
        g.drawImage(picture, 8, 8, 240, 240);
        texture.needsUpdate = true;
      };
      picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
      const material = new three.MeshStandardMaterial({ map: texture, roughness: 0.9 });
      for (const side of [1, -1]) {
        const face = new three.Mesh(new three.PlaneGeometry(0.62, 0.62), material);
        face.position.set(sign.at.x, 1.55, sign.at.z + side * 0.072);
        if (side < 0) face.rotation.y = Math.PI;
        face.name = `city-sign-picture-${i}`;
        root.add(face);
      }
    });


    /* City life: cars and buses along the streets, a boat on the river, an airship in the sky. */
    /* Everyone moving about: walkers step round each other, cars stop for people. */
    const crowd = createCrowd(surface.lookAhead);
    const vehicles = cityVehicles(kit, traffic, signals, crowd);
    const markStop = motion && traffic.bus ? paintBusStops(kit, traffic.bus) : undefined;
    /** The bus the child's Koda sits in. */
    let riddenBus: CityBus | undefined;
    /* The boat sails up and down one stretch of river between bridges, turning round before
       each one: a bridge deck sits just above the water, so there is no sailing under it. */
    const reach = (() => {
      const gap = 3.5;
      let stretches: [number, number][] = [[-90, 60]];
      for (const { deck } of surface.crossings) {
        stretches = stretches.flatMap(([from, to]): [number, number][] =>
          deck.maxZ + gap <= from || deck.minZ - gap >= to ? [[from, to]] : [[from, deck.minZ - gap], [deck.maxZ + gap, to]]);
      }
      stretches = stretches.filter(([from, to]) => to - from > 8);
      return stretches.find(([from, to]) => from <= 0 && 0 <= to) ?? stretches.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] ?? [-90, 60];
    })();
    let heading = 1;
    const boat = group(RIVER.x, 0.05, Math.min(Math.max(0, reach[0]), reach[1]));
    boat.name = "city-boat";
    add(boat, new BoxGeometry(1.2, 0.4, 2.4), "#ffffff", 0, 0.2, 0);
    add(boat, new BoxGeometry(1.24, 0.12, 2.44), "#e11d48", 0, 0.05, 0);
    add(boat, new BoxGeometry(0.8, 0.45, 0.9), "#bae6fd", 0, 0.6, 0.2);
    const airship = group(-40, 16, -30);
    airship.scale.setScalar(1.8);
    add(airship, new SphereGeometry(1, 20, 12), "#c4b5fd", 0, 0, 0, { shadow: false }).scale.set(2.4, 1, 1);
    add(airship, new BoxGeometry(0.8, 0.35, 0.45), "#8b5cf6", 0, -1.05, 0, { shadow: false });
    for (const y of [-0.5, 0.5]) add(airship, new BoxGeometry(0.6, 0.06, 0.5), "#8b5cf6", -2.3, y, 0, { shadow: false });

    /* Other Koda users: little Kodas strolling from place to place. */
    type Walker = {
      id: string;
      g: Group;
      actor: Actor;
      rest: number;
      next: () => Vec3;
      nextVisit: () => ResidentVisit | undefined;
      scheduled: boolean;
      visitsUntilRest: number;
      /** The plain figure, only when the real Koda cannot load. */
      plain: Group;
      legs: Mesh[];
      face: Group;
      koda?: WalkingKoda;
      target?: RoadPoint;
      visiting?: boolean;
      away?: { left: number; done: () => void };
    };
    const people: Walker[] = [];
    /* Spots to stroll to: beside each door (never on the path in), and round the plaza. */
    const beside = (p: (typeof CITY_PLACES)[number], i: number) => {
      const f = doorFront(p, 2.6);
      const yaw = facingOf(p);
      const side = i % 2 ? 1.9 : -1.9;
      return { x: f.x + Math.cos(yaw) * side, z: f.z - Math.sin(yaw) * side };
    };
    const strollSpots = () => [...CITY_PLACES.filter((place) => place.id !== "home").map(beside), { x: 3.2, z: 3.2 }, { x: -3.2, z: 3.2 }, { x: 0, z: 14 }, { x: -3.2, z: -3.2 }, { x: 3.2, z: -3.2 }];
    const wander = seeded(options.residentSeed || 99);
    const crowdLooks = looksFor();
    const wardrobe = cityPeople(three);
    /** Passers-by are a little smaller than the child's own Koda, and the plain figure is as tall as they are. */
    const PASSER = 0.92;
    const PLAIN = 1.4;
    /** Being smaller, their hips need this lift to rest on a seat. */
    const SEATED = 0.44 * (1 - PASSER);
    const visitorBody = (tone: string) => {
      const g = group(0, 0, 0);
      add(g, new SphereGeometry(0.3, 14, 10), tone, 0, 0.42, 0).scale.set(1, 1.12, 0.9);
      add(g, new SphereGeometry(0.28, 14, 10), tone, 0, 0.92, 0);
      for (const x of [-0.2, 0.2]) add(g, new SphereGeometry(0.1, 8, 6), tone, x, 1.17, 0);
      const face = group(0, 0, 0, g);
      face.name = "city-neighbour-face";
      add(face, new SphereGeometry(0.14, 10, 8), "#fdf2f8", 0, 0.86, 0.22).scale.set(1, 0.75, 0.6);
      for (const x of [-0.09, 0.09]) add(face, new SphereGeometry(0.035, 6, 5), "#1e1b4b", x, 0.98, 0.25);
      const legs = [-0.12, 0.12].map(x => add(g, new CylinderGeometry(0.07, 0.07, 0.22, 8), tone, x, 0.11, 0));
      return { g, legs, face };
    };
    // One reusable resident with a folded krama. It stands off the entry path.
    let guest: Group | undefined;
    function showVisit(id?: CityPlaceId, kind?: "visitor" | "event") {
      const place = CITY_PLACES.find(p => p.id === id);
      if (!place) {
        if (guest) guest.visible = false;
        pickables.delete("city-guest");
        return;
      }
      if (!guest) {
        const host = guest = group(0, 0, 0);
        host.name = "city-guest";
        const plain = visitorBody("#397cbd").g;
        plain.scale.setScalar(PLAIN);
        plain.visible = false;
        host.add(plain);
        /* A red and white krama round the neck, one end hanging, and a palm hat. */
        add(host, new CylinderGeometry(.33,.37,.12,20), "#e74665", 0,1.08,0);
        for (let i = 0; i < 5; i++) {
          add(host, new BoxGeometry(.16,.09,.05), i % 2 ? "#f8faff" : "#e74665", .16,1.02-i*.085,.32);
        }
        add(host, new three.ConeGeometry(.56,.34,20), "#bc7144", 0,1.98,0);
        void wardrobe.dress({ avatar: "bear", outfit: { top: "#397cbd", topStyle: "jacket", pants: "#1e3a5f" } }).then((koda) => {
          plain.visible = !koda;
          if (!koda) return;
          koda.detail(0);
          host.remove(plain);
          host.add(koda.root);
        });
      }
      const yaw = facingOf(place);
      const side = Math.min(2.15, place.size.w / 2 - .4);
      const front = place.size.d / 2 + 1.1;
      guest.position.set(place.at.x + side*Math.cos(yaw) + front*Math.sin(yaw), 0,
        place.at.z + front*Math.cos(yaw) - side*Math.sin(yaw));
      guest.rotation.y = yaw - .4;
      guest.visible = true;
      guest.scale.setScalar(kind === "event" ? 1.06 : 0.96);
      pickables.set("city-guest", guest);
    }
    const openDoors = visitablePlaces().filter(p => doors.has(p.id)).map(p => p.id);
    const residents = options.visitors ? [] : residentSchedules(options.residentSeed ?? 99, residentCount(), openDoors);
    const residentView = new three.Frustum();
    const projection = new three.Matrix4();
    // Start simulating a few metres before a resident enters the picture.
    const margin = new three.Sphere(new three.Vector3(), 6);
    const routes = residentRoutes(roads, CITY_PLACES, obstacles);
    const benches = residentBenches(objects.flatMap(o => o.seat ? [o.seat] : []), routes.pathTo);
    let learnerBench: { seat: Seat; trip: number } | undefined;
    const starts = Array.from(routes.spots.values()).flat();
    (options.visitors ?? residents).forEach((visitor, index) => {
      const look = crowdLooks[index % crowdLooks.length];
      const { g: plain, legs, face } = visitorBody(farColour(look));
      const g = group(0, 0, 0);
      g.name = "city-neighbour";
      plain.scale.setScalar(PLAIN);
      plain.visible = false;
      g.add(plain);
      if (visitor.name) {
        const tag = labels.add(visitor.name, visitor.tone, 2.3);
        g.add(tag);
      }
      const spots = strollSpots();
      const scheduled = Boolean(residents[index]?.day.length);
      const start = scheduled && starts.length
        ? starts.splice(Math.floor(wander() * starts.length), 1)[0]
        : spots[Math.floor(wander() * spots.length)];
      const actor = createActor(surface.recover(start, ENTRANCE), wander() * 6, "standard", { surface: surface.step });
      crowd.add({ id: visitor.id, at: () => actor.pose(), radius: 0.35 });
      actor.steer(signals.steer(crowd.steerFor(visitor.id)));
      /* Neighbours keep out of buildings, the fountain, trees and lamps too. */
      actor.solids(solids, { radius: 0.3 });
      // Explicit visitors keep their existing unscheduled behaviour.
      const anyVisit = residents[index] ? visitLoop(residents[index].day) : () => {
        if (!openDoors.length) return undefined;
        return { place: openDoors[Math.floor(wander() * openDoors.length)], waitSeconds: 4 + wander() * 8 };
      };
      /* SC10-08: a closed place (the Shop at night) is skipped for the next stop; all closed = no visit, just a stroll. */
      const nextVisit = openStop(anyVisit, options.isOpen, residents[index]?.day.length ?? 3);
      const person: Walker = { id: visitor.id, g, plain, legs, face, actor, scheduled, visitsUntilRest: 3 - index % 3, nextVisit, rest: wander() * 3, next: () => {
        const s = spots[Math.floor(wander() * spots.length)];
        return { x: s.x + (wander() - 0.5) * 0.6, y: 0, z: s.z + (wander() - 0.5) * 0.6 };
      } };
      people.push(person);
      void wardrobe.dress(look).then((koda) => {
        /* Offline without the model: the plain figure walks instead. */
        plain.visible = !koda;
        if (!koda) return;
        person.koda = koda;
        koda.root.scale.setScalar(PASSER);
        g.remove(plain);
        g.add(koda.root);
      });
    });

    /**
     * A neighbour's visit: along the road to the door, open it, walk in (gone
     * from sight and from the crowd), a while inside, then out the same door.
     */
    /** Set on dispose: visits in progress stop where they are. */
    let disposed = false;
    const visit = async (person: (typeof people)[number], door: Door, waitSeconds: number) => {
      person.visiting = true;
      const theirs: ActivityEnv = { actor: person.actor, motion, space: root, obstacles, roads, live: () => !disposed, who: person.id };
      await goThroughDoor(theirs, door, {
        hide: () => {
          person.g.visible = false;
          crowd.remove(person.id);
        },
      });
      if (disposed) return;
      if (person.g.visible) {
        person.visiting = false;
        person.rest = 1;
        return;
      }
      await new Promise<void>((done) => {
        person.away = { left: waitSeconds, done };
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
    const koda = createActor({ x: ENTRANCE.x, y: 0, z: ENTRANCE.z }, Math.PI, "planted", { expressive: motion, surface: surface.step });
    koda.restFacing(Math.PI);
    const pedestrian = { id: "koda", at: () => koda.pose(), radius: 0.4 };
    crowd.add(pedestrian);
    koda.steer(signals.steer(crowd.steerFor("koda")));
    koda.solids(solids, { radius: 0.3 });
    const dust = createDust(three, root, "#e7dccb");
    /** Where a drag on Koda has turned Koda to (null once Koda walks). */
    let cityTurned: number | null = null;
    const env: ActivityEnv = { actor: koda, motion, space: root, obstacles, roads, pace: walkPace };
    const AVENUE = kit.CITY.spawns.avenue;
    const show = (on: boolean) => void (avatar.root.visible = on);
    let trip = 0;
    let passenger = false;
    let rideCooldown = 0;
    /* The scooter: under Koda on the way, left standing where Koda goes in or sits down. */
    let riding = false;
    /** Koda and the scooter: on it, beside it, or away from it while it stands and waits. */
    const rider: Omit<Rider, "riding"> & { riding?: Riding } = { seat: "off" };
    /** Left in a stand, or on its way into one. */
    let putAway = false;
    /** Just got off: it stays standing until Koda has walked away. */
    let leftHere = false;
    /** The trip on which Koda travels by the streets, and on which Koda walks up to the scooter. */
    let journey = 0, fetching = 0;
    /** The child took the scooter out on the way: get on, then go on. */
    let wanted = false;
    /** The child asked for the scooter, and Koda is not on it yet. */
    let asked = false;
    /** Koda is on the way through a door. */
    let atDoor = false;
    let scooterTone: string | null = null;
    /** The stand it is in, or was in last. */
    let scooterAt = options.scooterAt ?? "home";
    const rideStep = (dt: number, pose: ActorPose, before: number) => {
      if (!riding || atDoor || exiting || passenger || !avatar.root.visible || pose.sit || pose.lie) {
        /* Just got off with the button: Koda still sets it on its kickstand. */
        if (!leftHere || rider.seat === "on") rider.seat = "off";
      }
      const scooter = rider.riding;
      const seat = rider.seat === "on" && pose.y - surface.height(pose) > 0.06 ? "boarding" : rider.seat;
      koda.setRiding(seat === "on" || seat === "boarding");
      scooter?.light(lampsLit);
      /* Left on the street: out of sight there, and into the nearest stand. */
      const loose = !riding && !leftHere && scooter;
      if (loose && !loose.standing()) {
        const stand = parking.near(loose.at(), Infinity);
        if (stand) loose.stand(stand);
      }
      const inStand = scooter && rider.seat === "off" ? parking.near(scooter.standing() ?? scooter.at(), 0.5) : null;
      if (inStand && inStand.id !== scooterAt) options.onScooterAt?.((scooterAt = inStand.id));
      const over = scooter?.step(dt, pose, { on: riding || leftHere || Boolean(inStand), seat, parking: atDoor || putAway || !avatar.root.visible ? parking.near(pose) : null, turned: Math.atan2(Math.sin(pose.yaw - before), Math.cos(pose.yaw - before)), still: !motion });
      if (leftHere) {
        const at = scooter?.standing();
        leftHere = Boolean(at && avatar.root.visible && Math.hypot(at.x - pose.x, at.z - pose.z) < 5);
      }
      return over;
    };
    let checkStop: ((dt: number) => void) | undefined;
    function leaveBus() {
      if (!passenger) return;
      passenger = false;
      sounds?.stop("ride");
      crowd.add(pedestrian);
      show(true);
    }
    function nextTrip() {
      trip++;
      cityTurned = null;
      /* Let go of half way: the scooter puts itself in its place. */
      if (rider.seat !== "on") rider.seat = "off";
      atDoor = false;
      markStop?.();
      checkStop?.(0);
      leaveBus();
      return trip;
    }

    /** Waits until a bus (or the one Koda sits in) stands at a stop. */
    function waitForBus(id: string, mine: number, only?: CityBus) {
      let elapsed = 0;
      return new Promise<CityBus | undefined>(resolve => {
        checkStop = dt => {
          elapsed += dt;
          const arrived = vehicles.buses.find(v => (!only || v === only) && v.bus.stoppedAt?.id === id);
          if (mine === trip && !arrived && elapsed < 150) return;
          checkStop = undefined;
          resolve(mine === trip ? arrived : undefined);
        };
        checkStop(0);
      });
    }

    /* Start outside the actual door. Keep the camera on the plaza side until Koda clears the roof. */
    const origin = options.from && doors.has(options.from) ? placeById(options.from) : undefined;
    const { start } = options;
    const opening = start ? { x: start.x, z: start.z } : origin ? doorFront(origin, 1.2) : { x: ENTRANCE.x, z: ENTRANCE.z - 3.2 };
    sounds?.update(opening);
    const at = { ...opening, y: 1.1 };
    const openingYaw = origin ? facingOf(origin) + (framing?.exitYaw ?? 0.42) : 0;
    /** How near the child looks: 1 is the usual view, less is further off. */
    let zoomedTo = 1;
    let exiting = Boolean(origin) && !start;
    camera.position.set(at.x + Math.sin(openingYaw) * 11, at.y + 6.2, at.z + Math.cos(openingYaw) * 11);
    camera.lookAt(at.x, at.y, at.z);
    camera.fov = 48;
    camera.updateProjectionMatrix();

    /* Where Koda stands to go into a place: before its door, or before the castle's portal. */
    const frontOf = (id: CityPlaceId): Vec3 => {
      const portal = portals.get(id);
      if (portal) return portal.front(0.9, root);
      const place = placeById(id);
      const f = doorFront(place, place.entrance.stop);
      return { x: f.x, y: 0, z: f.z };
    };
    type FriendActor = {
      id: string;
      crowdId: string;
      visual: ReturnType<typeof friendAvatar>;
      generation: string;
      revision: number;
      g: Group;
      actor: Actor;
      name: string;
      label: string;
      tag?: Object3D;
      door?: Door;
      /** On the way through a door: no time for a hello. */
      entering: boolean;
      /** Waving back: seconds into it, and how they stand for it. */
      hello?: { t: number } & ReturnType<typeof openTo>;
      /** Wearing their own avatar: the name sits above its head. */
      dressed: boolean;
    };
    const friends = new Map<string, FriendActor>();
    const hello = createFriendHello({
      koda, me: avatar.root, motion, labels, height: FRIEND_NAME,
      person(id) {
        const friend = friends.get(id);
        return friend && {
          name: friend.name,
          tag: friend.tag,
          answer(at) {
            const pose = friend.actor.pose();
            if (!motion) return;
            const to = (p: { x: number; z: number }) => Math.atan2(p.x - pose.x, p.z - pose.z);
            friend.hello = { t: 0, ...openTo(to(at), to(camera.position)) };
          },
        };
      },
    });
    /** One step of a friend. Who stands turns to Koda, still showing the child the face, and waves; one who walks waves on the way. */
    function drawFriend(friend: FriendActor, dt: number) {
      const { actor, g, visual } = friend;
      const pose = actor.step(dt);
      let hop = 0;
      if (friend.hello) {
        if (friend.hello.t === 0) actor.attend(friend.hello.yaw);
        friend.hello.t += dt;
        const wave = helloAt(friend.hello.t, friend.hello.toward);
        hop = pose.speed ? 0 : wave.hop;
        visual.draw(pose, {
          jump: pose.y + pose.bob + hop,
          arms: wave.arms,
          armsBy: wave.armsBy,
          delight: Math.max(pose.delight, wave.delight),
          talk: wave.talk,
          headTurn: (pose.headTurn ?? 0) + friend.hello.head * wave.by,
        });
        if (friend.hello.t >= HELLO_SECONDS) {
          friend.hello = undefined;
          actor.attend(null);
        }
      } else visual.draw(pose);
      g.position.set(pose.x, pose.y + pose.bob + hop, pose.z);
      g.rotation.y = pose.yaw;
    }
    /** After Koda's step: Koda greets who is near, but not from a bus, a scooter or a doorway. */
    function greetFriends(dt: number, pose: ActorPose) {
      const here = [...friends.values()].filter((friend) => !friend.entering).map((friend) => {
        const { x, z } = friend.actor.pose();
        return { id: friend.id, x, z, floor: 0 };
      });
      return hello.update(dt, here, {
        floor: 0,
        free: !exiting && !passenger && avatar.root.visible && pose.ride === 0,
        far: true,
        seated: pose.sit > 0,
        eye: camera.position,
      });
    }
    function residentActive(person: Walker) {
      const p = person.actor.pose();
      const learner = koda.pose();
      margin.center.set(p.x, p.y + 0.6, p.z);
      const active = Math.hypot(p.x - learner.x, p.z - learner.z) < 10 ||
        residentView.intersectsSphere(margin);
      if (active !== person.g.visible) {
        person.g.visible = active;
        if (active) crowd.add({ id: person.id, at: () => person.actor.pose(), radius: 0.35 });
        else crowd.remove(person.id);
      }
      if (active) {
        // Keep the silhouette and schedule at distance. The face is only a few pixels wide.
        const limit = person.face.visible ? 36 : 30;
        person.face.visible = camera.position.distanceToSquared(margin.center) < limit * limit;
      }
      return active;
    }

    /* Nobody waits where something stands (the board in the garden of a small house, a scooter stand). */
    const waiting = doorWaiting(frontOf, spot => roads.allows!(spot, spot) && !pushOut(spot, 0.35, solids).hit, placeById);
    function walkResident(person: Walker) {
      const occupied: RoadPoint[] = [koda.pose(), ...waiting.reserved()];
      for (const friend of friends.values()) occupied.push(friend.actor.pose());
      for (const other of people) {
        if (other === person) continue;
        occupied.push(other.actor.pose());
        if (other.target) occupied.push(other.target);
      }
      // Stagger breaks between visits. A full bench never delays the schedule.
      if (person.visitsUntilRest === 0) {
        person.visitsUntilRest = 3;
        const reserved = learnerBench?.trip === trip ? learnerBench.seat : undefined;
        if (benches.tryRest(person.actor, reserved, occupied, 6)) return;
      }
      const stop = person.nextVisit();
      if (!stop) return;
      const leg = routes.route(person.actor.pose(), stop.place, occupied);
      if (!leg) {
        // Closed crossing or full frontage. Stay put before trying the next stop.
        person.rest = 2;
        return;
      }
      // Steering can bring speed to zero. Only walkPath completion ends a leg.
      person.target = leg.at;
      void person.actor.walkPath(leg.path, 1.3).then(() => {
        if (disposed) return;
        person.target = undefined;
        const here = person.actor.pose();
        const arrived = Math.hypot(here.x - leg.at.x, here.z - leg.at.z) < 0.4;
        if (arrived) {
          person.visitsUntilRest--;
          void person.actor.lookAt({ ...placeById(stop.place).at, y: 0 });
        }
        person.rest = arrived ? stop.waitSeconds : 0.2;
      });
    }

    const waitingSpot = (who: string, place: CityPlaceId) => {
      const occupied: RoadPoint[] = [];
      for (const person of people) {
        if (person.g.visible) occupied.push(person.actor.pose());
        if (person.target) occupied.push(person.target);
      }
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
      pickables.delete(`friend:${friend.id}`);
      waiting.release(friend.crowdId);
      stopFriend(friend);
      crowd.remove(friend.crowdId);
      clearTag(friend);
      friend.visual.clear();
      friend.g.traverse((part) => (part as Mesh).geometry?.dispose());
      root.remove(friend.g);
    };
    const setFriends = (roster: readonly CityFriend[], label: string, greeting?: Greeting) => {
      if (disposed) return;
      hello.say(greeting);
      const generations = new Map(roster.map((value) => [value.id, value.generation]));
      for (const friend of friends.values()) {
        if (generations.get(friend.id) !== friend.generation) removeFriend(friend);
      }
      for (const value of roster) {
        let friend = friends.get(value.id);
        if (!friend) {
          // A late viewer doesn't see a walk into a building that already happened.
          if (value.state === "entered") continue;
          const start = value.state === "arrived" ? frontOf(value.place) : { ...kit.CITY.spawns.friend, y: 0 };
          const actor = createActor(surface.recover(start, ENTRANCE), Math.PI, "standard", { surface: surface.step });
          const g = group(0, 0, 0);
          const fallback = visitorBody(FRIEND_TONE).g;
          g.add(fallback);
          const visual = friendAvatar(three, root, fallback);
          g.position.set(start.x, start.y, start.z);
          const crowdId = `city-friend-${value.generation}`;
          g.name = crowdId;
          actor.solids(solids, { radius: 0.3 });
          actor.steer(signals.steer(crowd.steerFor(crowdId)));
          crowd.add({ id: crowdId, at: () => actor.pose(), radius: 0.35 });
          friend = { id: value.id, crowdId, generation: value.generation, revision: -1, g, actor, visual, name: "", label: "", entering: false, dressed: false };
          friends.set(value.id, friend);
          pickables.set(`friend:${value.id}`, g);
        }
        /* "entered" never carries an outfit (the phone leaves it out to save data), so it must
           not undress a friend: they'd turn into the stand-in figure under their own name. */
        if (value.state !== "entered") {
          friend.visual.dress(value.appearance);
          friend.dressed = Boolean(value.appearance);
        }
        const nickname = value.nickname || label;
        friend.name = nickname;
        friend.entering = value.state === "entered";
        const name = value.state === "arrived" ? translate("world.city.friendWaiting", { name: nickname }) : nickname;
        if (friend.label !== name) {
          clearTag(friend);
          friend.label = name;
          friend.tag = labels.add(name, FRIEND_TONE, 1.6);
          friend.g.add(friend.tag);
        }
        if (friend.tag) friend.tag.position.y = friend.dressed ? FRIEND_NAME : 1.6;
        if (friend.revision >= value.revision) continue;
        friend.revision = value.revision;
        stopFriend(friend);
        const active = friend;
        const live = () => friends.get(value.id) === active && active.revision === value.revision;
        const env: ActivityEnv = { actor: active.actor, motion, space: root, obstacles, roads, live, who: active.crowdId, pace: walkPace };
        if (value.state === "walking") {
          // No free spot: the friend waits where they are rather than in the doorway.
          const spot = waitingSpot(active.crowdId, value.place);
          if (motion && spot) void walkAround(env, spot);
        } else if (value.state === "arrived") {
          // Confirm the actual publisher's door state even if local animation lagged.
          const front = waitingSpot(active.crowdId, value.place);
          const place = placeById(value.place);
          if (front) active.actor.place(front, Math.atan2(place.at.x - front.x, place.at.z - front.z));
          else active.actor.place({ ...kit.CITY.spawns.friend, y: 0 }, 0);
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
    const openingTrip = nextTrip();
    const exitDoor = async () => {
      if (start) return void koda.place({ ...opening, y: 0 }, start.yaw);
      if (!origin) return;
      const out = doorFront(origin, 4.2);
      const go: ActivityEnv = { ...env, live: () => !disposed };
      const door = doors.get(origin.id)!;
      await comeOutOfDoor(go, door, { to: { ...out, y: 0 } });
      exiting = false;
      if (!motion || disposed) return;
      // Look down the path from over one shoulder, without swinging through the house.
      const ahead = doorFront(origin, 5.8);
      view.flyTo({ ...ahead, y: 1.1 }, framing?.exitZoom ?? 0.92, facingOf(origin) + (framing?.exitYaw ?? 2.45));
    };
    const exitComplete = exitDoor();
    const arrive = async () => {
      if (origin) {
        await exitComplete;
        if (start || options.to || disposed || openingTrip !== trip) return;
        /* Out of a library or a shop: here Koda waits for the child, by its scooter. */
        if (origin.id !== "home") return;
      } else if (options.to) {
        koda.place({ ...AVENUE, y: 0 }, Math.PI);
        return;
      }
      await walkAround({ ...env, live: () => openingTrip === trip }, { ...AVENUE, y: 0 });
      if (openingTrip === trip && motion) await koda.face(Math.PI);
    };
    const arrived = arrive();
    /* The mall's door opens by itself for whoever comes near, and shuts behind them. */
    const mallDoor = doors.get("shop"), mallFront = mallDoor && frontOf("shop");
    const mindMallDoor = () => {
      if (!mallDoor || !mallFront || !motion) return;
      const near = (p: { x: number; z: number }) => Math.hypot(p.x - mallFront.x, p.z - mallFront.z) < 2.4;
      const someone = (avatar.root.visible && near(koda.pose())) || people.some((p) => p.g.visible && near(p.actor.pose())) || [...friends.values()].some((f) => near(f.actor.pose()));
      if (someone && mallDoor.openness < 0.4) void mallDoor.open();
      else if (!someone && mallDoor.openness > 0.6) void mallDoor.close();
    };
    /** Which door or gate Koda stands by (within 2.2 m of its front): the page asks "Go in?". */
    const doorSpots = CITY_PLACES.map((place) => ({ id: place.id, at: frontOf(place.id) }));
    const nearby = createNearby(() => doorSpots, 2.2, (id) => options.onNear?.(id));

    /** Koda walks up to the waiting scooter and steps on, when Koda is to ride. False when something else came first. */
    async function getOn(mine: number) {
      if (exiting) await exitComplete;
      wanted = false;
      const live = () => mine === trip && !disposed;
      const { riding: scooter } = rider;
      if (!live() || !riding || rider.seat === "on" || !scooter) return live();
      fetching = mine;
      const here = koda.pose();
      const place = scooter.wait(here, parking.near(here), asked ? Infinity : undefined);
      const stand = parking.near(place, 0.3);
      if (stand) putAway = true;
      koda.restFacing(null);
      const on = await takeScooter({ ...env, live: () => live() && riding }, rider as Rider, place, Boolean(stand));
      if (fetching === mine) fetching = 0;
      if (on) putAway = asked = false;
      else if (live()) rider.seat = "off";
      return live();
    }
    /** Into the stand by the door Koda goes to; the last steps are on foot. */
    async function park(mine: number, place: ParkingPlace) {
      const live = () => mine === trip && !disposed;
      putAway = await parkScooter({ ...env, live }, rider as Rider, place) || (live() && rider.seat !== "on");
    }
    /** Along the streets to `to`, on the scooter if Koda rides. The child may take it out on the way. `stay`: Koda has business there, so the scooter is parked first. */
    async function goAlong(mine: number, to: Vec3, stay = false) {
      journey = mine;
      do {
        const here = koda.pose();
        /* The stand is where Koda is going: it would only ride to put it back. */
        const there = stay && parking.near(to), sameStand = there && parking.near(here, Infinity)?.id === there.id;
        const far = !sameStand && Math.hypot(to.x - here.x, to.z - here.z) > ON_FOOT;
        if (riding && rider.seat !== "on" && (wanted || far) && !(await getOn(mine))) break;
        const place = stay && rider.seat === "on" ? parking.near(to) : null;
        if (place) await park(mine, place);
        if (mine !== trip || disposed) break;
        await walkAround({ ...env, live: () => mine === trip && !wanted }, to);
      } while (wanted && mine === trip && !disposed);
      if (journey === mine) journey = 0;
    }
    /** The scooter button again, standing still: off it, and it waits there on its kickstand. */
    async function stepOff(mine: number) {
      const here: ActivityEnv = { ...env, live: () => mine === trip && !disposed };
      if (await hopOff(here, rider as Rider)) await leaveScooter(here, rider as Rider);
    }
    function setScooter(tone: string | null) {
      if (tone === scooterTone) return;
      scooterTone = tone;
      rider.seat = "off";
      rider.riding?.dispose();
      rider.riding = tone === null ? undefined : createRiding(three, root, avatar, tone);
      const stand = parking.at(scooterAt) ?? parking.at("home");
      if (stand) rider.riding?.stand(stand);
      if (tone === null) riding = leftHere = false;
    }
    function takeScooterOut() {
      if (!riding || rider.seat !== "off" || fetching === trip || disposed) return;
      const pose = koda.pose();
      if (journey === trip) {
        /* Parked just now, and walking the last steps to the door. */
        if (putAway) return;
        wanted = true;
        koda.walkTo({ x: pose.x, y: 0, z: pose.z });
      } else if (!pose.speed && !pose.sit) void getOn(nextTrip());
    }

    async function walkToDoor(id: CityPlaceId, mine: number): Promise<TripResult["status"]> {
      const place = placeById(id);
      // A new choice supersedes the destination, never the step through Home's door.
      if (exiting) await exitComplete;
      if (mine !== trip || disposed) return "superseded";
      koda.restFacing(null);
      const destination = waitingSpot("koda", id);
      // Every spot taken or unsafe: report it blocked, so Start here stays the way in.
      if (!destination) return "blocked";
      /* The eye only slides along with Koda: no turn and no zoom on the way (it makes a child dizzy). From the far map it first comes down to Koda. */
      if (motion && zoomedTo < 0.6) {
        const from = koda.pose();
        view.flyTo({ x: from.x, y: 1.1, z: from.z }, 0.92, undefined, { seconds: 1.4, chase: true });
      }
      await goAlong(mine, destination, true);
      const here = koda.pose();
      if (mine !== trip) return "superseded";
      if (Math.hypot(here.x - destination.x, here.z - destination.z) > 0.65) {
        waiting.release("koda");
        return "blocked";
      }
      // One slow step closer, from the same side. World3D cuts directly to this frame for reduced motion.
      const door = doorFront(place, 0);
      view.flyTo({ x: (here.x * 2 + door.x) / 3, y: 1.25, z: (here.z * 2 + door.z) / 3 }, framing?.arrivalZoom ?? 1.1, undefined, { seconds: 1.8 });
      await koda.lookAt({ x: place.at.x, y: 0, z: place.at.z });
      if (mine !== trip) return "superseded";
      if (motion) {
        if (place.opens.kind === "soon") koda.think(1.4);
        else void koda.waveHello(1.2);
      }
      return "arrived";
    }

    const planTrip = tripRouter(kit.CITY, roads);
    async function rideToDoor(id: CityPlaceId, mine: number, phase: (value: BusPhase) => void): Promise<TripResult["status"]> {
      if (exiting) await exitComplete;
      if (mine !== trip || disposed) return "superseded";
      const { bus: line } = traffic;
      const { allows } = roads;
      if (!motion || !line || !allows) return "blocked";
      const from = koda.pose();
      const place = placeById(id);
      const goal = doorFront(place, place.entrance.stop);
      const distance = (a: RoadPoint, b: RoadPoint) => Math.hypot(a.x - b.x, a.z - b.z);
      const reachableStop = (a: RoadPoint, b: RoadPoint) => validPath(a, roadRoute(roads, a, b), allows);
      const nearest = (point: RoadPoint) => [...line.stops].sort((a, b) => distance(a.wait, point) - distance(b.wait, point));
      const board = nearest(from).find(stop => reachableStop(from, stop.wait));
      const exit = nearest(goal).find(stop => stop !== board && reachableStop(stop.wait, goal));
      if (!board || !exit) return "blocked";
      waiting.release("koda");
      koda.restFacing(null);
      markStop?.(board);
      phase("toStop");
      await walkAround({ ...env, live: () => mine === trip }, { ...board.wait, y: surface.height(board.wait) });
      if (mine !== trip) return "superseded";
      if (distance(koda.pose(), board.wait) > .65) return "blocked";
      phase("waitingBus");
      const boarded = await waitForBus(board.id, mine);
      if (!boarded || mine !== trip) return "blocked";
      riddenBus = boarded;
      passenger = true;
      rideCooldown = 0;
      crowd.remove("koda");
      show(false);
      markStop?.(exit);
      phase("riding");
      const arrived = await waitForBus(exit.id, mine, boarded);
      if (mine !== trip) return "superseded";
      leaveBus();
      if (!arrived) return "blocked";
      koda.place({ ...exit.wait, y: surface.height(exit.wait) }, Math.atan2(exit.wait.x - exit.at.x, exit.wait.z - exit.at.z));
      markStop?.();
      phase("toDoor");
      return walkToDoor(id, mine);
    }

    function startTrip(
      { destination, tripId }: TripRequest, report: (result: TripResult) => void,
      signal: AbortSignal, onBus?: (phase: BusPhase) => void,
    ) {
      if (disposed || signal.aborted) return;
      const mine = nextTrip();
      const stop = () => {
        if (disposed || mine !== trip) return;
        nextTrip();
        waiting.release("koda");
        if (!exiting) {
          const pose = koda.pose();
          koda.place({ x: pose.x, y: surface.height(pose), z: pose.z }, pose.yaw);
        }
      };
      signal.addEventListener("abort", stop, { once: true });
      const finish = (status: TripResult["status"]) => {
        signal.removeEventListener("abort", stop);
        if (mine === trip) {
          markStop?.();
          leaveBus();
        }
        if (!disposed && !signal.aborted) {
          report({ tripId, destination, status: mine === trip ? status : "superseded" });
        }
      };
      const journey = onBus ? rideToDoor(destination, mine, onBus) : walkToDoor(destination, mine);
      void journey.then(finish, () => finish("blocked"));
    }

    const travel: CityTravel = {
      walk: startTrip,
      ride: motion && traffic.bus ? startTrip : undefined,
      seconds(destination) {
        if (disposed) return null;
        const from = koda.pose();
        const route = planTrip({ tripId: 0, destination }, from);
        if (route.status === "blocked") return null;
        let distance = 0;
        route.path.reduce((a, b) => {
          distance += Math.hypot(a.x - b.x, a.z - b.z);
          return b;
        }, { x: from.x, z: from.z });
        return motion ? Math.ceil(distance / walkPace(distance)) : 0;
      },
    };

    let homeNamed = true;
    let faced = 0;
    const handle: CityHandle = {
      pose: () => koda.pose(),
      async stroll(to, stay) {
        const mine = nextTrip();
        koda.restFacing(null);
        waiting.release("koda");
        await goAlong(mine, { x: to.x, y: 0, z: to.z }, stay);
        if (mine !== trip || disposed) return false;
        koda.restFacing(0);
        return true;
      },
      put(at, away) {
        nextTrip();
        waiting.release("koda");
        const from = koda.pose();
        /* Not walked but moved across the City: the scooter comes too, and stands there already. */
        if (rider.riding && Math.hypot(at.x - from.x, at.z - from.z) > A_JUMP) {
          const stand = parking.near(at, Infinity);
          rider.seat = "off";
          leftHere = false;
          if (stand) rider.riding.stand(stand);
        }
        koda.place({ x: at.x, y: 0, z: at.z }, at.yaw);
        show(!away);
        if (away) crowd.remove("koda");
        else crowd.add(pedestrian);
      },
      act(kind) {
        if (motion) void (kind === "dance" ? koda.dance(3) : kind === "cheer" ? koda.cheer(1.6) : koda.waveHello(1.8));
      },
      growHome: buildings.growHome,
      grass: (at) => !parking.stands.some((s) => Math.hypot(s.x - at.x, s.z - at.z) < 1.6) && !pushOut(at, 0.2, solids).hit
        && !kit.CITY.scenery.town?.avenues.some((a) => Math.abs(at.x - a.x) < a.w / 2 && Math.abs(at.z - a.z) < a.d / 2)
        && !roads.links.some(([a, b]) => closest(roads.points[a], roads.points[b], at).d < kit.CITY.paths.spokes.width / 2 + 0.25),
      beside() {
        const p = koda.pose();
        const near = doorSpots.map(({ id, at }) => ({ id, far: Math.hypot(at.x - p.x, at.z - p.z) })).sort((a, b) => a.far - b.far)[0];
        return near.far < 9 ? near.id : null;
      },
      nameHome: (on) => void (homeNamed = on),
      setFriends,
      greet: hello.greet,
      showVisit,
      showGrowth: (id, stage, pending) => displays.get(id)?.show(stage, pending),
      showThirst: (id, thirsty) => displays.get(id)?.thirst(thirsty, motion),
      setRunning: on => koda.setRunning(motion && on),
      parkScooter() {
        putAway = riding;
        rider.seat = "off";
      },
      setScooter,
      setPosters: (place, posters) => walls[place]?.show(posters),
      setRiding(tone, byChild = false) {
        asked = byChild && tone !== null;
        const was = rider.seat;
        leftHere = tone === null && (was === "on" || Boolean(rider.riding?.standing()));
        riding = motion && tone !== null;
        if (tone === null && motion && was === "on" && !koda.pose().speed) void stepOff(nextTrip());
        if (tone === null || !motion) return;
        setScooter(tone);
        void arrived.then(takeScooterOut);
      },
      frame: 1,
      /* Zoom far out to see the whole city as a map, or in close; the view may wander the city. */
      orbit: { target: at, yawLimit: 0.7, minPitch: -0.15, maxPitch: 0.35, zoom: { min: 0.22, max: 1.8 }, lift: 0.95, bounds: kit.CITY.cameraBounds },
      /* The camera keeps up with Koda while Koda walks; standing still, the child's own view stays put. */
      follow: () => {
        if (passenger && riddenBus) return { x: riddenBus.mesh.position.x, y: 1.1, z: riddenBus.mesh.position.z };
        const p = koda.pose();
        if (!motion || exiting || !p.speed) return null;
        /* Koda itself, not a spot ahead: that one would swing about at every little turn. */
        return { x: p.x, y: surface.height(p) + 1.1, z: p.z };
      },
      zoom: (factor) => view.zoomBy(factor),
      onView: (v) => void (zoomedTo = v.zoom),
      roads,
      traffic,
      others: () => [
        ...people.filter((p) => p.g.visible).map((p) => ({ ...p.actor.pose(), radius: 0.35 })),
        ...Array.from(friends.values(), ({ actor }) => ({ ...actor.pose(), radius: 0.35 })),
        ...vehicles.all.map(({ mesh, width }) => ({ x: mesh.position.x, z: mesh.position.z, radius: width / 2 })),
      ],
      pickables: () => pickables,
      arrived,
      travel,
      objects,
      async sit(pickId) {
        const seat = objects.find((object) => objectPickId(object) === pickId)?.seat;
        if (!seat || disposed || exiting) return false;
        const mine = nextTrip();
        waiting.release("koda");
        learnerBench = { seat, trip: mine };
        benches.yieldToLearner(seat);
        if (motion) await goAlong(mine, seatFront(seat));
        if (mine !== trip || disposed) return false;
        await sitOn({ ...env, live: () => mine === trip && !disposed }, seat);
        return mine === trip && !disposed;
      },
      async lookAt(pickId) {
        const object = objects.find((o) => objectPickId(o) === pickId);
        if (!object?.stand || disposed || exiting) return false;
        const mine = nextTrip();
        waiting.release("koda");
        const live = () => mine === trip && !disposed;
        /* Read from the side the path arrives on, so the last steps never cut through the post. */
        const here = koda.pose();
        const route = roadRoute(roads, here, object.stand);
        const from = route.length > 1 ? route[route.length - 2] : here;
        let dx = from.x - object.at.x, dz = from.z - object.at.z;
        const far = Math.hypot(dx, dz);
        if (far < 0.2) [dx, dz] = [object.stand.x - object.at.x, object.stand.z - object.at.z];
        const scale = (object.reach ?? 1.1) / (Math.hypot(dx, dz) || 1);
        const spot = { x: object.at.x + dx * scale, y: 0, z: object.at.z + dz * scale };
        const board = { x: object.at.x, y: 0, z: object.at.z };
        if (motion) {
          await goAlong(mine, spot);
          if (!live()) return false;
          /* Frame Koda and the thing together, from the side the child already looks from. */
          view.flyTo({ x: (spot.x * 2 + board.x) / 3, y: 1.2, z: (spot.z * 2 + board.z) / 3 }, framing?.arrivalZoom ?? 1.1, undefined, { seconds: 1.8 });
          await koda.lookAt(board);
        } else {
          koda.place(spot, Math.atan2(board.x - spot.x, board.z - spot.z));
        }
        return live();
      },
      async play(pickId, move) {
        const object = objects.find((o) => objectPickId(o) === pickId);
        if (!object || object.kind !== "playground" || disposed || exiting) return false;
        const mine = nextTrip();
        const live = () => mine === trip && !disposed;
        if (move === "hop" && object.stones?.length) {
          const stones = object.stones;
          const here = koda.pose();
          /* Start from the nearer end, and step off beyond the last stone. */
          const first = stones[0], last = stones[stones.length - 1];
          const order = Math.hypot(here.x - first.x, here.z - first.z) <= Math.hypot(here.x - last.x, here.z - last.z) ? stones : [...stones].reverse();
          const end = order[order.length - 1], before = order[order.length - 2] ?? here;
          const off = { x: end.x + (end.x - before.x) * 0.8, y: 0, z: end.z + (end.z - before.z) * 0.8 };
          if (!motion) {
            koda.place(off, koda.pose().yaw);
            return live();
          }
          await goAlong(mine, { x: order[0].x + (order[0].x - order[1].x) * 0.8, y: 0, z: order[0].z + (order[0].z - order[1].z) * 0.8 });
          for (const stone of [...order, off]) {
            if (!live()) return false;
            await koda.hopTo(stone, 0.5);
          }
          if (live()) void koda.cheer(1);
          return live();
        }
        if (!motion) return live();
        if (move === "dance") await koda.dance(2.4);
        else if (move === "spin") await koda.spin();
        return live();
      },
      getUp() {
        nextTrip();
        void koda.standUp();
      },
      async walkTo(id) {
        return await walkToDoor(id, nextTrip()) === "arrived" ? "there" : "changed";
      },
      way: {
        ...createWayEye(three, camera),
        koda: () => koda.pose(),
        spot(id) {
          const place = kit.CITY_PLACES.find((p) => p.id === id);
          return place ? { y: WAY_PICTURE, ...doorFront(place) } : null;
        },
      },
      kodaHead() {
        const k = koda.pose();
        camera.updateMatrixWorld();
        const point = new three.Vector3(k.x, KODA_HEAD, k.z).project(camera);
        if (Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || point.y > 1 || point.y < -1) return null;
        return (1 - point.y) / 2;
      },
      wonder() {
        const mine = nextTrip();
        waiting.release("koda");
        if (exiting) return;
        const here = koda.pose();
        koda.walkTo({ x: here.x, y: 0, z: here.z });
        /* Turn round to the child (the camera is behind Koda), so the thinking face shows. */
        koda.restFacing(0);
        if (motion) void koda.face(0).then(() => mine === trip && koda.think(2.4));
      },
      async goIn(id) {
        const mine = nextTrip();
        atDoor = true;
        const go: ActivityEnv = { ...env, live: () => mine === trip };
        const portal = portals.get(id);
        const door = doors.get(id);
        if (portal) await enterPortal(go, portal, { hide: () => show(false) });
        else if (door) await goThroughDoor(go, door, { hide: () => show(false) });
        else if (placeById(id).style === "park") {
          // The open gate has no door leaf or portal to hide Koda.
          const gate = doorFront(placeById(id), -0.45);
          await walkAround(go, { ...gate, y: 0 });
          if (mine === trip && Math.hypot(koda.pose().x - gate.x, koda.pose().z - gate.z) < 0.6) show(false);
        }
        if (mine === trip) atDoor = false;
        return mine === trip && !avatar.root.visible ? "in" : "changed";
      },
      turnKoda(by) {
      if (koda.pose().speed > 0.2) return;
      koda.restFacing(null);
      cityTurned = (cityTurned ?? koda.pose().yaw) - by;
      void koda.face(cityTurned);
    },
    tapKoda() {
      if (!motion || exiting) return false;
      /* On a bench Koda waves hello; on foot, a happy hop (the page then changes between walking and running). */
      if (koda.pose().sit > 0) {
        void koda.waveHello(1.1);
        return false;
      }
      koda.jump();
      void koda.yay();
      return true;
    },
    tapGround(spot) {
        /* Tap anywhere: Koda changes course and walks there, along the paths. */
        const { minX, maxX, minZ, maxZ } = kit.CITY.bounds;
        if (spot.x < minX || spot.x > maxX || spot.z < minZ || spot.z > maxZ) return false;
        const mine = nextTrip();
        koda.restFacing(null);
        /* Not into a building, a tree or the fountain: beside it, then look at it. */
        waiting.release("koda");
        void (async () => {
          if (exiting) await exitComplete;
          if (disposed || mine !== trip) return;
          const here = koda.pose();
          const { at, hit } = reachable(surface.recover(spot, here), here, obstacles);
          const target = surface.recover(at, here);
          await goAlong(mine, target);
          if (!motion && mine === trip) {
            const pose = koda.pose();
            view.flyTo({ x: pose.x, y: pose.y + 1.1, z: pose.z }, 1);
          }
          if (hit && mine === trip) await koda.lookAt({ x: hit.x, y: 0, z: hit.z });
        })();
        return true;
      },
      update(dt) {
        sky.update(dt);
        for (const d of displays.values()) d.update(dt);
        for (const d of doors.values()) d.update(dt);
        mindMallDoor();
        for (const p of portals.values()) p.update(dt);
        const walkers: RoadPoint[] = passenger ? [] : [koda.pose()];
        for (const p of people) if (p.g.visible) walkers.push(p.actor.pose());
        for (const friend of friends.values()) walkers.push(friend.actor.pose());
        signals.update(dt, walkers, vehicles.driving());
        drawSignals();
        const stopsBefore = vehicles.buses.map(v => v.bus.stoppedAt);
        vehicles.update(dt);
        checkStop?.(dt);
        if (motion) {
          boat.position.z += dt * 1.2 * heading;
          if (boat.position.z > reach[1]) heading = -1;
          if (boat.position.z < reach[0]) heading = 1;
          boat.position.z = Math.min(Math.max(boat.position.z, reach[0] - 0.5), reach[1] + 0.5);
          /* Turn round gently at each end. */
          const want = heading > 0 ? 0 : Math.PI;
          boat.rotation.y += (want - boat.rotation.y) * Math.min(1, dt * 1.5);
          boat.position.x = RIVER.x + surface.offset(boat.position.z);
          airship.position.x += dt * 1.2;
          if (airship.position.x > 80) airship.position.x = -80;
        }
        if (residents.length || updateDistricts) {
          camera.updateMatrixWorld();
          residentView.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
          updateDistricts?.(residentView, koda.pose());
        }
        for (const person of people) {
          // Slow the whole resident clock together, including steps, waits and seats.
          const elapsed = person.scheduled && !motion ? dt * 0.4 : dt;
          if (person.scheduled) {
            if (!residentActive(person)) continue;
            if (!person.target && !benches.update(person.actor, elapsed)) {
              person.rest -= elapsed;
              if (person.rest <= 0) walkResident(person);
            }
          } else if (motion && !person.visiting && !person.actor.pose().speed && person.rest <= 0) {
            /* Now and then a neighbour visits a place, in through its door; otherwise a stroll. */
            const stop = wander() < 0.35 ? person.nextVisit() : undefined;
            if (stop) void visit(person, doors.get(stop.place)!, stop.waitSeconds);
            else {
              const here = person.actor.pose();
              void person.actor.walkPath(roadRoute(roads, here, person.next()).map((p) => ({ x: p.x, y: surface.height(p), z: p.z })), 1.3);
              person.rest = 2 + wander() * 5;
            }
          }
          if (!person.scheduled && !person.actor.pose().speed) person.rest -= dt;
          if (person.away) {
            person.away.left -= dt;
            if (person.away.left <= 0) {
              const { done } = person.away;
              person.away = undefined;
              done();
            }
          }
          const pose = person.actor.step(elapsed);
          person.g.position.set(pose.x, pose.y, pose.z);
          if (person.koda) {
            person.koda.detail(Math.hypot(camera.position.x - pose.x, camera.position.y - pose.y, camera.position.z - pose.z));
            person.koda.draw(pose);
            person.koda.root.position.y = pose.sit * SEATED;
          } else {
            // The plain figure has lower hips than a Koda.
            person.plain.position.y = pose.bob + pose.sit * 0.24;
            for (const leg of person.legs) {
              leg.rotation.x = -pose.sit * Math.PI / 2;
              leg.position.z = pose.sit * 0.24;
            }
          }
          person.g.rotation.y = pose.yaw;
        }
        for (const friend of friends.values()) drawFriend(friend, dt);
        const pose = koda.step(dt);
        const meet = greetFriends(dt, pose);
        if (sounds) {
          const { position: seat } = (riddenBus ?? vehicles.buses[0])?.mesh ?? { position: pose };
          sounds.update(passenger ? seat : pose);
          vehicles.buses.forEach((v, i) => {
            const stop = v.bus.stoppedAt;
            if (!stop || stop === stopsBefore[i]) return;
            if (passenger && v === riddenBus) sounds.stop("ride");
            sounds.play("bell", stop.at);
          });
          if (passenger && !riddenBus?.bus.stoppedAt) {
            rideCooldown -= dt;
            if (rideCooldown <= 0) {
              sounds.play("ride", seat);
              rideCooldown = 2.4;
            }
          }
          /* Only the nearest walk light ticks: several at once would leave no room for a bell or a door. */
          crossingCooldown = Math.max(0, crossingCooldown - dt);
          if (crossingCooldown === 0) {
            const far = (light: (typeof signals.lights)[number]) => Math.hypot(light.at.x - pose.x, light.at.z - pose.z);
            const walk = signals.lights.filter(light => light.used && light.phase === "walk").sort((a, b) => far(a) - far(b))[0];
            if (walk && !passenger) {
              sounds.play("crossing", walk.at);
              crossingCooldown = 1.6;
            }
          }
        }
        /* Standing still by a door or gate? Say which (once per change). */
        nearby.check(pose, !exiting && !pose.speed && avatar.root.visible);
        if (pose.footfall && motion) dust.puff(pose.x, pose.y + 0.04, pose.z, 0.18);
        sun.position.set(pose.x + SUN.x, SUN.y, pose.z + SUN.z);
        sun.target.position.set(pose.x, 0, pose.z);
        /* Only nearby places show their name, so the far ones never crowd the screen. */
        for (const [id, board] of signs) {
          const at = placeById(id).at;
          board.visible = (id !== "home" || homeNamed) && Math.hypot(at.x - pose.x, at.z - pose.z) < (framing?.labelRange ?? 42);
        }
        labels.update();
        dust.update(dt);
        const ride = rideStep(dt, pose, faced);
        faced = pose.yaw;
        driveAvatar(avatar, pose, ride ? ride
          : meet ? { arms: meet.arms, armsBy: meet.armsBy, delight: Math.max(pose.delight, meet.delight), talk: meet.talk, headTurn: (pose.headTurn ?? 0) + meet.headTurn } : undefined);
      },
      dispose() {
        disposed = true;
        wardrobe.dispose();
        vehicles.dispose();
        sounds?.stop();
        benches.dispose();
        for (const texture of signTextures) texture.dispose();
        hello.stop();
        for (const friend of friends.values()) removeFriend(friend);
        nextTrip();
        show(true);
        for (const wall of Object.values(walls)) wall?.dispose();
        labels.dispose();
        dust.dispose();
        sky.dispose();
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        root.traverse(object => {
          if (object instanceof three.InstancedMesh) object.dispose();
        });
        sun.shadow.dispose();
        disposeTree(root);
      },
    };
    return handle;
  };
}
