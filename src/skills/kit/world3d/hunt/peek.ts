import type { Box3, Camera, Mesh, Object3D, Vector3 } from "three";
import type { Nook } from "./types";

type Three = typeof import("three");
type Peek = Pick<Nook, "edge" | "way">;

/** How far behind a low plant a thing stands when it shows most. */
const BEHIND = 0.9;
const TURN: Record<Nook["way"], number> = { up: 0.15, behind: 0.15, left: -0.95, right: 0.95 };

/** The size of a thing as it stands in a nook. */
export function sizeIn(three: Three, thing: Object3D, way: Nook["way"]): Vector3 {
  thing.rotation.set(0, TURN[way], 0);
  thing.updateMatrixWorld(true);
  return new three.Box3().setFromObject(thing).getSize(new three.Vector3());
}

export const fitsIn = (size: { x: number; y: number; z: number }, room: Nook["room"] = {}): boolean =>
  size.x <= (room.w ?? Infinity) && size.y <= (room.h ?? Infinity) && size.z <= (room.d ?? Infinity);

/** Stands a thing in a nook with `show` (0 to 1) of it past the edge. Its parent must sit at the origin. */
export function standIn(three: Three, thing: Object3D, { edge, way }: Peek, show: number): void {
  thing.position.set(0, 0, 0);
  const size = sizeIn(three, thing, way);
  const box = new three.Box3().setFromObject(thing);
  const midX = (box.min.x + box.max.x) / 2;
  const midZ = (box.min.z + box.max.z) / 2;
  if (way === "up") thing.position.set(edge.x - midX, Math.max(0, edge.y - size.y * (1 - show)), edge.z - midZ);
  else if (way === "behind") thing.position.set(edge.x - midX, edge.y, edge.z - box.max.z - show * BEHIND);
  else if (way === "left") thing.position.set(edge.x - size.x * show - box.min.x, edge.y, edge.z);
  else thing.position.set(edge.x + size.x * show - box.max.x, edge.y, edge.z);
  thing.updateMatrixWorld(true);
}

const GRID = 14;
/** A little past the edge is still the edge: rims are round. */
const SLACK = 0.14;

/** A box as the camera sees it: its bounds on the screen, and how near it comes. */
function onScreen(three: Three, camera: Camera, box: Box3) {
  const corners = [box.min.x, box.max.x].flatMap((x) => [box.min.y, box.max.y].flatMap((y) => [box.min.z, box.max.z].map((z) => new three.Vector3(x, y, z))));
  const near = Math.min(...corners.map((c) => c.distanceTo(camera.position)));
  const far = Math.max(...corners.map((c) => c.distanceTo(camera.position)));
  const flat = corners.map((c) => c.project(camera));
  const [xs, ys] = [flat.map((c) => c.x), flat.map((c) => c.y)];
  return { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys), near, far };
}

/** Every solid mesh of a place with its box, so each measurement only tries what can be in the way. */
export function solidsOf(three: Three, root: Object3D): { mesh: Object3D; box: Box3 }[] {
  root.updateMatrixWorld(true);
  const solids: { mesh: Object3D; box: Box3 }[] = [];
  root.traverse((mesh) => {
    if ((mesh as Mesh).isMesh && !isClear(mesh)) solids.push({ mesh, box: new three.Box3().setFromObject(mesh) });
  });
  return solids;
}

/**
 * How much of a thing the child can see from the camera (0 to 1), and whether
 * any of it pokes through what it hides in. Casts a grid of rays with and
 * without the place in front. For the fairness test, not for the game.
 */
export function measurePeek(three: Three, camera: Camera, solids: ReturnType<typeof solidsOf>, thing: Object3D, nook: Peek): { share: number; pokes: boolean } {
  const { left, right, low, high, far } = onScreen(three, camera, new three.Box3().setFromObject(thing));
  const inFront = solids
    .filter(({ box }) => {
      // A box the camera looks out of (the ground) cannot be placed on the screen: keep it.
      const seen = onScreen(three, camera, box);
      const big = box.max.z > camera.position.z;
      return big || (seen.left < right && seen.right > left && seen.low < high && seen.high > low && box.distanceToPoint(camera.position) < far);
    })
    .map(({ mesh }) => mesh);
  const ray = new three.Raycaster();
  let whole = 0;
  let seen = 0;
  let pokes = 0;
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const at = new three.Vector2(left + ((i + 0.5) / GRID) * (right - left), low + ((j + 0.5) / GRID) * (high - low));
      ray.setFromCamera(at, camera);
      const own = ray.intersectObject(thing, true)[0];
      if (!own) continue;
      whole++;
      const offScreen = Math.abs(at.x) > 1 || Math.abs(at.y) > 1;
      if (offScreen || ray.intersectObjects(inFront, false).some((hit) => hit.distance < own.distance - 1e-4)) continue;
      seen++;
      const { edge, way } = nook;
      if (way === "up" && own.point.y < edge.y - SLACK) pokes++;
      if (way === "left" && own.point.x > edge.x + SLACK * 2) pokes++;
      if (way === "right" && own.point.x < edge.x - SLACK * 2) pokes++;
    }
  }
  return { share: whole ? seen / whole : 0, pokes: pokes > 1 };
}

/** Sunbeams and water rings are seen through. */
function isClear(object: Object3D): boolean {
  const material = (object as Mesh).material;
  return Array.isArray(material) ? material.every((m) => m.transparent) : Boolean(material?.transparent);
}
