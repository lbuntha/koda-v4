import type { Object3D } from "three";

/**
 * The room's structure while things are being moved: faint tiles over the
 * floor, so a child sees the room has a shape and the places sit in it. Shown
 * only while arranging. Any place with a floor (a room, a shop, a city plot).
 */
export interface FloorGrid {
  show(on: boolean): void;
  dispose(): void;
}

export function createFloorGrid(three: typeof import("three"), parent: Object3D, floor: { left: number; right: number; back: number; front: number }, cell = 0.6, color = "#a78bfa"): FloorGrid {
  const points: import("three").Vector3[] = [];
  for (let x = floor.left; x <= floor.right + 1e-6; x += cell) points.push(new three.Vector3(x, 0.012, floor.back), new three.Vector3(x, 0.012, floor.front));
  for (let z = floor.back; z <= floor.front + 1e-6; z += cell) points.push(new three.Vector3(floor.left, 0.012, z), new three.Vector3(floor.right, 0.012, z));
  const geometry = new three.BufferGeometry().setFromPoints(points);
  const material = new three.LineBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false });
  const lines = new three.LineSegments(geometry, material);
  lines.visible = false;
  parent.add(lines);
  return {
    show: (on) => void (lines.visible = on),
    dispose() {
      lines.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
