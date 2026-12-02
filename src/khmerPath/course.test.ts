import { beforeEach, describe, expect, it, vi } from "vitest";
import { helpLangFor, textDir } from "./course";
import { glyph } from "./letters";
import { ReadContent, type PublishedStop } from "./readContent";

const stop = (id: string, symbol: string): PublishedStop =>
  ({ id, rev: 1, symbol, title: {}, kind: "", steps: [], meet: null, sounds: [], soundAudio: {}, words: [], build: [], sentences: [], note: "" }) as unknown as PublishedStop;

describe("which help a learner reads", () => {
  it("is the app's language when the course has it as help", () => {
    expect(helpLangFor({ language: "km", help: ["en"] }, "en")).toBe("en");
    expect(helpLangFor({ language: "en", help: ["km", "fr"] }, "fr")).toBe("fr");
  });
  it("is none for a learner who reads the course's own language", () => {
    expect(helpLangFor({ language: "km", help: ["en"] }, "km")).toBeNull();
  });
  it("is the course's first help language otherwise, or none", () => {
    expect(helpLangFor({ language: "en", help: ["km", "fr"] }, "de")).toBe("km");
    expect(helpLangFor({ language: "fr", help: [] }, "en")).toBeNull();
  });
});

describe("writing any script", () => {
  it("turns right-to-left only for right-to-left languages", () => {
    expect(textDir("ar")).toBe("rtl");
    expect(textDir("km")).toBe("ltr");
    expect(textDir("en")).toBe("ltr");
  });
  it("draws a mark on a dotted circle in every script", () => {
    expect(glyph("ा")).toBe("◌ा");
    expect(glyph("ា")).toBe("◌ា");
    expect(glyph("sh")).toBe("sh");
    expect(glyph("ក")).toBe("ក");
  });
});

describe("content kept per course", () => {
  beforeEach(() => {
    ReadContent.replace([]);
    ReadContent.replace([], undefined, "en");
  });
  it("never mixes two courses' stops with the same id", () => {
    ReadContent.replace([stop("check-1", "ក")]);
    ReadContent.replace([stop("check-1", "s")], undefined, "en");
    expect(ReadContent.get("check-1", "en")?.symbol).toBe("s");
    expect(ReadContent.get("check-1")?.symbol).toBe("ក");
  });
});

describe("content stored before courses were kept apart", () => {
  it("still plays Khmer offline", async () => {
    localStorage.setItem(
      "koda_path_content_v1",
      JSON.stringify({
        index: { km: [{ id: "km-u1", order: 1, title: {}, stops: ["ka"], tags: [] }] },
        units: { "km-u1": { stops: [{ ...stop("ka", "ក") }], at: 1 } },
      }),
    );
    vi.resetModules();
    const fresh = await import("./readContent");
    expect(fresh.ReadContent.get("ka")?.symbol).toBe("ក");
    expect(fresh.ReadContent.units("km")?.[0].id).toBe("km-u1");
    expect(fresh.ReadContent.courses().map((c) => c.id)).toEqual([]);
    localStorage.removeItem("koda_path_content_v1");
  });
});
