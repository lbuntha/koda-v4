import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { OPENAI_VOICES, openaiVoice } from "./openaiVoice";

vi.mock("../lib/tutorApi", () => ({ tutorHeaders: async () => ({ Authorization: "Bearer t" }) }));

afterEach(() => vi.unstubAllGlobals());

describe("ChatGPT voices", () => {
  it("sends the line, the voice and the language to this app's server", async () => {
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    vi.stubGlobal("fetch", fetchMock);
    await openaiVoice("ថ្ងៃដំបូង", "marin", "km");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/library/voice/openai");
    expect(JSON.parse(String(init.body))).toEqual({ text: "ថ្ងៃដំបូង", voice: "marin", language: "km" });
  });

  it("carries the reason ChatGPT gave, since a bad key and an empty balance need different fixes", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: "ChatGPT answered 401. Incorrect API key" } }), { status: 502 })));
    await expect(openaiVoice("hello", "marin", "en")).rejects.toThrow("Incorrect API key");
  });

  it("says so when the voice returns nothing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array(), { status: 200 })));
    await expect(openaiVoice("hello", "marin", "en")).rejects.toThrow("no audio");
  });

  it("offers exactly the voices the server will accept", () => {
    // The server refuses a name it does not know, so a voice on this list and not
    // there would be a menu item that always fails.
    const server = readFileSync("server.ts", "utf8");
    const listed = /const OPENAI_LIBRARY_VOICES = \[([^\]]+)\]/.exec(server)?.[1].match(/"([a-z]+)"/g)?.map((q) => q.replaceAll('"', ""));
    expect(listed).toBeTruthy();
    expect([...OPENAI_VOICES.map((v) => v.id)].sort()).toEqual([...listed!].sort());
  });
});
