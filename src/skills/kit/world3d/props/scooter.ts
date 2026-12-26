import type { BufferGeometry, Group, Mesh, MeshStandardMaterial, Object3D, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { plush } from "../avatar/plush";
import cuteGoods from "../../../../../server/app/cute_goods.json";
import { bake, coarsen } from "../bake";

/** How high the deck stands: Koda's shoes are this far off the ground. */
export const SCOOTER_DECK = 0.17;
const WHEEL = 0.16;
const BACK = -0.62, FRONT = 0.6;
/** A handlebar: where the middle of a grip is, from the scooter's own middle. Set to its rider, like a real one. */
export interface Handlebar { x: number; y: number; z: number }
const USUAL: Handlebar = { x: 0.35, y: 1.01, z: 0.43 };
/** The kickstand's pivot, on Koda's side as Koda walks beside it. */
const PROP = { x: -0.19, y: SCOOTER_DECK - 0.06, z: -0.02 } as const;
/** How far the scooter leans on its kickstand. */
const LEAN = 0.07;
const TYRE = "#27272f", STEEL = "#c9d1de", GRIP = "#2f3040", RUBBER = "#3b3c4d";

/** Where a scooter stands, and which way it points. */
export interface ParkingPlace { x: number; z: number; yaw: number }

export interface Scooter {
  root: Group;
  /** Under Koda, going `speed`. `turn`: how hard it steers, -1..1. */
  ride(at: { x: number; y: number; z: number; yaw: number }, speed: number, turn: number, dt: number): void;
  /** Beside Koda, held by the handlebar: it goes where Koda walks it. */
  lead(to: ParkingPlace, dt: number): void;
  /** Hands off for a moment: it stays just where it is. */
  hold(): void;
  /** Nobody rides it: it rolls into this place, or else stands on its own beside the way. */
  park(place?: ParkingPlace | null): void;
  /** The kickstand, down or folded away. */
  prop(down: boolean): void;
  /** Set the handlebar for its rider: the paws' place, and how far forward of the middle the rider stands. */
  fit(bar: Handlebar, stance: number): void;
  readonly bar: Handlebar;
  readonly stance: number;
  /** Where a grip is now (side -1 or 1), in the place's own measures. */
  grip(side: number, out: Vector3): Vector3;
  /** What hangs on the handlebar turns with it. */
  readonly front: Group;
  /** Where it is now. */
  at(): ParkingPlace;
  /** Standing here, waiting to be ridden. */
  stand(place: ParkingPlace): void;
  /** Where it stands (or is rolling to); null while ridden or put away. */
  standing(): ParkingPlace | null;
  /** Taken out (true) or put away: it pops in and out. */
  show(on: boolean, dt: number, still?: boolean): void;
  /** Evening: the lamp is lit and shines on the way ahead. */
  light(on: boolean): void;
}

/** What every part is made with. */
function workshop(three: typeof import("three"), tone: string) {
  const { CylinderGeometry, Mesh: MeshOf, MeshStandardMaterial: Material, Vector3: Point } = three;
  const dark = `#${new three.Color(tone).multiplyScalar(0.62).getHexString()}`;
  const add = (to: Object3D, geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
    const mesh = new MeshOf(geometry, new Material({ color }));
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };
  /** A round tube from one point to another. */
  const tube = (to: Object3D, color: string, r: number, a: [number, number, number], b: [number, number, number], end = r) => {
    const from = new Point(...a), till = new Point(...b);
    const mesh = add(to, new CylinderGeometry(end, r, from.distanceTo(till), 14), color);
    mesh.position.lerpVectors(from, till, 0.5);
    mesh.quaternion.setFromUnitVectors(new Point(0, 1, 0), till.sub(from).normalize());
    return mesh;
  };
  return { dark, add, tube };
}

/** One mesh with a soft shine. */
const finish = (form: Object3D) => {
  const mesh = bake(form);
  (mesh.material as MeshStandardMaterial).roughness = 0.42;
  return mesh;
};

/** The parts of a kick scooter in `tone` that never change, each one mesh: the board, the kickstand and one wheel. */
function parts(three: typeof import("three"), tone: string) {
  const { CylinderGeometry, Group: GroupOf, SphereGeometry, TorusGeometry } = three;
  const { dark, add, tube } = workshop(three, tone);
  const board = new GroupOf();
  add(board, new RoundedBoxGeometry(0.42, 0.055, 0.86, 4, 0.026), tone, 0, SCOOTER_DECK - 0.03, -0.02);
  add(board, new RoundedBoxGeometry(0.35, 0.02, 0.74, 2, 0.01), GRIP, 0, SCOOTER_DECK - 0.004, -0.02);
  for (const z of [-0.26, 0.2]) add(board, new RoundedBoxGeometry(0.25, 0.008, 0.035, 1, 0.003), "#f8fafc", 0, SCOOTER_DECK + 0.006, z);
  /* The neck: from under the board up to the steering tube. */
  tube(board, dark, 0.05, [0, SCOOTER_DECK - 0.04, 0.34], [0, 0.36, FRONT - 0.05], 0.043);
  tube(board, tone, 0.06, [0, 0.28, FRONT + 0.004], [0, 0.48, FRONT - 0.018]);
  /* Two stays hold the back wheel; the mudguard over it is the brake. */
  for (const s of [-1, 1]) add(board, new RoundedBoxGeometry(0.025, 0.05, 0.3, 1, 0.01), dark, s * 0.085, WHEEL - 0.01, BACK + 0.1);
  add(board, new CylinderGeometry(0.022, 0.022, 0.2, 10), STEEL, 0, WHEEL, BACK).rotation.z = Math.PI / 2;
  const guard = add(board, new TorusGeometry(WHEEL + 0.035, 0.05, 6, 18, Math.PI * 0.62), dark, 0, WHEEL, BACK);
  guard.rotation.set(0, -Math.PI / 2, 0);
  guard.rotateZ(Math.PI * 0.27);
  guard.scale.set(1, 1, 1.1);
  add(board, new SphereGeometry(0.03, 10, 8), "#ef4444", 0, WHEEL + 0.09, BACK - 0.2);
  /* The kickstand, folded back along the side. */
  const prop = new GroupOf();
  tube(prop, STEEL, 0.017, [0, 0, 0], [0, 0, -0.17]);
  add(prop, new SphereGeometry(0.028, 10, 8), RUBBER, 0, 0, -0.17);
  const wheel = new GroupOf();
  const round = (geometry: BufferGeometry, color: string) => (add(wheel, geometry, color).rotation.y = Math.PI / 2);
  round(new TorusGeometry(WHEEL - 0.036, 0.036, 12, 28), TYRE);
  round(new TorusGeometry(WHEEL - 0.066, 0.016, 8, 24), tone);
  add(wheel, new CylinderGeometry(0.036, 0.036, 0.085, 14), STEEL).rotation.z = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    tube(wheel, "#eef1f7", 0.012, [0, Math.cos(a) * 0.02, Math.sin(a) * 0.02], [0, Math.cos(a) * 0.095, Math.sin(a) * 0.095]);
  }
  return { board: finish(board), prop: finish(prop), wheel: finish(wheel) };
}

