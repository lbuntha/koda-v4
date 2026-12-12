import { describe, expect, it } from "vitest";
import { renderActivity } from "../testing";
import { skill as counting } from "../../counting";

describe("Play in 3D", () => {
  it("offers the 3D twin of this lesson when the host has one", async () => {
    const h = renderActivity(counting.activities.orbit, { playIn3D: true });
    await h.press("Play in 3D");
    expect(h.koda.count("ui.playIn3D")).toBe(1);
    h.unmount();
  });

  it("shows nothing when there is no 3D version", () => {
    const h = renderActivity(counting.activities.orbit);
    expect(h.buttons()).not.toContain("Play in 3D");
    h.unmount();
  });
});
