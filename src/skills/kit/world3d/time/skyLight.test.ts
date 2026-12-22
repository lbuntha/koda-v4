import * as three from "three";
import { describe, expect, it, vi } from "vitest";
import { createSkyLight, SKY_LOOKS } from "./skyLight";

function stage() {
  const scene = new three.Scene();
  scene.background = new three.Color("#000000");
  scene.fog = new three.Fog("#000000", 10, 100);
  const hemi = new three.HemisphereLight();
  const sun = new three.DirectionalLight();
  const lamp = new three.MeshStandardMaterial({ emissive: "#ffffff", emissiveIntensity: 0.6 });
  return { scene, hemi, sun, lamp };
}
const hex = (c: unknown) => `#${(c as three.Color).getHexString()}`;
const at = (h: number) => () => new Date(2027, 0, 10, h, 0);

describe("sky and light by time of day (SC10-01)", () => {
  it("paints the phase from the clock: day is bright with lamps at rest", () => {
    const s = stage();
    const sky = createSkyLight(three, { ...s, lamps: [s.lamp], starsParent: s.scene, motion: true, now: at(12) });
    expect(sky.phase()).toBe("day");
    expect(hex(s.scene.background)).toBe(SKY_LOOKS.day.sky);
    expect(s.sun.intensity).toBe(SKY_LOOKS.day.sun);
    expect(s.lamp.emissiveIntensity).toBeCloseTo(0.6);
    expect(s.scene.getObjectByName("sky-stars")!.visible).toBe(false);
  });

  it("lights the lamps and the stars at night", () => {
    const s = stage();
    createSkyLight(three, { ...s, lamps: [s.lamp], starsParent: s.scene, motion: true, now: at(21) });
    expect(hex(s.scene.background)).toBe(SKY_LOOKS.night.sky);
    expect(hex((s.scene.fog as three.Fog).color)).toBe(SKY_LOOKS.night.fog);
    expect(s.lamp.emissiveIntensity).toBeCloseTo(2);
    expect(s.scene.getObjectByName("sky-stars")!.visible).toBe(true);
  });

  it("blends into a new phase over a few seconds, and says so once", () => {
    const s = stage();
    let hour = 17;
    const onPhase = vi.fn();
    const sky = createSkyLight(three, { ...s, motion: true, now: () => new Date(2027, 0, 10, hour, 20), onPhase });
    hour = 18;
    sky.update(30);
    expect(sky.phase()).toBe("evening");
    expect(onPhase.mock.calls.map((c) => c[0])).toEqual(["day", "evening"]);
    sky.update(1);
    expect(s.sun.intensity).toBeLessThan(SKY_LOOKS.day.sun);
    expect(s.sun.intensity).toBeGreaterThan(SKY_LOOKS.evening.sun);
    sky.update(5);
    expect(s.sun.intensity).toBeCloseTo(SKY_LOOKS.evening.sun);
  });

  it("switches at once with reduced motion", () => {
    const s = stage();
    let hour = 12;
    const sky = createSkyLight(three, { ...s, motion: false, now: () => new Date(2027, 0, 10, hour, 0) });
    hour = 22;
    sky.update(30);
    expect(s.sun.intensity).toBeCloseTo(SKY_LOOKS.night.sun);
  });

  it("holds a fixed phase for a preview, and cleans up its stars", () => {
    const s = stage();
    const sky = createSkyLight(three, { ...s, starsParent: s.scene, motion: true, now: at(12), fixed: "night" });
    sky.update(1);
    expect(sky.phase()).toBe("night");
    sky.dispose();
    expect(s.scene.getObjectByName("sky-stars")).toBeUndefined();
  });
});
