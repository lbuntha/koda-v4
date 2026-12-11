import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("./supportsWebGL");
  vi.doUnmock("three");
  vi.restoreAllMocks();
});

describe("World3D", () => {
  it("shows the fallback and builds nothing when WebGL is missing", async () => {
    const { World3D } = await import("./World3D");
    const build = vi.fn();
    const onReady = vi.fn();
    render(<World3D build={build} label="Duck pond" fallback={<p>flat pond</p>} onReady={onReady} />);
    expect(screen.getByText("flat pond")).toBeTruthy();
    await new Promise((r) => setTimeout(r, 20));
    expect(build).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
  });

  it("leaves no canvas and no running loop after a StrictMode mount and unmount", async () => {
    const raf = vi.spyOn(window, "requestAnimationFrame");
    const { World3D } = await import("./World3D");
    const view = render(
      <StrictMode>
        <World3D build={vi.fn()} label="Duck pond" fallback={<p>flat pond</p>} />
      </StrictMode>,
    );
    view.unmount();
    expect(document.querySelector("canvas")).toBeNull();
    expect(raf).not.toHaveBeenCalled();
  });

  it("falls back and reports when the 3D renderer cannot start", async () => {
    vi.doMock("./supportsWebGL", () => ({ supportsWebGL: () => true }));
    vi.doMock("three", () => ({
      WebGLRenderer: class {
        constructor() {
          throw new Error("no context");
        }
      },
    }));
    const { World3D } = await import("./World3D");
    const onLost = vi.fn();
    render(<World3D build={vi.fn()} label="Duck pond" fallback={<p>flat pond</p>} onLost={onLost} />);
    await waitFor(() => expect(onLost).toHaveBeenCalledTimes(1));
    expect(screen.getByText("flat pond")).toBeTruthy();
  });
});
