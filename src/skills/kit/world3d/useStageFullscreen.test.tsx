import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useStageFullscreen } from "./useStageFullscreen";

describe("useStageFullscreen", () => {
  it("fills the screen itself where the browser has no fullscreen for elements (iPhone), and exits", () => {
    const el = document.createElement("div");
    const { result } = renderHook(() => useStageFullscreen({ current: el }));
    expect(result.current.full).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.full).toBe(true);
    expect(result.current.filling).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    act(() => result.current.toggle());
    expect(result.current.full).toBe(false);
    expect(document.body.style.overflow).toBe("");
  });

  it("Escape leaves the filled screen", () => {
    const el = document.createElement("div");
    const { result } = renderHook(() => useStageFullscreen({ current: el }));
    act(() => result.current.toggle());
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(result.current.full).toBe(false);
  });

  it("uses the real fullscreen when the browser has it", async () => {
    const el = document.createElement("div");
    let asked = 0;
    (el as unknown as { requestFullscreen: () => Promise<void> }).requestFullscreen = () => {
      asked += 1;
      return Promise.resolve();
    };
    const { result } = renderHook(() => useStageFullscreen({ current: el }));
    await act(async () => result.current.toggle());
    expect(asked).toBe(1);
    expect(result.current.filling).toBe(false);
  });
});
