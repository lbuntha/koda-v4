import { expect, it } from "vitest";
import { voiceCatalog } from "./voxCatalog";

it("merges saved profiles once and does not expose transcript or recording data", () => {
  const profile = { id: "p_1", name: "Pitou_kh", transcript: "private", instruction: "private" };
  const voices = voiceCatalog([{ voice_id: "warm-woman", settings: {} },
    { voice_id: "p_1", settings: { cfg_value: 2 } }], [profile]);
  expect(voices.map(v => v.group)).toEqual(["ready", "saved"]);
  expect(JSON.stringify(voices)).not.toContain("private");
  expect(voiceCatalog([], [{ id: "../bad" }])).toEqual([]);
});
