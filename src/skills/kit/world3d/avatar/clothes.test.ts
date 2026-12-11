import { describe, expect, it } from "vitest";
import { KODA_AVATAR_IDS } from "../../../../lib/kodaAvatarIds";
import { AVATAR_CLOTHES } from "./clothes";

describe("avatar clothes", () => {
  it("dresses every Koda a child can choose", () => {
    for (const id of KODA_AVATAR_IDS) {
      const set = AVATAR_CLOTHES[id];
      expect(set, id).toBeDefined();
      for (const colour of Object.values(set)) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
