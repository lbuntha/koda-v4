import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A skill's Khmer voice on the device: fetched with a deadline, remembered for
 * the next visit, played by the same lookup English uses, and never in the way.
 */

let language = "km";
let played: string[] = [];
const fetchMock = vi.fn();

const LIST = {
  updatedAt: "2026-11-30T00:00:00Z",
  lines: [
    { text: "ប៉ះម្ដងមួយៗ។", clipId: "a".repeat(64), group: null },
    { text: "ល្អណាស់!", clipId: "b".repeat(64), group: "correct" },
  ],
};

beforeEach(() => {
  vi.resetModules();
  delete (globalThis as Record<symbol, unknown>)[Symbol.for("koda.voiceClips")];
  localStorage.clear();
  language = "km";
  played = [];
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal(
    "Audio",
    class {
      playbackRate = 1;
      play = vi.fn(async () => undefined);
      pause = vi.fn();
      addEventListener = vi.fn();
      constructor(src: string) {
        played.push(src);
      }
    },
  );
  vi.doMock("./i18n", async (orig) => ({ ...(await orig<object>()), currentLanguage: () => language }));
  vi.doMock("./sync/session", () => ({ accessToken: async () => "token" }));
  vi.doMock("../library/clips", () => ({ clipUrl: async (id: string) => `blob:${id.slice(0, 1)}` }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock("./i18n");
  vi.doUnmock("./sync/session");
  vi.doUnmock("../library/clips");
});

const ok = (body: unknown) => ({ ok: true, json: async () => body });

const load = async () => {
  const voice = await import("./skillVoice");
  const clips = await import("./voiceClips");
  return { ...voice, ...clips };
};

describe("loadSkillVoice", () => {
  it("plays an approved Khmer line by its own words, and Khmer praise in a Khmer round", async () => {
    fetchMock.mockResolvedValue(ok(LIST));
    const { loadSkillVoice, playClip, playReaction } = await load();

    expect(await loadSkillVoice("counting", "km")).toEqual({ total: 2, ready: 2 });
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/skill-voice\/counting\/km$/);

    expect(playClip("ប៉ះម្ដងមួយៗ។")).toBe(true);
    expect(playReaction("correct", 1, "counting")).toBe(true);
    expect(played).toEqual(["blob:a", "blob:b"]);
  });

  it("keeps the praise to its own language and skill", async () => {
    fetchMock.mockResolvedValue(ok(LIST));
    const { loadSkillVoice, playReaction } = await load();
    await loadSkillVoice("counting", "km");

    expect(playReaction("correct", 1, "addition")).toBe(false);
    language = "en";
    expect(playReaction("correct", 1, "counting")).toBe(false);
  });

  it("uses the list this device saved last time when the network is gone", async () => {
    fetchMock.mockResolvedValue(ok(LIST));
    await (await load()).loadSkillVoice("counting", "km");

    vi.resetModules();
    delete (globalThis as Record<symbol, unknown>)[Symbol.for("koda.voiceClips")];
    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new TypeError("offline"));
    const { loadSkillVoice, playClip } = await load();

    expect(await loadSkillVoice("counting", "km")).toEqual({ total: 2, ready: 2 });
    expect(playClip("ប៉ះម្ដងមួយៗ។")).toBe(true);
  });

  it("plays English recorded in Studio", async () => {
    language = "en";
    fetchMock.mockResolvedValue(ok({ ...LIST, lines: [{ text: "Find the cat.", clipId: "c".repeat(64), group: null }, { text: "Yes!", clipId: "d".repeat(64), group: "correct" }] }));
    const { loadSkillVoice, playClip, playReaction } = await load();
    expect((await loadSkillVoice("prek-words", "en")).ready).toBe(2);
    expect(playClip("Find the cat.")).toBe(true);
    expect(playReaction("correct", 1, "prek-words")).toBe(true);
    expect(played).toEqual(["blob:c", "blob:d"]);
  });

  it("a skill that teaches English speaks its English recordings to a Khmer child", async () => {
    fetchMock.mockResolvedValue(ok({ ...LIST, lines: [{ text: "Find the cat.", clipId: "c".repeat(64), group: null }] }));
    const { loadSkillVoice, playClip } = await load();
    const { registerMessages } = await import("./i18n");
    registerMessages("en", { skills: { "prek-words": { find: "Find" } } });
    await loadSkillVoice("prek-words", "km");
    expect(String(fetchMock.mock.calls[0][0])).toContain("/skill-voice/prek-words/en");
    expect(playClip("Find the cat.")).toBe(true);
  });

  it("brings and plays the shared voice's English recordings", async () => {
    language = "en";
    fetchMock.mockResolvedValue(ok({ ...LIST, lines: [{ text: "Left", clipId: "c".repeat(64), group: null }] }));
    const { loadSkillVoice, playClip } = await load();
    expect((await loadSkillVoice("common", "en")).ready).toBe(1);
    expect(playClip("Left")).toBe(true);
    expect(played).toEqual(["blob:c"]);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/skill-voice/common/en");
  });

  it("never throws: no list and no saved copy just leaves the old voice in place", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
    const { loadSkillVoice, playClip } = await load();
    expect(await loadSkillVoice("counting", "km")).toEqual({ total: 0, ready: 0 });
    expect(playClip("ប៉ះម្ដងមួយៗ។")).toBe(false);
  });

  it("skips a line whose recording cannot reach the device", async () => {
    vi.doMock("../library/clips", () => ({ clipUrl: async (id: string) => (id.startsWith("a") ? null : `blob:${id[0]}`) }));
    fetchMock.mockResolvedValue(ok(LIST));
    const { loadSkillVoice, playClip } = await load();
    expect(await loadSkillVoice("counting", "km")).toEqual({ total: 2, ready: 1 });
    expect(playClip("ប៉ះម្ដងមួយៗ។")).toBe(false);
  });

  it("lets a round wait for saved clips, but never longer than the cap", async () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));
    const { whenSkillVoiceReady } = await load();
    const started = Date.now();
    await whenSkillVoiceReady("counting", "km", 50);
    expect(Date.now() - started).toBeLessThan(1000);
    // English with nothing recorded on the device never waits.
    await expect(whenSkillVoiceReady("counting", "en")).resolves.toBeUndefined();
  });

  it("registers the device's saved copy before the network answers", async () => {
    localStorage.setItem("koda_skill_voice_v1:counting:km", JSON.stringify(LIST));
    fetchMock.mockReturnValue(new Promise(() => undefined));
    const { whenSkillVoiceReady, playClip } = await load();
    await whenSkillVoiceReady("counting", "km", 5_000);
    expect(playClip("ប៉ះម្ដងមួយៗ។")).toBe(true);
  });

  it("gives every skill the shared Khmer praise, mixed with its own", async () => {
    const common = { updatedAt: "x", lines: [{ text: "ពូកែណាស់!", clipId: "c".repeat(64), group: "correct" }] };
    fetchMock.mockImplementation(async (url: string) => ok(String(url).includes("/common/") ? common : LIST));
    const { loadSkillVoice, playReaction } = await load();
    await loadSkillVoice("common", "km");
    expect(playReaction("correct", 1, "addition")).toBe(true);
    expect(played.at(-1)).toBe("blob:c");

    await loadSkillVoice("counting", "km");
    const heard = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      playReaction("correct", 1, "counting");
      heard.add(played.at(-1)!);
    }
    expect(heard).toEqual(new Set(["blob:b", "blob:c"]));
  });

  it("keeps a Khmer recording out of English rounds, even for the same characters", async () => {
    fetchMock.mockResolvedValue(ok({ updatedAt: "x", lines: [{ text: "7", clipId: "d".repeat(64), group: null }] }));
    const { loadSkillVoice, playClip, clipUrl } = await load();
    await loadSkillVoice("common", "km");
    expect(clipUrl("7")).toBeUndefined();
    expect(playClip("7")).toBe(true);
    language = "en";
    expect(playClip("7")).toBe(false);
  });

  it("lets a skill's own line win over the shared one", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      ok({ updatedAt: "x", lines: [{ text: "មួយ", clipId: (String(url).includes("/common/") ? "c" : "a").repeat(64), group: null }] }),
    );
    const { loadSkillVoice, playClip } = await load();
    await loadSkillVoice("counting", "km");
    await loadSkillVoice("common", "km");
    playClip("មួយ");
    expect(played.at(-1)).toBe("blob:a");
  });
});