/** What turns with the handlebar, one mesh: the fork, the stem and the bar, as high and wide as its rider needs. */
function steering(three: typeof import("three"), tone: string, { x, y, z: ahead }: Handlebar) {
  const { CapsuleGeometry, CylinderGeometry, Group: GroupOf, SphereGeometry, TorusGeometry } = three;
  const { dark, add, tube } = workshop(three, tone);
  const z = ahead - FRONT;
  const front = new GroupOf();
  for (const s of [-1, 1]) tube(front, STEEL, 0.02, [s * 0.075, WHEEL, 0], [s * 0.06, 0.34, -0.012]);
  add(front, new RoundedBoxGeometry(0.19, 0.05, 0.08, 2, 0.02), tone, 0, 0.34, -0.012);
  tube(front, STEEL, 0.036, [0, 0.34, -0.012], [0, 0.76, -0.112]);
  tube(front, STEEL, 0.028, [0, 0.72, -0.103], [0, y, z]);
  add(front, new RoundedBoxGeometry(0.1, 0.09, 0.1, 3, 0.03), tone, 0, 0.74, -0.108);
  tube(front, STEEL, 0.026, [-x - 0.05, y, z], [x + 0.05, y, z]);
  add(front, new RoundedBoxGeometry(0.11, 0.08, 0.09, 3, 0.03), tone, 0, y, z);
  for (const s of [-1, 1]) {
    const grip = add(front, new CapsuleGeometry(0.043, 0.2, 4, 12), RUBBER, s * x, y, z);
    grip.rotation.z = Math.PI / 2;
    add(front, new CylinderGeometry(0.052, 0.052, 0.02, 14), tone, s * (x - 0.13), y, z).rotation.z = Math.PI / 2;
  }
  /* The bell by the left thumb, the lamp in the middle. */
  const bell = add(front, new SphereGeometry(0.05, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), STEEL, -0.15, y + 0.03, z);
  bell.scale.y = 0.85;
  add(front, new SphereGeometry(0.014, 8, 6), dark, -0.15, y + 0.078, z);
  add(front, new CylinderGeometry(0.058, 0.04, 0.08, 16), dark, 0, y - 0.1, z + 0.07).rotation.x = Math.PI / 2;
  // The ride API carries the paint colour through riding, parking and previews.
  const edition = cuteGoods.find(item => item.kind === "ride" && item.value === tone.toLowerCase());
  if (edition) {
    const mascot = plush(edition.id.split("-")[1], tone);
    mascot.position.set(0, 0.589, 0.045);
    mascot.scale.setScalar(0.351);
    front.add(mascot);
  }
  /* A small mudguard. */
  const flap = add(front, new TorusGeometry(WHEEL + 0.032, 0.042, 6, 14, Math.PI * 0.42), dark, 0, WHEEL, 0);
  flap.rotation.set(0, -Math.PI / 2, 0);
  flap.rotateZ(Math.PI * 0.4);
  return finish(front);
}

