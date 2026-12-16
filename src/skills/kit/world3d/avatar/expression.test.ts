import { describe, expect, it } from "vitest";
import { createActor } from "./actor";
import { blinkAt } from "./expression";

describe("Koda's room and city expressions", () => {
  it("starts alert, closes quickly and opens gradually, with a double blink", () => {
    expect(blinkAt(0)).toBe(0);
    expect(blinkAt(2.23)).toBeGreaterThan(0);
    expect(blinkAt(2.23)).toBeLessThan(1);
    expect(blinkAt(2.28)).toBe(1);
    expect(blinkAt(2.35)).toBeGreaterThan(blinkAt(2.39));
    expect(blinkAt(2.42)).toBe(0);
    expect([9.58, 9.8, 9.92].map(blinkAt)).toEqual([1, 0, 1]);
  });

  it.each([30, 60])("looks around without moving the feet at %i fps", fps => {
    const actor = createActor(undefined, 0, "planted", { expressive: true });
    const frames = Array.from({ length: fps * 12 }, () => actor.step(1 / fps));
    const angles = frames.map(frame => frame.headTurn ?? 0);
    expect(Math.max(...angles)).toBeGreaterThan(0.15);
    expect(Math.min(...angles)).toBeLessThan(-0.12);
    expect(frames.every(frame => !frame.x && !frame.z && !frame.yaw && !frame.stride)).toBe(true);
    expect(Math.abs(angles.at(-1)!)).toBeLessThan(0.001);
  });

  it("leads a turn, settles after a wave and leaves the standard actor alone", () => {
    const actor = createActor(undefined, 0, "planted", { expressive: true });
    const standard = createActor(undefined, 0, "planted");
    void actor.face(Math.PI / 2);
    void standard.face(Math.PI / 2);
    for (let i = 0; i < 60; i++) {
      const pose = actor.step(1 / 60);
      const original = standard.step(1 / 60);
      expect(pose.yaw).toBe(original.yaw);
      expect(original.headTurn).toBe(0);
      if (i === 4) expect(pose.headTurn).toBeGreaterThan(0.1);
    }
    void actor.waveHello(1);
    for (let i = 0; i < 30; i++) actor.step(1 / 60);
    expect(actor.pose().tilt).toBeGreaterThan(0.02);
    for (let i = 0; i < 180; i++) actor.step(1 / 60);
    expect(Math.abs(actor.pose().tilt)).toBeLessThan(0.005);
  });
});
