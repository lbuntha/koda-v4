import { describe, expect, it } from "vitest";
import { passesFilter, stopFacts, stopMatches } from "./stopFilters";
import type { StudioStop } from "./studioApi";
import type { CourseSettings } from "./ClipControls";

const KM: CourseSettings = { language: "km", help: ["en"], tiles: "khmer", classes: [] };
const CLIP = "c".repeat(64);
const row = (id: string, draft: Partial<StudioStop["draft"]>, extra: Partial<StudioStop> = {}): StudioStop => ({
  id,
  draft: { sounds: [], soundsOk: false, words: [], sentences: [], build: [], note: "", ...draft },
  rev: 1,
  publishedRev: null,
  publishedAt: null,
  updatedAt: "",
  changed: false,
  ...extra,
});

describe("what a stop still needs", () => {
  it("counts voices: text with no recording, and help meanings with none when the course has help", () => {
    const r = row("ka", { steps: ["find"], words: [{ text: "កោះ", help: { en: { meaning: "island" } }, tiles: [], ok: false }, { text: "កែ", audio: CLIP, help: {}, tiles: [], ok: false }] });
    expect(stopFacts(r, undefined, KM).missingVoices).toBe(2);
    expect(stopFacts(r, undefined, { ...KM, help: [] }).missingVoices).toBe(1);
  });

  it("counts pictures for words and the meeting's word, never for sentences", () => {
    const word = { text: "ក", help: {}, tiles: [], ok: false };
    const r = row("ka", {
      steps: ["meet", "find", "sentence"],
      meet: { help: {}, word, ok: false },
      words: [word, { ...word, picture: "island" }],
      sentences: [{ text: "ក។", help: {}, question: "", choices: [], answer: "", ok: false }],
    });
    expect(stopFacts(r, undefined, KM).missingPictures).toBe(2);
  });

  it("says where a stop stands", () => {
    expect(stopFacts(undefined, undefined, KM).status).toBe("empty");
    expect(stopFacts(row("ka", {}), ["x"], KM).status).toBe("draft");
    expect(stopFacts(row("ka", {}), [], KM).status).toBe("ready");
    expect(stopFacts(row("ka", {}, { publishedRev: 1 }), [], KM).status).toBe("live");
    expect(stopFacts(row("ka", {}, { publishedRev: 1, changed: true }), [], KM).status).toBe("changed");
  });

  it("filters by what a stop needs, and finds it by title, symbol or word", () => {
    const facts = stopFacts(row("ka", { steps: ["find"], words: [{ text: "កោះ", help: {}, tiles: [], ok: false }] }), ["x"], KM);
    expect(passesFilter(facts, "missingPictures")).toBe(true);
    expect(passesFilter(facts, "live")).toBe(false);
    expect(passesFilter(facts, "notChecked")).toBe(true);
    const r = row("g1l040", { title: { en: "Book lesson 42" }, symbol: "កក", words: [{ text: "កោះ", help: {}, tiles: [], ok: false }] });
    expect(stopMatches("g1l040", r, "lesson 42")).toBe(true);
    expect(stopMatches("g1l040", r, "កក")).toBe(true);
    expect(stopMatches("g1l040", r, "កោះ")).toBe(true);
    expect(stopMatches("g1l040", r, "moon")).toBe(false);
  });
});