/** Put together: the board, the turning front, and both wheels in their places. */
function assemble(three: typeof import("three"), tone: string) {
  const made = parts(three, tone);
  const root = new three.Group();
  root.name = "scooter";
  const front = new three.Group();
  front.position.z = FRONT;
  const steer = steering(three, tone, USUAL);
  front.add(steer);
  const prop = new three.Group();
  prop.position.set(PROP.x, PROP.y, PROP.z);
  prop.add(made.prop);
  root.add(made.board, prop, front);
  const wheels: Mesh[] = [made.wheel, made.wheel.clone()];
  wheels[0].position.set(0, WHEEL, BACK);
  wheels[1].position.set(0, WHEEL, 0);
  root.add(wheels[0]);
  front.add(wheels[1]);
  return { root, front, wheels, steer, prop };
}

/** The kickstand turned out by `by`, 0 folded … 1 down. */
const turnProp = (prop: Object3D, by: number) => void prop.rotation.set(-0.72 * by, 0.55 * by, 0);

/** The scooter on its own, to look at in a shop: `size` across, its middle at the origin. */
export function buildScooterPiece(three: typeof import("three"), tone: string, size: number): Group {
  const { root, front } = assemble(three, tone);
  front.rotation.y = -0.22;
  const box = new three.Box3().setFromObject(root);
  const span = box.getSize(new three.Vector3());
  const middle = box.getCenter(new three.Vector3());
  root.position.copy(middle).multiplyScalar(-1);
  const piece = new three.Group();
  const fit = new three.Group();
  fit.scale.setScalar(size / Math.max(span.y, span.z));
  fit.add(root);
  piece.add(fit);
  return piece;
}

/** A scooter left standing, as one shape: a row of them costs a phone little. */
export function buildParkedScooter(three: typeof import("three"), tone: string): Mesh {
  const { root, front, wheels, prop } = assemble(three, tone);
  front.rotation.y = 0.3;
  root.rotation.z = LEAN;
  turnProp(prop, 1);
  root.updateMatrixWorld(true);
  const made: BufferGeometry[] = [];
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (mesh.isMesh) made.push(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
  });
  /* Seen from across the street: small corners are joined. */
  const whole = mergeGeometries(made)!;
  const mesh = new three.Mesh(coarsen(whole, 0.035), wheels[0].material);
  whole.dispose();
  made.forEach((g) => g.dispose());
  mesh.castShadow = true;
  return mesh;
}

