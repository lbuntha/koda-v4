import { afterEach, describe, expect, it, vi } from "vitest";
import { styledSpeech, voxStyles, VoxRefused } from "./voxSpeech";

const HOST = { url: "https://voice.test", key: "k" };
const LINE = { text: "Hello", voiceId: "warm-woman", style: "calm" };
const serve = (answer: (path: string, init: RequestInit) => Response) => {
  const calls: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const path = url.replace(HOST.url, "");
    calls.push(`${init.method ?? "GET"} ${path}`);
    return answer(path, init);
  }));
  return calls;
};

afterEach(() => vi.unstubAllGlobals());

describe("Koda Voice styles", () => {
  it("lists the service's own styles, and none when it cannot say", async () => {
    serve(() => Response.json({ styles: [{ id: "calm", name: "Calm", name_km: "ស្ងប់" }, { id: "Bad id" }] }));
    expect(await voxStyles(HOST.url)).toEqual([{ id: "calm", name: "Calm", nameKm: "ស្ងប់" }]);
    serve(() => new Response("", { status: 404 }));
    expect(await voxStyles(HOST.url)).toEqual([]);
  });

  it("asks for a line in a style, waits for it, then fetches the WAV", async () => {
    let looks = 0;
    let asked: unknown;
    const calls = serve((path, init) => {
      if (path === "/api/studio/speech") { asked = JSON.parse(String(init.body)); return Response.json({ id: "j1", status: "queued" }); }
      if (path === "/api/studio/jobs/j1") return Response.json(++looks < 2 ? { id: "j1", status: "running" } : { id: "j1", status: "completed", result: { id: "a1" } });
      return new Response("wav");
    });
    const reply = await styledSpeech(HOST, LINE, new AbortController().signal, 1);
    expect(await reply.text()).toBe("wav");
    expect(asked).toMatchObject({ text: "Hello", voice: "warm-woman", style: "calm" });
    expect(calls.at(-1)).toBe("GET /api/studio/audio/a1?format=wav");
  });

  it("passes on the service's reason, and drops a job nobody waits for", async () => {
    serve(() => Response.json({ id: "j1", status: "failed", error: "Monthly limit reached." }));
    await expect(styledSpeech(HOST, LINE, new AbortController().signal, 1)).rejects.toThrow(new VoxRefused("Monthly limit reached."));
    const calls = serve(() => Response.json({ id: "j2", status: "running" }));
    const stop = new AbortController();
    setTimeout(() => stop.abort(), 20);
    await expect(styledSpeech(HOST, LINE, stop.signal, 5)).rejects.toThrow();
    expect(calls).toContain("DELETE /api/studio/jobs/j2");
  });
});
