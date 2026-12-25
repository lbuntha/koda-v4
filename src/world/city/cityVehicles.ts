import type { Mesh } from "three";
import type { KodaAvatarId } from "../../lib/kodaAvatarIds";
import type { Crowd } from "../../skills/kit/world3d/activities/crowd";
import { createRider } from "../../skills/kit/world3d/avatar/rider";
import { lowMemoryDevice } from "../../skills/kit/world3d/perf";
import { buildVehicle, seatsOf, VEHICLES, type VehicleKind } from "../../skills/kit/world3d/props/vehicles";
import { cityBus } from "./cityBus";
import type { CityKit } from "./cityKit";
import { vehicleLookAhead, type CityTraffic } from "./cityTraffic";
import type { CrossingSignals } from "./crossingSignals";

/** Who drives about, spread along the way. `1` drives with the buses, `-1` the other way; `by` is at the wheel. To add one, add a row. */
const DRIVERS: readonly { kind: VehicleKind; color: string; way: 1 | -1; by: KodaAvatarId }[] = [
  { kind: "mini", color: "#ef6f6c", way: -1, by: "bunny" },
  { kind: "tuktuk", color: "#10b981", way: 1, by: "bear" },
  { kind: "van", color: "#22a6b3", way: -1, by: "fox" },
  { kind: "saloon", color: "#3b82f6", way: 1, by: "penguin" },
  { kind: "taxi", color: "#e2557f", way: -1, by: "owl" },
  { kind: "pickup", color: "#5b8def", way: 1, by: "fox" },
  { kind: "jeep", color: "#4f9d5d", way: -1, by: "piko" },
  { kind: "electric", color: "#f3f4f8", way: 1, by: "bunny" },
  { kind: "luxury", color: "#475a7d", way: -1, by: "penguin" },
  { kind: "hatch", color: "#38bdf8", way: 1, by: "bear" },
  { kind: "tuktuk", color: "#ec4899", way: -1, by: "penguin" },
];
const BUS_PAINT = "#6d5fe0";
const BUS_DRIVER: KodaAvatarId = "owl";
/** Who sits behind the driver, in turns. */
const PASSENGERS: readonly KodaAvatarId[] = ["bear", "bunny", "piko"];
/** Two buses share the line, half of it apart, so nobody waits long. */
const BUSES = 2;
/** Metres a second. */
const SPEED = { bus: 6.4, tuktuk: 3.8, other: 4.6 };
/** Room a vehicle leaves behind the one in front. */
const TAIL = 1.6;

interface Vehicle { id: string; kind: VehicleKind; mesh: Mesh; by: KodaAvatarId; s: number; way: 1 | -1; half: number; width: number; speed: number; pace: number; bus?: ReturnType<typeof cityBus> }
export type CityBus = Vehicle & { bus: NonNullable<Vehicle["bus"]> };

/** Everything that drives: cars both ways and the buses, along the City's streets. They stop at red, for people and behind each other. */
export function cityVehicles(kit: Pick<CityKit, "three" | "root" | "motion">, traffic: CityTraffic, signals: CrossingSignals, crowd: Crowd) {
  const { three, root, motion } = kit;
  const { loop, position, bus: line } = traffic;
  const list: Vehicle[] = [];
  const place = (v: Vehicle) => {
    const at = position(v.s, v.way);
    v.mesh.position.set(at.x, 0, at.z);
    v.mesh.rotation.y = at.yaw;
  };
  const add = (kind: VehicleKind, color: string, by: KodaAvatarId, s: number, way: 1 | -1, bus?: Vehicle["bus"]) => {
    const { half, width } = VEHICLES[kind];
    /* Parked for good with less motion: never on a crossing. */
    while (!bus && signals.covers({ s, half: half + 1 })) s += 1;
    const v: Vehicle = { id: `${kind}-${list.length}`, kind, mesh: buildVehicle(three, kind, color), by, s, way, half, width, speed: (kind === "bus" || kind === "tuktuk" ? SPEED[kind] : SPEED.other) * (1 + (list.length % 3) * 0.08), pace: 1, bus };
    v.mesh.name = kind === "bus" ? "city-bus" : "city-car";
    root.add(v.mesh);
    place(v);
    list.push(v);
    crowd.add({ id: v.id, at: () => ({ x: v.mesh.position.x, z: v.mesh.position.z }), radius: width / 2 + 0.3 });
  };
  if (line) for (let i = 0; i < BUSES; i++) {
    const bus = cityBus(line, Math.floor((i * line.stops.length) / BUSES));
    add("bus", BUS_PAINT, BUS_DRIVER, bus.s, 1, bus);
  }
  DRIVERS.forEach(({ kind, color, way, by }, i) => add(kind, color, by, ((i + 0.5) / DRIVERS.length) * loop.length, way));

  /* Everybody takes their seat, one character after another so the street never stutters. */
  const gone = new AbortController();
  const takeSeats = async () => {
    const seats = list.flatMap((v, n) => seatsOf(v.kind).slice(0, lowMemoryDevice() ? 1 : undefined).map((seat, i) =>
      ({ v, seat, who: i ? PASSENGERS[(n + i) % PASSENGERS.length] : v.by, doing: i ? "ride" : "drive" } as const)));
    const places = new Map<string, typeof seats>();
    for (const s of seats) places.set(`${s.who} ${s.doing}`, [...(places.get(`${s.who} ${s.doing}`) ?? []), s]);
    for (const [first, ...rest] of places.values()) {
      const rider = await createRider(three, first.who, first.doing, gone.signal).catch(() => null);
      if (gone.signal.aborted) return;
      if (!rider) continue;
      for (const { v, seat: [x, y, z, size] } of [first, ...rest]) {
        const one = rider.clone();
        one.position.set(x, y, z);
        one.scale.setScalar(size);
        v.mesh.add(one);
      }
    }
  };
  void takeSeats();

  const ids = new Set(list.map((v) => v.id));
  /** Someone in front of it in its own lane. */
  const queued = (v: Vehicle) => list.some((o) => o !== v && o.way === v.way && loop.wrap(v.way * (o.s - v.s)) < v.half + o.half + TAIL);

  return {
    all: list as readonly Vehicle[],
    buses: list.filter((v): v is CityBus => Boolean(v.bus)),
    dispose: () => gone.abort(),
    driving: (): readonly Vehicle[] => (motion ? list : []),
    update(dt: number) {
      if (!motion) return;
      for (const v of list) {
        const { x, z, yaw } = position(v.s, v.way);
        const stop = queued(v) || crowd.blocked(v.id, { x, z }, { x: Math.sin(yaw), z: Math.cos(yaw) }, v.half + vehicleLookAhead, (id) => !ids.has(id));
        /* Quick to brake, slow to pull away. */
        v.pace += ((stop ? 0 : 1) - v.pace) * Math.min(1, dt * (stop ? 7 : 1.8));
        const metres = signals.advance(v, v.way, v.speed * v.pace * dt);
        /* Held at a red light: it pulls away gently afterwards too. */
        if (metres < v.speed * v.pace * dt * 0.5) v.pace = Math.min(v.pace, 0.3);
        v.s = v.bus ? v.bus.advance(dt, v.s + metres) : v.s + v.way * metres;
        place(v);
      }
    },
  };
}
