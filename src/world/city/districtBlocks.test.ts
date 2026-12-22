import { expect, it, vi } from "vitest";
import * as three from "three";
import { districtBlocks } from "./districtBlocks";

function setup() {
  const root = new three.Group();
  const batch = districtBlocks({ three, root, mat: () => new three.MeshStandardMaterial() });
  const camera = new three.OrthographicCamera(-5, 5, 5, -5, .1, 80);
  function view(x: number, focus = x) {
    camera.position.set(x, 30, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(x, 0, 0);
    camera.updateMatrixWorld();
    const projection = new three.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    batch.update(new three.Frustum().setFromProjectionMatrix(projection), { x: focus, z: 0 });
    return root.children as three.InstancedMesh[];
  }
  return { view, box: batch.box };
}

it("loads only near the learner or camera and keeps a margin before eviction", () => {
  const { box, view } = setup();
  for (const x of [-100, 0, 100]) box("#ff00ff", x, 1, 0, 2, 2, 2);
  const [first] = view(-100);
  const dispose = vi.fn();
  first.addEventListener("dispose", dispose);
  expect(view(100, -100)).toHaveLength(2);
  expect(view(100, -60)).toContain(first);
  expect(view(100, 100)).toHaveLength(1);
  expect(dispose).toHaveBeenCalledOnce();
  expect(view(-100)[0]).not.toBe(first);
  expect(dispose).toHaveBeenCalledOnce();
});

it("keeps an avenue visible even when the centre is outside the camera cell", () => {
  const { box, view } = setup();
  box("#445566", 0, 0, 0, 190, .1, 4);
  expect(view(96, 200)).toHaveLength(1);
  expect(view(110, 200)).toHaveLength(1);
  expect(view(125, 200)).toHaveLength(0);
});

it("batches 1,000 coloured parts across 20 cells and releases old instance buffers", () => {
  const { box, view } = setup();
  for (let i = 0; i < 20; i++) {
    for (let j = 0; j < 50; j++) box(j % 2 ? "#ff0000" : "#0080ff", i * 32, 1, j / 2, 1, 1, 1);
  }
  for (let i = 0; i < 20; i++) {
    const loaded = view(i * 32);
    expect(loaded.length).toBeLessThanOrEqual(3);
    const mesh = loaded[0];
    expect(mesh.count).toBe(50);
    expect(mesh.instanceColor!.getY(0)).toBeCloseTo(new three.Color("#0080ff").g, 2);
    expect(mesh.instanceColor!.getX(1)).toBe(1);
  }
  expect(view(-100)).toHaveLength(0);
});
