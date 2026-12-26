import type { Scene } from "three";
import type { FlyHow, PlaceBuilder, PlaceContext, PlaceHandle } from "../../skills/kit/world3d/World3D";
import type { HouseRoomId } from "../../lib/houseParts";
import { houseSpot } from "../city/cityBuildings";
import { buildCity, type CityHandle, type CityOptions } from "../city/cityScene";
import { CITY, cityPlaces } from "../city/places";
import { buildHouse, HOUSE_EYE, type HouseHandle, type HouseView } from "../house/houseScene";
import type { DayPhase } from "../../skills/kit/world3d/time/clock";

/**
 * One world: Koda City with the child's own house standing in it, as it really
 * is. One scene and one camera, so going from the front door to the library is
 * only a walk. Outdoors Koda belongs to the City; through the front door the
 * house takes over, and gives Koda back on the doorstep.
 *
 * `look("house")`: the eye frames the house (My house's page is up);
 * `look("city")`: the eye goes along with Koda.
 */
export interface TownHandle extends PlaceHandle {
  city: CityHandle;
  house: HouseHandle;
  look(at: "house" | "city"): void;
}

export interface TownOptions extends CityOptions {
  view: HouseView;
  cover: number;
  phaseNow: DayPhase;
  avatarId?: string;
}

/** The City's own eye: how high it looks down, and from which side. */
const CITY_PITCH = 0.51;
const CITY_YAW = 0.2;
const CITY_LIFT = 0.95;
/** The eye's distance at zoom 1 (see the City's opening camera). */
const UNIT = Math.hypot(11, 6.2);
const HALF_FOV = Math.tan((24 * Math.PI) / 180);

