import { describe, expect, it } from "vitest";
import { skill } from ".";
import audioManifest from "./audio/manifest.json";
import voiceJson from "./voice.json";

/**
 * What there is to record, and what there is not.
 *
 * A move that is not allowed is a sound now, so nothing here speaks for it. What
 * Koda does say is the worked examples and Let's do it together, and every one
 * of those is a fixed sentence that one clip can hold.
 */
const voice: { phrases: string[]; speaksPrompts?: boolean; groups?: unknown } = voiceJson;

describe("division's voice", () => {
  it("records no refusal and no question", () => {
    expect(voice.phrases).toEqual([]);
    expect(voice.speaksPrompts).toBe(false);
    for (const path of Object.values(audioManifest)) expect(path.startsWith("lessons/")).toBe(false);
  });

  it("declares no reactions of its own", () => {
    // Praise comes from the common pack, which names no subject.
    expect(voice.groups).toBeUndefined();
  });

  it("lists every line to record, in both languages and side by side", () => {
    for (const lang of ["en", "km"]) {
      const lines = skill.voiceLines!(lang);
      expect(lines.length).toBeGreaterThan(300);
      for (const { text, base } of lines) {
        expect(text).not.toMatch(/skills\.|undefined|NaN|\{\w+\}/);
        if (lang === "km") expect(text, base).toMatch(/[ក-៿]/);
      }
    }
  });
});
