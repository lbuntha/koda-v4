import type { BufferGeometry, Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { ArmAim } from "../avatar/rig";
import { bake, coarsen } from "../bake";

/** How high the deck stands: Koda's shoes are this far off the ground. */
export const SCOOTER_DECK = 0.17;
/** Both paws on the handlebar. */
export const SCOOTER_ARMS: readonly ArmAim[] = [{ x: -1.35, z: 0 }, { x: -1.35, z: 0 }];
const WHEEL = 0.16;
const BACK = -0.62, FRONT = 0.6;
/** Where Koda's paws reach. */
const BAR = { y: 1.01, z: -0.17 };
/** Koda stands this far forward of the middle. */
const STANCE = 0.07;
const TYRE = "#27272f", STEEL = "#c9d1de", GRIP = "#2f3040", RUBBER = "#3b3c4d";

/** Where a scooter stands, and which way it points. */
export interface ParkingPlace { x: number; z: number; yaw: number }

export interface Scooter {
  root: Group;
  /** Under Koda, going `speed`. `turn`: how hard it steers, -1..1. */
  ride(at: { x: number; y: number; z: number; yaw: number }, speed: number, turn: number, dt: number): void;
  /** Koda stepped off: it rolls into this place, or else stands on its own beside the way. */
  park(place?: ParkingPlace | null): void;
  /** Standing here, waiting to be ridden. */
  stand(place: ParkingPlace): void;
  /** Where it stands (or is rolling to); null while ridden or put away. */
  standing(): ParkingPlace | null;
  /** Taken out (true) or put away: it pops in and out. */
  show(on: boolean, dt: number, still?: boolean): void;
  /** Evening: the lamp is lit and shines on the way ahead. */
  light(on: boolean): void;
}

/** The parts of a kick scooter in `tone`, each one mesh: the board, what turns with the handlebar, and one wheel. */
function parts(three: typeof import("three"), tone: string) {
  const { CapsuleGeometry, CylinderGeometry, Group: GroupOf, Mesh: MeshOf, MeshStandardMaterial: Material, SphereGeometry, TorusGeometry, Vector3 } = three;
  const dark = `#${new three.Color(tone).multiplyScalar(0.62).getHexString()}`;
  const add = (to: Object3D, geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
    const mesh = new MeshOf(geometry, new Material({ color }));
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };
  /** A round tube from one point to another. */
  const tube = (to: Object3D, color: string, r: number, a: [number, number, number], b: [number, number, number], end = r) => {
    const from = new Vector3(...a), till = new Vector3(...b);
    const mesh = add(to, new CylinderGeometry(end, r, from.distanceTo(till), 14), color);
    mesh.position.lerpVectors(from, till, 0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), till.sub(from).normalize());
    return mesh;
  };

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
  /* The stand, folded along the side. */
  tube(board, STEEL, 0.014, [-0.2, SCOOTER_DECK - 0.07, -0.05], [-0.2, SCOOTER_DECK - 0.07, -0.3]);

  const front = new GroupOf();
  for (const s of [-1, 1]) tube(front, STEEL, 0.02, [s * 0.075, WHEEL, 0], [s * 0.06, 0.34, -0.012]);
  add(front, new RoundedBoxGeometry(0.19, 0.05, 0.08, 2, 0.02), tone, 0, 0.34, -0.012);
  tube(front, STEEL, 0.036, [0, 0.34, -0.012], [0, 0.76, -0.112]);
  tube(front, STEEL, 0.028, [0, 0.72, -0.103], [0, BAR.y, BAR.z]);
  add(front, new RoundedBoxGeometry(0.1, 0.09, 0.1, 3, 0.03), tone, 0, 0.74, -0.108);
  tube(front, STEEL, 0.026, [-0.4, BAR.y, BAR.z], [0.4, BAR.y, BAR.z]);
  add(front, new RoundedBoxGeometry(0.11, 0.08, 0.09, 3, 0.03), tone, 0, BAR.y, BAR.z);
  for (const s of [-1, 1]) {
    const grip = add(front, new CapsuleGeometry(0.043, 0.14, 4, 12), RUBBER, s * 0.35, BAR.y, BAR.z);
    grip.rotation.z = Math.PI / 2;
    add(front, new CylinderGeometry(0.052, 0.052, 0.02, 14), tone, s * 0.245, BAR.y, BAR.z).rotation.z = Math.PI / 2;
  }
  /* The bell by the left thumb, the lamp in the middle. */
  const bell = add(front, new SphereGeometry(0.05, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), STEEL, -0.15, BAR.y + 0.03, BAR.z);
  bell.scale.y = 0.85;
  add(front, new SphereGeometry(0.014, 8, 6), dark, -0.15, BAR.y + 0.078, BAR.z);
  add(front, new CylinderGeometry(0.058, 0.04, 0.08, 16), dark, 0, BAR.y - 0.1, BAR.z + 0.07).rotation.x = Math.PI / 2;
  /* A small mudguard. */
  const flap = add(front, new TorusGeometry(WHEEL + 0.032, 0.042, 6, 14, Math.PI * 0.42), dark, 0, WHEEL, 0);
  flap.rotation.set(0, -Math.PI / 2, 0);
  flap.rotateZ(Math.PI * 0.4);

  const wheel = new GroupOf();
  const round = (geometry: BufferGeometry, color: string) => (add(wheel, geometry, color).rotation.y = Math.PI / 2);
  round(new TorusGeometry(WHEEL - 0.036, 0.036, 12, 28), TYRE);
  round(new TorusGeometry(WHEEL - 0.066, 0.016, 8, 24), tone);
  add(wheel, new CylinderGeometry(0.036, 0.036, 0.085, 14), STEEL).rotation.z = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    tube(wheel, "#eef1f7", 0.012, [0, Math.cos(a) * 0.02, Math.sin(a) * 0.02], [0, Math.cos(a) * 0.095, Math.sin(a) * 0.095]);
  }
  return { board: bake(board), front: bake(front), wheel: bake(wheel) };
}

