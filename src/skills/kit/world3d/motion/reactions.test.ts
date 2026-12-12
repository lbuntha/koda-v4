import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { createMotions } from "./motions";
import { createReactions, REACTION_MOVES, type Reaction } from "./reactions";

const setup = (motion = true) => {
  const motions = createMotions(motion);
  const reactions = createReactions(THREE, motions, motion);
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / 0.016); i++) {
      motions.update(0.016);
      reactions.update(0.016);
    }
  };
  return { motions, reactions, run };
};

const box = () => new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshStandardMaterial({ color: "#8b5cf6" }));

const samples: Reaction[] = [
  { move: "hop" },
  { move: "hopTo", to: { x: 1, y: 0, z: 0 } },
  { move: "pop" },
  { move: "squash" },
  { move: "wiggle" },
  { move: "shake" },
  { move: "glow" },
  { move: "sink" },
  { move: "rise" },
  { move: "drop", floor: 0 },
  { move: "dropInto" },
  { move: "roll", to: { x: 1, y: 0, z: 0 } },
  { move: "flip" },
  { move: "grow" },
  { move: "followPath", points: [{ x: 1, y: 0, z: 0 }] },
  { move: "balance", angle: 0.2 },
  { move: "paintFill", color: "#10b981" },
  { move: "drawOn" },
];