export const buildTown = (o: TownOptions): PlaceBuilder<TownHandle> => (ctx) => {
  const { three, scene, camera, avatar: real, motion } = ctx;
  const places = cityPlaces(o.layout ?? CITY);
  const spot = houseSpot(places.placeById("home"));
  let watching: "house" | "city" = "city";
  /** Until the first picture is drawn the eye is simply there. */
  let fresh = 2;
  /** The eye still has the house's low angle: the next flight lifts it. */
  let low = false;

  /** A body for each side; the real Koda is in the hands of one of them. */
  const hands = () => {
    const root = new three.Group();
    const own = { root, setPose: (pose: Parameters<typeof real.setPose>[0]) => { if (holder === own) real.setPose(pose); }, dispose() {} };
    return own;
  };
  let holder: ReturnType<typeof hands> | null = null;
  const inCity = hands(), inHouse = hands();
  const give = (to: ReturnType<typeof hands>) => {
    holder = to;
    to.root.add(real.root);
  };

  give(inCity);
  const start = o.from === "home" ? { x: spot.x + HOUSE_EYE.home.x, z: spot.z + HOUSE_EYE.home.z, yaw: 0 } : o.start;
  const city = buildCity({ ...o, start, from: start ? undefined : o.from, ownHouse: o.ownHouse && { ...o.ownHouse, stands: true } })({
    ...ctx,
    avatar: { ...real, root: inCity.root, setPose: inCity.setPose },
    view: {
      zoomBy: ctx.view.zoomBy,
      flyTo: (target, zoom, yaw, how) => {
        if (watching !== "city") return;
        ctx.view.flyTo(target, zoom, yaw ?? (low ? CITY_YAW : undefined), low ? { pitch: CITY_PITCH, seconds: 1.4, ...how } : how);
        low = false;
      },
    },
  } as PlaceContext);

  const yard = new three.Group();
  yard.position.set(spot.x, 0, spot.z);
  scene.add(yard);
  const local = (p: { x: number; z: number }) => ({ x: p.x - spot.x, z: p.z - spot.z });
  const world = (p: { x: number; z: number }) => ({ x: p.x + spot.x, z: p.z + spot.z });
  give(inHouse);
  const house = buildHouse(o.view, {
    cover: o.cover, phase: o.phaseNow, room: null, avatar: o.avatarId,
    town: {
      unit: UNIT,
      /* World3D widens the eye on a tall screen by the same rule. */
      tan: (aspect) => HALF_FOV / Math.min(1, aspect),
      scene,
      at: spot,
      hold: (on) => give(on ? inHouse : inCity),
      outdoors: {
        pose: () => ({ ...city.pose(), ...local(city.pose()) }),
        walkTo: async (to) => {
          const there = await city.stroll(world(to), true);
          if (there) city.parkScooter();
          return there;
        },
        put: (at, away) => city.put({ ...world(at), yaw: at.yaw }, away),
        act: (kind) => city.act(kind),
        grass: (at) => city.grass(world(at)),
      },
    },
  })({
    ...ctx,
    scene: yard as unknown as Scene,
    avatar: { ...real, root: inHouse.root, setPose: inHouse.setPose },
    view: {
      zoomBy: ctx.view.zoomBy,
      flyTo: (target, zoom, _yaw, asked) => {
        if (watching !== "house") return;
        const how: FlyHow = { pitch: HOUSE_EYE.pitch, now: fresh > 0, seconds: low ? 0.7 : 1.4, ...asked };
        low = true;
        ctx.view.flyTo({ x: target.x + spot.x, y: target.y, z: target.z + spot.z }, zoom, HOUSE_EYE.yaw, how);
      },
    },
  } as PlaceContext);
  give(inCity);

  /** Koda is past its own front door. */
  const indoors = () => holder === inHouse;
  const orbit = { ...city.orbit!, zoom: { ...city.orbit!.zoom! }, lift: CITY_LIFT };
  const spots = new Map<string, import("three").Object3D>();
  let seen = 1;

  const show = house.show.bind(house);
  house.show = (view, grown?: HouseRoomId) => {
    show(view, grown);
    city.growHome(view.built);
  };
  city.growHome(o.view.built);
  const goIn = city.goIn.bind(city);
  city.goIn = async (id) => {
    if (id !== "home") return goIn(id);
    handle.look("house");
    return (await house.goIn()) ? "in" : "changed";
  };

  const handle: TownHandle = {
    city,
    house,
    frame: city.frame,
    orbit,
    look(at) {
      if (at === watching && !fresh) return at === "house" ? house.watch(true) : undefined;
      watching = at;
      city.nameHome(at === "city");
      house.watch(at === "house");
      if (at === "city" && low) {
        const p = city.pose();
        ctx.view.flyTo({ x: p.x, y: 1.1, z: p.z }, 0.92, CITY_YAW, { pitch: CITY_PITCH, seconds: 2.4, chase: true });
        low = false;
      }
    },
    pickables() {
      if (indoors()) return house.pickables();
      spots.clear();
      for (const [id, object] of city.pickables()) if (id !== "place:home") spots.set(id, object);
      if (watching === "house") for (const [id, object] of house.pickables()) spots.set(id, object);
      else spots.set("place:home", house.body());
      return spots;
    },
    floorHeight: () => (indoors() ? house.floorHeight!() : 0),
    tapGround(at) {
      if (indoors()) return house.tapGround!({ ...at, ...local(at) });
      const went = city.tapGround!(at) ?? false;
      if (watching === "house") house.strayedTo(local(at));
      return went;
    },
    tapKoda: () => (indoors() ? house.tapKoda!() : city.tapKoda?.()),
    turnKoda: (by) => void (indoors() ? undefined : city.turnKoda?.(by)),
    follow() {
      if (watching === "city") return indoors() ? null : city.follow!();
      const p = house.follow!();
      return p && { x: p.x + spot.x, y: p.y, z: p.z + spot.z };
    },
    onView(v) {
      seen = v.zoom;
      house.onView?.(v);
      city.onView?.(v);
    },
    onBodyChanged() {
      city.onBodyChanged?.();
      house.onBodyChanged?.();
    },
    update(dt, now) {
      if (fresh > 0) fresh -= 1;
      const ease = motion ? 1 - Math.exp(-dt * 3) : 1;
      orbit.lift += ((watching === "house" ? 0.12 : CITY_LIFT) - orbit.lift) * ease;
      /* Close in rooms the eye comes nearer than in the City; on the way out it is never pulled back with a jerk. */
      orbit.zoom.max = watching === "house" ? 9 : Math.max(city.orbit!.zoom!.max, Math.min(orbit.zoom.max, seen));
      city.update(dt, now);
      house.update(dt, now);
    },
    dispose() {
      house.dispose();
      city.dispose();
      scene.remove(yard);
      real.root.removeFromParent();
    },
  };
  void camera;
  return handle;
};
