import { expect, it, vi } from "vitest";
import { voxCredentials } from "./voxProvider";

it("keeps personal VoxCPM keys on Koda TTS even when an admin configured another host", async () => {
  const shared = vi.fn(async () => ({ url: "https://other.example", key: "shared" }));
  expect(await voxCredentials({ key: "personal", shared: true }, "library", shared))
    .toEqual({ url: "https://tts.learnwithkoda.tech", key: "personal" });
  expect(await voxCredentials({ shared: false }, "library", shared)).toBeNull();
  expect(shared).not.toHaveBeenCalled();
  expect(await voxCredentials({ shared: true }, "library", shared)).toBeNull();
  expect(await voxCredentials({ shared: true }, "library", async () => ({ url: "https://tts.learnwithkoda.tech/", key: "hosted" })))
    .toEqual({ url: "https://tts.learnwithkoda.tech", key: "hosted" });
  expect(await voxCredentials({ shared: true }, "trace", shared))
    .toEqual({ url: "https://other.example", key: "shared" });
});
