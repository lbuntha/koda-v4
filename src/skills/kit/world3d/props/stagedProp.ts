import type { Material, Object3D } from "three";

export type Contour = [number, number][];
export interface PropStage {
  /** Closed silhouette in the prop's local XY plane. */
  contour: Contour;
  z: number;
  /** Pieces stay visible after their stage unlocks. */
  piece?: Object3D;
}

/** Reusable for an expanding model, a collection of pieces, or both.
 * One instanced outline per stage, at most one visible. No frame loop. */
export function stagedProp(
  three: typeof import("three"), root: Object3D, stages: readonly PropStage[],
  colors: { next: Material; pending: Material }, resize?: (stage: number) => void,
) {
  const dot = new three.SphereGeometry(.038, 6, 5);
  const outlines = stages.map(({ contour, z }) => {
    const path = new three.CatmullRomCurve3(contour.map(([x,y]) => new three.Vector3(x,y,z)), true);
    const count = Math.ceil(path.getLength() / .15);
    const dots = new three.InstancedMesh(dot, colors.next, count);
    dots.name = "next-stage";
    for (let i = 0; i < count; i++) {
      dots.setMatrixAt(i, new three.Matrix4().setPosition(path.getPointAt(i / count)));
    }
    root.add(dots);
    return dots;
  });
  function show(stage: number, pending: boolean) {
    const index = Math.max(0, Math.min(stages.length, Math.trunc(stage)));
    resize?.(index);
    stages.forEach(({ piece }, i) => {
      if (piece) piece.visible = i < index;
      outlines[i].visible = i === index;
      outlines[i].material = pending ? colors.pending : colors.next;
    });
  }
  show(0, false);
  return { show, base: root.getWorldPosition(new three.Vector3()), count: stages.length };
}
