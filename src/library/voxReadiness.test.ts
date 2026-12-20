import { afterEach, expect, it, vi } from "vitest";
import { voxReadinessError } from "./voxReadiness";

afterEach(() => { vi.unstubAllGlobals(); });

it.each([
  [{ ready: true, provider: "voxcpm" }, null],
  [{ ready: true, provider: "mock" }, /mock mode/],
  [{ ready: true, model: "MockTTS" }, /mock mode/],
  [{ ready: false }, /loading/],
] as const)("checks Vox readiness for %j", async (body, expected) => {
  vi.stubGlobal("fetch", async () => Response.json(body));
  const error = await voxReadinessError("https://vox.example");
  if (expected) expect(error).toMatch(expected);
  else expect(error).toBeNull();
});

it("supports older servers without a readiness endpoint", async () => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
  expect(await voxReadinessError("https://vox.example")).toBeNull();
});

it("explains when the server cannot connect", async () => {
  vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
  expect(await voxReadinessError("https://vox.example")).toMatch(/connection/);
});