/** A kick scooter for any place Koda gets about in. `tone` is its colour. */
export function buildScooter(three: typeof import("three"), tone = "#7c3aed"): Scooter {
  const { root, front, wheels, steer: first, prop } = assemble(three, tone);
  let bar: Handlebar = USUAL, stance = 0.09, steerMesh = first;
  const lamp = new three.Mesh(new three.SphereGeometry(0.05, 14, 10), new three.MeshStandardMaterial({ color: "#f8fafc", emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.3 }));
  const setLamp = () => void lamp.position.set(0, bar.y - 0.1, bar.z - FRONT + 0.105);
  setLamp();
  lamp.scale.z = 0.45;
  /* Its light on the way ahead: a soft pool, no real lamp to pay for on a phone. */
  const pool = new three.Mesh(new three.CircleGeometry(1, 28), new three.MeshBasicMaterial({ color: "#fff7ed", transparent: true, opacity: 0.32, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(0.75, 1.35, 1);
  pool.position.set(0, 0.035, 1.75);
  pool.visible = false;
  front.add(lamp, pool);

  /** Not in the world until it stands or rides somewhere. */
  let placed = false;
  let size = 0, turnNow = 0, parked = true;
  /** In Koda's hand, or let go of just now: it has not been put anywhere yet. */
  let held = false;
  /** Rolling to where it will stand. */
  let goal: ParkingPlace | null = null;
  /** The kickstand, and how far down it is. */
  let propDown = false, propBy = 0;
  root.visible = false;
  root.scale.setScalar(0.001);
  const at = (): ParkingPlace => ({ x: root.position.x, z: root.position.z, yaw: root.rotation.y });
  const toward = (now: number, want: number) => Math.atan2(Math.sin(want - now), Math.cos(want - now));
  const roll = (far: number) => wheels.forEach((w) => void (w.rotation.x += far / WHEEL));
  /** Part of the way to a place; the wheels turn with it. */
  const moveTo = (to: ParkingPlace, k: number) => {
    const x = (to.x - root.position.x) * k, z = (to.z - root.position.z) * k, yaw = root.rotation.y;
    root.position.x += x;
    root.position.z += z;
    root.rotation.y = yaw + toward(yaw, to.yaw) * k;
    roll(x * Math.sin(yaw) + z * Math.cos(yaw));
  };
  return {
    root,
    front,
    at,
    get bar() { return bar; },
    get stance() { return stance; },
    fit(next, stand) {
      stance = stand;
      if (Math.hypot(next.x - bar.x, next.y - bar.y, next.z - bar.z) < 0.005) return;
      bar = next;
      const made = steering(three, tone, bar);
      front.remove(steerMesh);
      steerMesh.geometry.dispose();
      (steerMesh.material as MeshStandardMaterial).dispose();
      front.add((steerMesh = made));
      setLamp();
    },
    grip(side, out) {
      front.updateWorldMatrix(true, false);
      out.set(side * bar.x, bar.y, bar.z - FRONT).applyMatrix4(front.matrixWorld);
      return root.parent ? root.parent.worldToLocal(out) : out;
    },
    ride(on, speed, turn, dt) {
      placed = true;
      parked = held = propDown = false;
      goal = null;
      turnNow += (turn - turnNow) * Math.min(1, dt * 6);
      root.position.set(on.x - Math.sin(on.yaw) * stance, on.y, on.z - Math.cos(on.yaw) * stance);
      root.rotation.set(0, on.yaw, -turnNow * 0.12);
      front.rotation.y = turnNow * 0.24;
      roll(speed * dt);
    },
    hold() {
      parked = held = true;
      goal = null;
      turnNow = 0;
    },
    lead(to, dt) {
      parked = held = true;
      goal = null;
      moveTo(to, 1 - Math.exp(-dt * 14));
    },
    park(place) {
      if (parked && !held) return;
      const under = !parked;
      parked = true;
      held = false;
      propDown = true;
      turnNow = 0;
      if (place) goal = place;
      /* From under Koda one step to the side; let go of on the way, it stays there. */
      else if (under) {
        const { x, z, yaw } = at();
        goal = { x: x + Math.cos(yaw) * 0.85, z: z - Math.sin(yaw) * 0.85, yaw };
      }
    },
    stand(place) {
      placed = parked = propDown = true;
      held = false;
      propBy = 1;
      goal = null;
      turnNow = 0;
      root.position.set(place.x, 0, place.z);
      root.rotation.set(0, place.yaw, LEAN);
      front.rotation.y = 0.3;
    },
    standing: () => (parked && size > 0.5 ? goal ?? at() : null),
    prop: (down) => void (propDown = down),
    show(out, dt, still = false) {
      const on = out && placed;
      size = still ? Number(on) : size + ((on ? 1 : 0) - size) * Math.min(1, dt * 11);
      if (!on && size < 0.02) size = 0;
      root.visible = size > 0;
      root.scale.setScalar(Math.max(0.001, size));
      const ease = still ? 1 : 1 - Math.exp(-dt * 10);
      propBy += (Number(propDown) - propBy) * ease;
      turnProp(prop, propBy);
      if (!parked) return;
      root.position.y += (0 - root.position.y) * ease;
      root.rotation.z += (LEAN * propBy - root.rotation.z) * ease;
      front.rotation.y += ((propDown ? 0.3 : 0) - front.rotation.y) * ease;
      if (goal) moveTo(goal, still ? 1 : 1 - Math.exp(-dt * 5));
    },
    light(on) {
      lamp.material.emissiveIntensity = on ? 1.6 : 0;
      pool.visible = on;
    },
  };
}
