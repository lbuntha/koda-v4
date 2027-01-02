import type { BufferGeometry, Mesh, MeshStandardMaterial, Object3D } from "three";

type Three = typeof import("three");

/** Only plain painted shapes join; glass, water, two-sided and instanced ones stay as they are. */
function plain(three: Three, node: Object3D): node is Mesh<BufferGeometry, MeshStandardMaterial> {
  const mesh = node as Mesh;
  const material = mesh.material as MeshStandardMaterial;
  return mesh.isMesh && !(mesh as { isInstancedMesh?: boolean }).isInstancedMesh && mesh.visible && !mesh.children.length && !Array.isArray(material)
    && material.isMeshStandardMaterial && !material.transparent && !material.map && !material.vertexColors && material.side === three.FrontSide;
}

/**
 * Join the still shapes under `root` into a few meshes with their colours
 * painted on, so a phone draws a place in dozens of steps, not hundreds. Looks
 * the same. Anything in `keep` stays its own object, with all it holds.
 */
export function mergeStill(three: Three, root: Object3D, keep: ReadonlySet<Object3D> = new Set()): void {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  const groups = new Map<string, Mesh<BufferGeometry, MeshStandardMaterial>[]>();
  const walk = (node: Object3D) => {
    for (const child of node.children) {
      if (keep.has(child) || !child.visible) continue;
      if (plain(three, child)) {
        const { roughness, flatShading } = child.material;
        const key = [roughness, flatShading, child.castShadow, child.receiveShadow].join();
        groups.set(key, [...(groups.get(key) ?? []), child]);
      } else walk(child);
    }
  };
  walk(root);

  const point = new three.Vector3();
  const turned = new three.Matrix3();
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const corners = meshes.reduce((n, { geometry }) => n + geometry.getAttribute("position").count, 0);
    const position = new Float32Array(corners * 3);
    const normal = new Float32Array(corners * 3);
    const color = new Float32Array(corners * 3);
    const index: number[] = [];
    let at = 0;
    for (const { geometry, material, matrixWorld } of meshes) {
      const place = back.clone().multiply(matrixWorld);
      turned.getNormalMatrix(place);
      const from = geometry.getAttribute("position");
      const up = geometry.getAttribute("normal");
      for (let i = 0; i < from.count; i++) {
        point.fromBufferAttribute(from, i).applyMatrix4(place).toArray(position, (at + i) * 3);
        point.fromBufferAttribute(up, i).applyNormalMatrix(turned).toArray(normal, (at + i) * 3);
        material.color.toArray(color, (at + i) * 3);
      }
      const order = geometry.index;
      for (let i = 0; i < (order?.count ?? from.count); i++) index.push(at + (order ? order.getX(i) : i));
      at += from.count;
    }
    const geometry = new three.BufferGeometry();
    geometry.setAttribute("position", new three.BufferAttribute(position, 3));
    geometry.setAttribute("normal", new three.BufferAttribute(normal, 3));
    geometry.setAttribute("color", new three.BufferAttribute(color, 3));
    geometry.setIndex(index);
    const [first] = meshes;
    const { roughness, flatShading } = first.material;
    const merged = new three.Mesh(geometry, new three.MeshStandardMaterial({ vertexColors: true, roughness, flatShading }));
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    for (const mesh of meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    root.add(merged);
  }
}
