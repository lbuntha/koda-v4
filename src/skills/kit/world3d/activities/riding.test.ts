import * as three from "three";
import { expect, it } from "vitest";
import type { ActorPose } from "../avatar/actor";
import { handsOf, pawAt } from "../avatar/bookHands";
import { createRiding, pushAt } from "./riding";
import { CAP } from "./wearables";

const pose = (over: Partial<ActorPose>) => ({ x: 0, y: 0, z: 0, yaw: 0, speed: 0, ride: 1, bob: 0, roll: 0, delight: 0, ...over }) as ActorPose;
const koda = () => {
  const root = new three.Group(), head = new three.Group(), cap = new three.Group();
  head.name = "Head";
  cap.name = CAP;
  head.add(cap);
  root.add(head);
  return { root, head, cap };
};
const now = { on: true, seat: "on" as const, turned: 0, still: true };

it("pushes from the front to the back, then brings the foot home lifted", () => {
  expect(pushAt(-0.1)).toBeUndefined();
  expect(pushAt(5)).toBeUndefined();
  expect(pushAt(0.05)!.sweep).toBeLessThan(0);
  expect(pushAt(0.4)!.sweep).toBeGreaterThan(0.9);
  expect(pushAt(0.2)!.lift).toBe(0);
  expect(pushAt(0.6)!.lift).toBeGreaterThan(0.5);
});

it("pushes to get going, glides between pushes, and never pushes standing still", () => {
  const riding = createRiding(three, new three.Group(), koda(), "#0284c7");
  for (let i = 0; i < 120; i++) expect(riding.step(1 / 60, pose({}), now)?.kick).toBeUndefined();
  let pushing = 0;
  for (let i = 0; i < 300; i++) if (riding.step(1 / 60, pose({ speed: 3 }), now)?.kick) pushing++;
  expect(pushing).toBeGreaterThan(60);
  expect(pushing).toBeLessThan(200);
});

it("wears a helmet only while riding, and gives Koda's own hat back", () => {
  const { root, head, cap } = koda();
  const riding = createRiding(three, new three.Group(), { root }, "#0284c7");
  riding.step(1 / 60, pose({ speed: 3 }), now);
  expect(head.getObjectByName("helmet")).toBeDefined();
  expect(cap.visible).toBe(false);
  expect(riding.step(1 / 60, pose({ ride: 0 }), { ...now, on: false, seat: "off" })).toBeUndefined();
  expect(head.getObjectByName("helmet")).toBeUndefined();
  expect(cap.visible).toBe(true);
});

/* The three arm shapes there are: animals, robots and children (shoulder, then the paw from it). */
const ARMS = {
  animal: { shoulder: [0.31, 0.9, 0], paw: [0.07, -0.35, 0.02] },
  robot: { shoulder: [0.31, 0.9, 0], paw: [0.09, -0.2, 0.05] },
  child: { shoulder: [0.21, 0.9, 0], paw: [0.12, -0.33, 0.01] },
} as const;
const rider = ({ shoulder, paw }: (typeof ARMS)[keyof typeof ARMS]) => {
  const { root } = koda();
  for (const [name, side] of [["L", -1], ["R", 1]] as const) {
    const arm = new three.Group();
    arm.name = `Arm${name}`;
    arm.position.set(side * shoulder[0], shoulder[1], shoulder[2]);
    const hand = new three.Mesh(new three.BoxGeometry(0.1, 0.1, 0.1));
    hand.name = `Paw${name}`;
    hand.position.set(side * paw[0], paw[1], paw[2]);
    arm.add(hand);
    root.add(arm);
  }
  return root;
};

it.each(Object.entries(ARMS))("keeps both paws on the grips, straight on and in a bend (%s)", (_, arms) => {
  const root = rider(arms), world = new three.Group();
  const riding = createRiding(three, world, { root }, "#0284c7");
  const hands = handsOf(three, root);
  for (const turned of [0, 0.02, -0.02]) {
    const at = pose({ x: 3, z: -2, yaw: 0.8 });
    let added: ReturnType<typeof riding.step>;
    for (let i = 0; i < 120; i++) added = riding.step(1 / 60, at, { ...now, turned });
    const body = new three.Object3D();
    body.position.set(at.x, added!.jump!, at.z);
    body.rotation.set(0, at.yaw, added!.roll!, "YXZ");
    body.updateMatrixWorld();
    [-1, 1].forEach((side, i) => {
      const paw = body.localToWorld(new three.Vector3(...pawAt(hands[i], added!.arms![i]!)));
      expect(paw.distanceTo(riding.grip(side, new three.Vector3()))).toBeLessThan(0.05);
    });
  }
});
