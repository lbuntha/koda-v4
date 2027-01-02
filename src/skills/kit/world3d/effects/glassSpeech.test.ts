import * as three from "three";
import { describe, expect, it } from "vitest";
import { createGlassSpeechLayer, glassSpot } from "./glassSpeech";

describe("glass speech", () => {
  it.each([
    ["phone", { w: 320, h: 420 }],
    ["tablet", { w: 760, h: 700 }],
    ["computer", { w: 850, h: 500 }],
  ])("stays wholly on a %s, wherever Koda stands", (_name, stage) => {
    const bubble = { w: 280, h: 110 };
    for (const x of [-1.5, -1, 0, 1, 1.5]) for (const y of [-1.5, 0, 1, 1.5]) for (const below of [false, true]) {
      const spot = glassSpot(stage, bubble, { x, y }, below);
      const top = below ? spot.y : spot.y - bubble.h;
      expect(spot.x - bubble.w / 2).toBeGreaterThanOrEqual(0);
      expect(spot.x + bubble.w / 2).toBeLessThanOrEqual(stage.w);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top + bubble.h).toBeLessThanOrEqual(stage.h);
    }
  });

  it("shows the words on glass, and goes away", () => {
    const host = document.createElement("div");
    const layer = createGlassSpeechLayer(three, host, new three.PerspectiveCamera());
    layer.show({ key: "a", tone: "nudge", title: "Not yet", text: "Look <slowly>." });
    layer.update(0.1, { x: 0, y: 0, z: -3 }, 320);
    expect(host.textContent).toBe("Not yetLook <slowly>.");
    expect(host.querySelector(".koda-glass-strong")).not.toBeNull();
    layer.hide();
    expect((host.firstElementChild as HTMLElement).style.display).toBe("none");
    layer.dispose();
    expect(host.childElementCount).toBe(0);
  });
});
