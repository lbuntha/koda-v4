/// <reference types="node" />
// @vitest-environment node
import { readFile } from "node:fs/promises";
import * as three from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KODA_AVATAR_IDS } from "../../../../lib/kodaAvatarIds";
import { createActor } from "./actor";
import { driveAvatar } from "./drive";
import { loadKodaAvatar } from "./loadAvatar";
import { loadWalkerMold } from "./walker";

const fromDisk = () =>
  vi.spyOn(GLTFLoader.prototype, "loadAsync").mockImplementation(async (url) => {
    const bytes = await readFile(`src/assets/models/${String(url).split("/").pop()!.split("?")[0]}`);
    return new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, "");
  });
afterEach(() => vi.restoreAllMocks());

const meshes = (root: three.Object3D) => {
  const all: three.Mesh[] = [];
  root.traverse((node) => (node as three.Mesh).isMesh && all.push(node as three.Mesh));
  return all;
};

describe("a Koda for a busy street", () => {
  it.each(KODA_AVATAR_IDS)("draws %s in ten pieces, stepping just like the full Koda", async (avatar) => {
    fromDisk();
    const signal = new AbortController().signal;
    const full = await loadKodaAvatar(three, avatar, signal);
    const mold = (await loadWalkerMold(three, { avatar }, signal))!;
    const walker = mold.make();
    const corners = () => meshes(walker.root).reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position.count), 0);
    walker.detail(5);
    const near = corners();
    walker.detail(12.5); // a step back is not enough to change
    expect(corners()).toBe(near);
    walker.detail(30);
    expect(corners()).toBeLessThan(near * 0.35);
    expect(meshes(walker.root).some((m) => m.castShadow)).toBe(false);
    walker.detail(5);
    expect(meshes(walker.root)).toHaveLength(10);

    const actor = createActor({ x: 0, y: 0, z: 0 }, 0, "planted");
    void actor.walkTo({ x: 3, y: 0, z: 5 }, 1.3);
    for (let i = 0; i < 40; i++) actor.step(1 / 60);
    for (let i = 0; i < 3; i++) {
      const pose = { ...actor.step(0.1), delight: 0, talk: 0, yawn: 0, point: 0 };
      driveAvatar(full, pose);
      walker.draw(pose);
      walker.root.position.set(pose.x, pose.y, pose.z);
      walker.root.rotation.y = pose.yaw;
      full.root.updateMatrixWorld(true);
      walker.root.updateMatrixWorld(true);
      for (const part of ["shoe-left", "shoe-right", "ArmL", "ArmR", "Head"]) {
        const [a, b] = [full.root, walker.root].map((root) => root.getObjectByName(part)!.getWorldPosition(new three.Vector3()));
        expect(a.distanceTo(b)).toBeLessThan(0.02);
      }
      const [a, b] = [full.root, walker.root].map((root) => new three.Box3().setFromObject(root, true));
      expect(b.min.y).toBeCloseTo(a.min.y, 1);
    }
    full.dispose();
    mold.dispose();
  });

  it("shares one set of shapes between everyone with that look, and frees it once", async () => {
    fromDisk();
    const mold = (await loadWalkerMold(three, { avatar: "bear" }, new AbortController().signal))!;
    const [a, b] = [mold.make(), mold.make()];
    expect(meshes(a.root).map((m) => m.geometry)).toEqual(meshes(b.root).map((m) => m.geometry));
    const freed = vi.fn();
    for (const mesh of meshes(a.root)) mesh.geometry.addEventListener("dispose", freed);
    for (const far of [15, 5]) {
      a.detail(far);
      for (const mesh of meshes(a.root)) mesh.geometry.addEventListener("dispose", freed);
    }
    mold.dispose();
    expect(freed).toHaveBeenCalledTimes(30);
  });

  it("gives nothing when the model cannot load", async () => {
    vi.spyOn(GLTFLoader.prototype, "loadAsync").mockRejectedValue(new Error("offline"));
    expect(await loadWalkerMold(three, { avatar: "fox" }, new AbortController().signal)).toBeNull();
  });
});