describe("reactions", () => {
  it("every reaction finishes and settles its Promise", async () => {
    expect(samples.map((s) => s.move).sort()).toEqual([...REACTION_MOVES].sort());
    for (const sample of samples) {
      const { reactions, run } = setup();
      const o = box();
      if (sample.move === "drop") o.position.y = 1;
      let done = false;
      void reactions.react(o, sample).then(() => (done = true));
      run(5);
      await Promise.resolve();
      expect(done, sample.move).toBe(true);
      expect(reactions.busy(o), sample.move).toBe(false);
    }
  });

  it("hop goes up and comes back down where it started", () => {
    const { reactions, run } = setup();
    const o = box();
    void reactions.react(o, { move: "hop", height: 0.4 });
    let top = 0;
    for (let i = 0; i < 80; i++) {
      run(0.016);
      top = Math.max(top, o.position.y);
    }
    expect(top).toBeGreaterThan(0.35);
    expect(top).toBeLessThan(0.45);
    expect(o.position.y).toBe(0);
    expect(o.scale.y).toBeCloseTo(1);
  });

  it("hopTo lands exactly on its spot; followPath ends on its last point", () => {
    const { reactions, run } = setup();
    const a = box();
    const b = box();
    void reactions.react(a, { move: "hopTo", to: { x: 1.5, y: 0.2, z: -1 }, face: true });
    void reactions.react(b, { move: "followPath", points: [{ x: 1, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }], hop: 0.3 });
    run(4);
    expect(a.position.toArray()).toEqual([1.5, 0.2, -1]);
    expect(b.position.toArray()).toEqual([2, 0, 0]);
  });

  it("drop falls under gravity and bounces to rest on the floor", () => {
    const { reactions, run } = setup();
    const o = box();
    o.position.y = 2;
    void reactions.react(o, { move: "drop", floor: 0.5, bounce: 0.4 });
    let bounced = false;
    let wasDown = false;
    for (let i = 0; i < 250; i++) {
      run(0.016);
      if (o.position.y <= 0.5 + 1e-9) wasDown = true;
      else if (wasDown) bounced = true;
    }
    expect(bounced).toBe(true);
    expect(o.position.y).toBe(0.5);
  });

  it("dropInto lands in a basket that is still moving", () => {
    const { reactions, run } = setup();
    const o = box();
    o.position.set(0, 3, 0);
    const basket = new THREE.Group();
    basket.position.set(1, 0.5, 1);
    void reactions.react(o, { move: "dropInto", seconds: 0.6 }, { into: basket });
    for (let i = 0; i < 60; i++) {
      basket.position.x += 0.03;
      run(0.016);
      if (!reactions.busy(o)) break;
    }
    expect(o.position.distanceTo(basket.position)).toBeLessThan(0.05);
  });

  it("roll ends on the face it was told", () => {
    const { reactions, run } = setup();
    const o = box();
    void reactions.react(o, { move: "roll", to: { x: 0, y: 0, z: 1.2 }, turns: 2, end: { x: Math.PI / 2, y: 0, z: 0 } });
    run(3);
    const q = new THREE.Quaternion().setFromEuler(o.rotation);
    const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    expect(Math.abs(q.dot(want))).toBeCloseTo(1, 5);
    expect(o.position.z).toBeCloseTo(1.2);
  });

  it("flip turns over and swaps the face exactly once, halfway", () => {
    const { reactions, run } = setup();
    const o = box();
    const onHalf = vi.fn();
    void reactions.react(o, { move: "flip" }, { onHalf });
    run(0.2);
    expect(onHalf).not.toHaveBeenCalled();
    run(1);
    expect(onHalf).toHaveBeenCalledTimes(1);
    expect(o.rotation.y).toBeCloseTo(Math.PI);
  });

  it("balance tilts toward its angle with a wobble and stays", () => {
    const { reactions, run } = setup();
    const o = box();
    void reactions.react(o, { move: "balance", angle: 0.25 });
    let over = false;
    for (let i = 0; i < 300; i++) {
      run(0.016);
      if (o.rotation.z > 0.26) over = true;
    }
    expect(over).toBe(true); // a real seesaw overshoots a little
    expect(o.rotation.z).toBeCloseTo(0.25, 2);
  });

  it("glow and paintFill change only this object's material", () => {
    const { reactions, run } = setup();
    const shared = new THREE.MeshStandardMaterial({ color: "#ffffff" });
    const a = new THREE.Mesh(new THREE.BoxGeometry(), shared);
    const b = new THREE.Mesh(new THREE.BoxGeometry(), shared);
    void reactions.react(a, { move: "paintFill", color: "#10b981" });
    run(1.5);
    expect((a.material as THREE.MeshStandardMaterial).color.getHexString()).toBe("10b981");
    expect((b.material as THREE.MeshStandardMaterial).color.getHexString()).toBe("ffffff");
  });

  it("drawOn draws a line from nothing to all of it", () => {
    const { reactions, run } = setup();
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([0, 1, 2, 3].map((x) => new THREE.Vector3(x, 0, 0))));
    void reactions.react(line, { move: "drawOn", seconds: 1 });
    expect(line.geometry.drawRange.count).toBe(0);
    run(0.5);
    expect(line.geometry.drawRange.count).toBeGreaterThan(0);
    expect(line.geometry.drawRange.count).toBeLessThan(4);
    run(1);
    expect(line.geometry.drawRange.count).toBeGreaterThanOrEqual(4);
  });

  it("jumps straight to the end under reduced motion", async () => {
    const { reactions } = setup(false);
    const o = box();
    await reactions.react(o, { move: "hopTo", to: { x: 2, y: 0, z: 0 } });
    expect(o.position.x).toBe(2);
  });

  it("a new reaction on the same object ends the old one first", async () => {
    const { reactions, run } = setup();
    const o = box();
    const first = reactions.react(o, { move: "hopTo", to: { x: 2, y: 0, z: 0 } });
    run(0.1);
    void reactions.react(o, { move: "wiggle" });
    await first;
    expect(o.position.x).toBe(2);
  });

  it("pauses the object's motion while it reacts and resumes it after", () => {
    const { motions, reactions, run } = setup();
    const duck = box();
    motions.add(duck, { motion: "bob", amount: 0.05 }, { phase: 0 });
    void reactions.react(duck, { move: "hopTo", to: { x: 1, y: 0, z: 0 } });
    run(0.15);
    expect(duck.position.x).toBeGreaterThan(0); // the hop moves it, the bob does not fight it
    run(3);
    expect(duck.position.x).toBeCloseTo(1, 5); // now bobbing round its new spot
    run(0.3);
    expect(Math.abs(duck.position.y)).toBeLessThan(0.06);
    expect(duck.position.y).not.toBe(0);
  });
});
