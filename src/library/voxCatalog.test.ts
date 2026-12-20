import { expect, it, vi, afterEach } from "vitest";
import { voiceCatalog, localVoiceAccess } from "./voxCatalog";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("merges saved profiles once and does not expose transcript or recording data", () => {
  const profile = { id: "p_1", name: "Pitou_kh", transcript: "private", instruction: "private" };
  const voices = voiceCatalog([{ voice_id: "warm-woman", settings: {} },
    { voice_id: "p_1", settings: { cfg_value: 2 } }], [profile]);
  expect(voices.map(v => v.group)).toEqual(["ready", "saved"]);
  expect(JSON.stringify(voices)).not.toContain("private");
  expect(voiceCatalog([], [profile], true)[0]).toMatchObject({ id: "local:p_1", group: "local" });
  expect(voiceCatalog([], [{ id: "../bad" }], true)).toEqual([]);
});

it("allows only the opted-in account in development", async () => {
  vi.stubEnv("VOX_LOCAL_OWNER_EMAIL", "a@example.com");
  vi.stubGlobal("fetch", async () => Response.json({ email: "b@example.com" }));
  expect(await localVoiceAccess("http://localhost", "test")).toBe(false);
  vi.stubEnv("VOX_LOCAL_OWNER_EMAIL", "b@example.com");
  expect(await localVoiceAccess("http://localhost", "test")).toBe(true);
  vi.stubEnv("NODE_ENV", "production");
  expect(await localVoiceAccess("http://localhost", "test")).toBe(false);
});
