import type { Box3, Frustum, InstancedMesh } from "three";
import type { CityKit } from "./cityKit";

type Part = { color: string; x: number; y: number; z: number; w: number; h: number; d: number };
type District = { bounds: Box3; parts: Part[]; mesh?: InstancedMesh };

/** Static town detail only. Collision geometry and routes remain available across the map. */
export function districtBlocks({ three, mat, root }: Pick<CityKit, "three" | "mat" | "root">) {
  const districts = new Map<string, District>();
  const point = new three.Vector3();
  const matrix = new three.Matrix4();
  const color = new three.Color();
  const geometry = new three.BoxGeometry();
  const material = mat("#ffffff");
  function box(color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const key = Math.floor(x / 32) + ":" + Math.floor(z / 32);
    let district = districts.get(key);
    if (!district) {
      district = { bounds: new three.Box3(), parts: [] };
      districts.set(key, district);
    }
    district.parts.push({ color, x, y, z, w, h, d });
    // A road or roof can extend well beyond the cell containing its centre.
    district.bounds.expandByPoint(point.set(x - w/2, y - h/2, z - d/2));
    district.bounds.expandByPoint(point.set(x + w/2, y + h/2, z + d/2));
  }

  function load(parts: Part[]) {
    const mesh = new three.InstancedMesh(geometry, material, parts.length);
    mesh.name = "city-block";
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.instanceColor = new three.InstancedBufferAttribute(new Uint8Array(parts.length * 3), 3, true);
    parts.forEach((p, i) => {
      mesh.setMatrixAt(i, matrix.makeScale(p.w, p.h, p.d).setPosition(p.x, p.y, p.z));
      color.set(p.color);
      mesh.instanceColor!.setXYZ(i, color.r, color.g, color.b);
    });
    root.add(mesh);
    return mesh;
  }

  const padded = new three.Box3();
  function update(view: Frustum, focus: { x: number; z: number }) {
    point.set(focus.x, 0, focus.z);
    for (const district of districts.values()) {
      // Keep nearby shadow casters and use a wider exit margin to avoid churn on slow pans.
      const margin = district.mesh ? 16 : 6;
      const needed = district.bounds.distanceToPoint(point) <= 26 + margin ||
        view.intersectsBox(padded.copy(district.bounds).expandByScalar(margin));
      if (needed) district.mesh ??= load(district.parts);
      else if (district.mesh) {
        root.remove(district.mesh);
        district.mesh.dispose();
        district.mesh = undefined;
      }
    }
  }
  return { box, update };
}
