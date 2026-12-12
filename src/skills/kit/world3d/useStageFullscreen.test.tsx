import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useStageFullscreen } from "./useStageFullscreen";

type Page = { requestFullscreen?: () => Promise<void> };
const page = document.documentElement as unknown as Page;
const doc = document as unknown as { fullscreenElement: Element | null; exitFullscreen?: () => Promise<void> };
/** A browser with real fullscreen. */
function withFullscreen(refuse = false) {
  let asked = 0;
  const set = (el: Element | null) => {
    Object.defineProperty(document, "fullscreenElement", { value: el, configurable: true });
    document.dispatchEvent(new Event("fullscreenchange"));
  };
  page.requestFullscreen = () => {
    asked += 1;
    if (refuse) return Promise.reject(new Error("no"));
    set(document.documentElement);
    return Promise.resolve();
  };
  doc.exitFullscreen = () => {
    set(null);
    return Promise.resolve();
  };
  return { asked: () => asked, set };
}

afterEach(() => {
  delete page.requestFullscreen;
  delete doc.exitFullscreen;
  Object.defineProperty(document, "fullscreenElement", { value: null, configurable: true });
});

describe("useStageFullscreen", () => {
  it("fills the screen itself where the browser has no fullscreen (iPhone), and exits", () => {
    const { result } = renderHook(() => useStageFullscreen());
    expect(result.current.full).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.full).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    act(() => result.current.toggle());
    expect(result.current.full).toBe(false);
    expect(document.body.style.overflow).toBe("");
  });

  it("Escape leaves the filled screen", () => {
    const { result } = renderHook(() => useStageFullscreen());
    act(() => result.current.toggle());
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(result.current.full).toBe(false);
  });

  it("puts the whole page in fullscreen, not the stage, so popups still show", async () => {
    const browser = withFullscreen();
    const { result } = renderHook(() => useStageFullscreen());
    await act(async () => result.current.toggle());
    expect(browser.asked()).toBe(1);
    expect(document.fullscreenElement).toBe(document.documentElement);
    expect(result.current.full).toBe(true);
    await act(async () => result.current.toggle());
    expect(document.fullscreenElement).toBeNull();
    expect(result.current.full).toBe(false);
  });

  it("leaving fullscreen with the browser's own gesture shrinks the stage too", async () => {
    const browser = withFullscreen();
    const { result } = renderHook(() => useStageFullscreen());
    await act(async () => result.current.toggle());
    act(() => browser.set(null));
    expect(result.current.full).toBe(false);
  });

  it("still fills the screen when the browser refuses", async () => {
    withFullscreen(true);
    const { result } = renderHook(() => useStageFullscreen());
    await act(async () => result.current.toggle());
    expect(result.current.full).toBe(true);
  });

  it("leaves fullscreen when the lesson closes", async () => {
    withFullscreen();
    const { result, unmount } = renderHook(() => useStageFullscreen());
    await act(async () => result.current.toggle());
    unmount();
    expect(document.fullscreenElement).toBeNull();
  });
});
