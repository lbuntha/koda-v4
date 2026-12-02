import { describe, expect, it } from "vitest";
import { soundVoicePrompt } from "./voicePrompt";

describe("what the AI voice is asked to say for a sound name", () => {
  it("reads a Khmer consonant in Khmer, as the alphabet chant names it, with no romanised spelling", () => {
    const p = soundVoicePrompt({ piece: "ត", say: "ត", language: "km" });
    expect(p).toContain("Khmer consonant ត");
    expect(p).toMatch(/inherent vowel/);
    expect(p).toMatch(/only in Khmer/i);
    expect(p).not.toMatch(/sentence|story/);
  });

  it("names any other Khmer piece by its classroom name", () => {
    const p = soundVoicePrompt({ piece: "ា", say: "ស្រៈអា", language: "km" });
    expect(p).toContain("ស្រៈអា");
    expect(p).not.toMatch(/consonant ា/);
  });

  it("says a phonics piece's sound, not the letter's name (s is sss, not ess or a word)", () => {
    const p = soundVoicePrompt({ piece: "s", say: "s", language: "en" });
    expect(p).toMatch(/sound it makes/);
    expect(p).toMatch(/not the letter's name/);
    expect(p.endsWith(": s")).toBe(true);
  });

  it("says what an editor wrote, exactly, as the sound of that piece", () => {
    const p = soundVoicePrompt({ piece: "ត", say: "kaw", written: true, language: "km" });
    expect(p).toContain("ត");
    expect(p.endsWith(": kaw")).toBe(true);
  });
});
