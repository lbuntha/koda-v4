import { describe, expect, it } from "vitest";
import { mergePlayTime, totalSeconds } from "./playTimeMerge";

describe("study time across devices", () => {
  it("keeps each device's larger reading on the same day and sums them", () => {
    const merged = mergePlayTime({ day: "2026-12-02", devices: { phone: 600, tab: 100 } }, { day: "2026-12-02", devices: { tab: 900 } });
    expect(merged).toEqual({ day: "2026-12-02", devices: { phone: 600, tab: 900 } });
    expect(totalSeconds(merged, "2026-12-02")).toBe(1500);
    expect(totalSeconds(merged, "2026-12-03")).toBe(0);
  });

  it("lets a new day replace yesterday", () => {
    expect(mergePlayTime({ day: "2026-12-01", devices: { tab: 5000 } }, { day: "2026-12-02", devices: { tab: 60 } })).toEqual({
      day: "2026-12-02",
      devices: { tab: 60 },
    });
  });
});
