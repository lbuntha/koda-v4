import type { Group, Object3D } from "three";

/**
 * Small pictures of 3D things (a bed, a wardrobe, a shop item), drawn once on
 * the phone from the same build the scene uses: no image files, works offline,
 * and a new style gets its picture for free. One offscreen renderer for a
 * batch of pictures, then let go (phones allow few WebGL contexts).
 */
export interface Thumbnailer {
  /** Draw what `make` builds into the group: a PNG data URL (null if drawing failed). */
  shot(make: (parent: Group) => void): string | null;
  dispose(): void;
}

/** Seen from the front, a little to the right and above: how a child pictures furniture. */
const YAW = 0.55;
const PITCH = 0.38;
const FOV = 30;

/** Where the camera stands to fit a thing of this size (bounding box centre and radius) in the picture. */
export function frameFor(centre: { x: number; y: number; z: number }, radius: number): { x: number; y: number; z: number } {
  const distance = (Math.max(radius, 0.05) / Math.sin(((FOV / 2) * Math.PI) / 180)) * 1.05;
  return {
    x: centre.x + Math.sin(YAW) * Math.cos(PITCH) * distance,
    y: centre.y + Math.sin(PITCH) * distance,
    z: centre.z + Math.cos(YAW) * Math.cos(PITCH) * distance,
  };
}

export function createThumbnailer(three: typeof import("three"), size = 160): Thumbnailer | null {
  let renderer: import("three").WebGLRenderer;
  try {
    renderer = new three.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = three.SRGBColorSpace;
  const scene = new three.Scene();
  scene.add(new three.HemisphereLight("#fff8f0", "#c9b8f5", 1.6));
  const sun = new three.DirectionalLight("#ffffff", 1.6);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const camera = new three.PerspectiveCamera(FOV, 1, 0.01, 100);

  const free = (thing: Object3D) =>
    thing.traverse((o) => {
      const mesh = o as import("three").Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material;
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) mat.dispose();
    });

  return {
    shot(make) {
      const holder = new three.Group();
      scene.add(holder);
      try {
        make(holder);
        holder.updateMatrixWorld(true);
        const box = new three.Box3();
        const worldBounds = new three.Box3();
        holder.traverseVisible(part => {
          const mesh = part as import("three").Mesh;
          if (!mesh.isMesh) return;
          const instanced = mesh as import("three").InstancedMesh;
          const shape = instanced.isInstancedMesh ? instanced : mesh.geometry;
          if (!shape.boundingBox) shape.computeBoundingBox();
          if (shape.boundingBox && !shape.boundingBox.isEmpty()) {
            box.union(worldBounds.copy(shape.boundingBox).applyMatrix4(mesh.matrixWorld));
          }
        });
        if (box.isEmpty()) return null;
        const sphere = box.getBoundingSphere(new three.Sphere());
        const at = frameFor(sphere.center, sphere.radius);
        camera.position.set(at.x, at.y, at.z);
        camera.lookAt(sphere.center);
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL("image/png");
      } catch {
        return null;
      } finally {
        scene.remove(holder);
        free(holder);
      }
    },
    dispose() {
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}
