import { describe, expect, it } from "vitest";

import { artAvatarId, diceBearAvatar } from "./avatar";

describe("avatar references", () => {
  it("still reads an Image Studio picture saved earlier", () => {
    expect(artAvatarId("art:avatar-fox")).toBe("avatar-fox");
  });

  it("keeps legacy DiceBear seeds unchanged", () => {
    expect(artAvatarId("a_legacy_seed")).toBeUndefined();
    expect(diceBearAvatar("a_legacy_seed")).toContain("seed=a_legacy_seed");
  });
});
