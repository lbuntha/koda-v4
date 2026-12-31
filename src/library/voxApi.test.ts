import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchVoxReaders, orderedFor, voiceLanguage, voxVoice, type VoxVoice } from "./voxApi";

vi.mock("../lib/tutorApi", () => ({ tutorHeaders: async () => ({ Authorization: "Bearer t" }) }));

const v = (name: string): VoxVoice => ({ id: name, name, category: "", description: "" });

afterEach(() => vi.unstubAllGlobals());

describe("Koda Voice voices", () => {
  it("reads a voice's language from its name, when its name says", () => {
    expect(voiceLanguage("Pitou_kh")).toBe("km");
    expect(voiceLanguage("Selana -kh")).toBe("km");
    expect(voiceLanguage("Maya_Narrator_EN")).toBe("en");
    expect(voiceLanguage("Koda")).toBeNull();
    // "kh" inside a word is not a tag.
    expect(voiceLanguage("Khan")).toBeNull();
  });

  it("puts the voices for a book's language first and hides none", () => {
    const all = [v("Koda"), v("Maya_Narrator_EN"), v("Pitou_kh"), v("Selana -kh")];
    expect(orderedFor(all, "km").map((x) => x.name)).toEqual(["Pitou_kh", "Selana -kh", "Koda", "Maya_Narrator_EN"]);
    expect(orderedFor(all, "en").map((x) => x.name)).toEqual(["Maya_Narrator_EN", "Koda", "Pitou_kh", "Selana -kh"]);
  });

  it("asks this app's server, never Koda Voice itself, and never sends a key", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ voices: [v("Koda")] })));
    vi.stubGlobal("fetch", fetchMock);
    await fetchVoxReaders();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/library/voices");
    expect(init.cache).toBe("no-store");
    expect(JSON.stringify(init.headers)).not.toMatch(/vox_live|X-API-Key/i);
  });

  it("carries the server's own reason when it cannot help", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: "Koda Voice took too long. Try a shorter line." } }), { status: 502 })));
    await expect(voxVoice("hello", "abc")).rejects.toThrow("Koda Voice took too long");
  });

  it("says so when the voice returns nothing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array(), { status: 200 })));
    await expect(voxVoice("hello", "abc")).rejects.toThrow("no audio");
  });
});
