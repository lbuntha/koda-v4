/// <reference types="node" />
// @vitest-environment node
import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import * as three from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KODA_AVATAR_IDS, usesPikoRig } from "../../lib/kodaAvatarIds";
import { SAMPLE_OUTFIT } from "../../lib/wardrobe";
import { dressModel } from "../../skills/kit/world3d/avatar/accessories";
import { CAP, GLASSES } from "../../skills/kit/world3d/activities/wearables";
import { buildLowerBody, fitUpperBody } from "../../skills/kit/world3d/avatar/body";
import { AVATAR_CLOTHES } from "../../skills/kit/world3d/avatar/clothes";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import { createReactions } from "../../skills/kit/world3d/motion/reactions";
import { room } from "./DressingRoom";

it.each(KODA_AVATAR_IDS)("keeps %s and the fitted outfit in frame through a full turn", async avatar => {
  const suffix = avatar === "bear" ? "" : "-" + avatar;
  const file = await readFile(`src/assets/models/koda${suffix}.glb`);
  const { scene: model } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, "");
  const outfit = { ...SAMPLE_OUTFIT, hatStyle: "beanie", pantsStyle: "cargo", shoesStyle: "boots" } as const;
  const root = new three.Group();
  buildLowerBody(root, { ...AVATAR_CLOTHES[avatar], ...outfit }, usesPikoRig(avatar))(0);
  fitUpperBody(model, outfit);
  dressModel(model, outfit);
  root.add(model);
  for (const part of [CAP, GLASSES, "shoe-left", "shoe-right", "waist"]) {
    expect(root.getObjectByName(part)).toBeDefined();
  }
  const motions = createMotions(false);
  const reactions = createReactions(three, motions, false);
  const scene = new three.Scene();
  const camera = new three.PerspectiveCamera(40, .82, .1, 100);
  const handle = room({ current: {} }, usesPikoRig(avatar) ? "forest" : "cozy")({
    scene, camera, three, motion: false, motions, reactions,
    avatar: { root, setPose() {}, dispose() {} },
    signal: new AbortController().signal, view: { flyTo() {}, zoomBy() {} },
  });
  expect([...handle.pickables().keys()].sort()).toEqual(["companion", "glasses", "hat", "pants", "shoes", "top"]);
  camera.updateMatrixWorld();
  const point = new three.Vector3();
  for (let turn = 0; turn < 8; turn++) {
    handle.turnKoda!(Math.PI / 4);
    handle.update(.016, turn * 100);
    root.updateMatrixWorld(true);
    const bounds = new three.Box3();
    root.traverseVisible(mesh => {
      if (!(mesh instanceof three.Mesh)) return;
      const vertices = mesh.geometry.attributes.position;
      for (let i = 0; i < vertices.count; i++) {
        bounds.expandByPoint(point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld).project(camera));
      }
    });
    expect(Math.max(-bounds.min.x, bounds.max.x, -bounds.min.y, bounds.max.y)).toBeLessThan(1);
  }
  expect(root.rotation.y).toBeCloseTo(Math.PI * 2);
  handle.dispose();
  expect(scene.children).toEqual([root]);
  disposeTree(root);
  reactions.dispose();
  motions.dispose();
});