/** Put together: the board, the turning front, and both wheels in their places. */
function assemble(three: typeof import("three"), tone: string) {
  const made = parts(three, tone);
  for (const mesh of Object.values(made)) (mesh.material as MeshStandardMaterial).roughness = 0.42;
  const root = new three.Group();
  root.name = "scooter";
  const front = new three.Group();
  front.position.z = FRONT;
  front.add(made.front);
  root.add(made.board, front);
  const wheels: Mesh[] = [made.wheel, made.wheel.clone()];
  wheels[0].position.set(0, WHEEL, BACK);
  wheels[1].position.set(0, WHEEL, 0);
  root.add(wheels[0]);
  front.add(wheels[1]);
  return { root, front, wheels };
}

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
  const { root, front, wheels } = assemble(three, tone);
  front.rotation.y = 0.35;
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
  const { root, front, wheels } = assemble(three, tone);
  const lamp = new three.Mesh(new three.SphereGeometry(0.05, 14, 10), new three.MeshStandardMaterial({ color: "#f8fafc", emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.3 }));
  lamp.position.set(0, BAR.y - 0.1, BAR.z + 0.105);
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
  let size = 0, steer = 0, parked = true;
  /** Rolling to where it will stand. */
  let goal: ParkingPlace | null = null;
  root.visible = false;
  root.scale.setScalar(0.001);
  return {
    root,
    ride(at, speed, turn, dt) {
      placed = true;
      parked = false;
      goal = null;
      steer += (turn - steer) * Math.min(1, dt * 8);
      root.position.set(at.x - Math.sin(at.yaw) * STANCE, at.y, at.z - Math.cos(at.yaw) * STANCE);
      root.rotation.set(0, at.yaw, -steer * 0.12);
      front.rotation.y = steer * 0.4;
      for (const w of wheels) w.rotation.x += (speed * dt) / WHEEL;
    },
    park(place) {
      if (parked) return;
      parked = true;
      steer = 0;
      if (place) return void (goal = place);
      /* One step to the side, on its stand. */
      const yaw = root.rotation.y;
      root.position.x += Math.cos(yaw) * 0.85;
      root.position.z -= Math.sin(yaw) * 0.85;
      root.rotation.z = 0.12;
      front.rotation.y = 0.5;
    },
    stand(place) {
      placed = true;
      parked = true;
      goal = null;
      steer = 0;
      root.position.set(place.x, 0, place.z);
      root.rotation.set(0, place.yaw, 0);
      front.rotation.y = 0.35;
    },
    standing: () => (parked && size > 0.5 ? goal ?? { x: root.position.x, z: root.position.z, yaw: root.rotation.y } : null),
    show(out, dt, still = false) {
      const on = out && placed;
      size = still ? Number(on) : size + ((on ? 1 : 0) - size) * Math.min(1, dt * 11);
      if (!on && size < 0.02) size = 0;
      root.visible = size > 0;
      root.scale.setScalar(Math.max(0.001, size));
      if (!goal) return;
      const k = still ? 1 : Math.min(1, dt * 5);
      const x = (goal.x - root.position.x) * k, z = (goal.z - root.position.z) * k;
      root.position.x += x;
      root.position.z += z;
      root.rotation.set(0, root.rotation.y + Math.atan2(Math.sin(goal.yaw - root.rotation.y), Math.cos(goal.yaw - root.rotation.y)) * k, 0);
      front.rotation.y += (0.35 - front.rotation.y) * k;
      for (const w of wheels) w.rotation.x += Math.hypot(x, z) / WHEEL;
    },
    light(on) {
      lamp.material.emissiveIntensity = on ? 1.6 : 0;
      pool.visible = on;
    },
  };
}
