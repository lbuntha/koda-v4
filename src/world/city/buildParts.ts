import type { InstancedMesh, Object3D } from "three";
import type { CityKit } from "./cityKit";

type Turn = { rx?: number; ry?: number; rz?: number };
type Shape = "box" | "tube" | "cone" | "ball" | "hip";

/**
 * Bricks for one building. Every brick of a shape is drawn in one go, so a
 * building with two hundred windows costs a phone the same as five boxes.
 * Sizes are full widths; `y` is the middle of the brick.
 */
export function buildParts({ three, mat }: Pick<CityKit, "three" | "mat">, parent: Object3D) {
  const parts = new Map<string, { shape: Shape; glow: string; list: { color: string; matrix: import("three").Matrix4 }[] }>();
  const spot = new three.Object3D();
  const put = (shape: Shape, color: string, x: number, y: number, z: number, w: number, h: number, d: number, turn: Turn = {}, glow = false) => {
    const key = `${shape}|${glow ? color : ""}`;
    let bin = parts.get(key);
    if (!bin) parts.set(key, (bin = { shape, glow: glow ? color : "", list: [] }));
    spot.position.set(x, y, z);
    spot.rotation.set(turn.rx ?? 0, turn.ry ?? 0, turn.rz ?? 0);
    spot.scale.set(w, h, d);
    spot.updateMatrix();
    bin.list.push({ color, matrix: spot.matrix.clone() });
  };
  const brick = (shape: Shape) => (color: string, x: number, y: number, z: number, w: number, h: number, d: number, turn?: Turn) => put(shape, color, x, y, z, w, h, d, turn);
  const geometry = {
    box: () => new three.BoxGeometry(),
    tube: () => new three.CylinderGeometry(0.5, 0.5, 1, 18),
    cone: () => new three.ConeGeometry(0.5, 1, 14),
    ball: () => new three.SphereGeometry(0.5, 14, 10),
    /** A four-sided roof. */
    hip: () => new three.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4),
  };
  return {
    box: brick("box"), tube: brick("tube"), cone: brick("cone"), ball: brick("ball"), hip: brick("hip"),
    /** A brick that shines at night. */
    light: (color: string, x: number, y: number, z: number, w: number, h: number, d: number, shape: Shape = "box") => put(shape, color, x, y, z, w, h, d, {}, true),
    /** Everything is placed: draw it. */
    done() {
      const tint = new three.Color();
      return Array.from(parts.values(), ({ shape, glow, list }): InstancedMesh => {
        const mesh = new three.InstancedMesh(geometry[shape](), mat(glow || "#ffffff", Boolean(glow)), list.length);
        list.forEach(({ color, matrix }, i) => {
          mesh.setMatrixAt(i, matrix);
          if (!glow) mesh.setColorAt(i, tint.set(color));
        });
        mesh.castShadow = !glow;
        mesh.receiveShadow = true;
        mesh.name = "building";
        parent.add(mesh);
        return mesh;
      });
    },
  };
}
export type Parts = ReturnType<typeof buildParts>;
