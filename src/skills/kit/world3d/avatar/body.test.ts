/// <reference types="node" />
// @vitest-environment node
import { readFile } from "node:fs/promises";
import { Box3, Group, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { describe, expect, it } from "vitest";
import { KODA_AVATAR_IDS } from "../../../../lib/kodaAvatarIds";
import { SAMPLE_OUTFIT } from "../../../../lib/wardrobe";
import { dressModel } from "./accessories";
import { buildLowerBody, fitUpperBody } from "./body";
import { AVATAR_CLOTHES } from "./clothes";
import { bindAvatarRig } from "./rig";

describe("Koda body proportions", () => {
  it.each(KODA_AVATAR_IDS)("fits %s to the same waist and shoulders regardless of ear height", async avatar => {
    const suffix = avatar === "bear" ? "" : "-" + avatar;
    const bytes = await readFile(`src/assets/models/koda${suffix}.glb`);
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, "");
    const body = new Group();
    const colors = AVATAR_CLOTHES[avatar];
    const walk = buildLowerBody(body, { ...colors, ...SAMPLE_OUTFIT });
    fitUpperBody(scene, SAMPLE_OUTFIT);
    dressModel(scene, SAMPLE_OUTFIT);
    const pose = bindAvatarRig(scene, colors.suit, colors.sole);
    body.add(scene);
    const position = (name: string) => scene.getObjectByName(name)!.getWorldPosition(new Vector3());
    expect(position("ArmL").y).toBeCloseTo(position("ArmR").y);
    expect(position("ArmL").y).toBeCloseTo(0.895);
    expect(position("Head").y).toBeCloseTo(1.3925);
    expect(new Box3().setFromObject(body, true).min.y).toBeCloseTo(0);
    for (const stride of [-1, 0, 1]) {
      walk(stride);
      pose({ stride, blink: 0, delight: 0, wave: 0, landing: 0 });
      const bounds = new Box3().setFromObject(body, true);
      expect(bounds.min.y).toBeGreaterThan(-0.001);
      expect(bounds.max.y).toBeLessThan(2.18);
    }
    for (const phase of [0, 0.8, 1.57, 3.14, 4.1, 4.71]) {
      body.position.y = walk(Math.sin(phase), -Math.cos(phase));
      expect(new Box3().setFromObject(body, true).min.y).toBeCloseTo(0, 4);
    }
  });
});

it.each([["beanie", "cargo"], ["sunhat", "track"]] as const)("fits %s and %s to the moving avatar", (hatStyle, pantsStyle) => {
  const body = new Group();
  const head = new Group();
  head.name = "Head";
  const torso = new Group();
  torso.name = "Torso";
  body.add(head, torso);
  const outfit = { ...SAMPLE_OUTFIT, hatStyle, pantsStyle };
  dressModel(body, outfit);
  const hat = head.getObjectByName("koda-cap")!;
  const size = new Box3().setFromObject(hat).getSize(new Vector3());
  if (hatStyle === "beanie") expect(size.y).toBeGreaterThan(1);
  else expect(size.x).toBeGreaterThan(2);
  const walk = buildLowerBody(body, { ...AVATAR_CLOTHES.bear, ...outfit });
  walk(1);
  for (const hip of body.children.slice(-2)) {
    expect(hip.children).toHaveLength(pantsStyle === "cargo" ? 4 : 5);
    expect(Math.abs(hip.rotation.x)).toBeCloseTo(0.6);
  }
});

it.each(["sneakers", "boots", "sandals"] as const)("keeps both %s on the walking rig with a grounded support foot", shoesStyle => {
  const body = new Group();
  const walk = buildLowerBody(body, { ...AVATAR_CLOTHES.bear, ...SAMPLE_OUTFIT, shoesStyle });
  for (const name of ["shoe-left", "shoe-right"]) {
    const foot = body.getObjectByName(name)!;
    expect(foot.children).toHaveLength(shoesStyle === "sandals" ? 5 : 4);
    expect(foot.parent?.children).toHaveLength(shoesStyle === "boots" ? 5 : 3);
  }
  for (const phase of [0, 0.8, 1.57, 3.14, 4.1, 4.71]) {
    body.position.y = walk(Math.sin(phase), -Math.cos(phase));
    expect(new Box3().setFromObject(body, true).min.y).toBeCloseTo(0, 4);
  }
});
