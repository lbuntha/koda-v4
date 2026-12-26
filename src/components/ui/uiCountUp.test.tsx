import { act, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UICountUp } from "./UICountUp";

describe("UICountUp", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("climbs to the value under StrictMode, not stuck at the start", () => {
    // Motion allowed, so it really animates.
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    render(
      <StrictMode>
        <UICountUp value={40} startAt={0} durationMs={500} format={(n) => `+${n} coins`} />
      </StrictMode>,
    );
    expect(screen.getByText("+0 coins")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(screen.getByText("+40 coins")).toBeTruthy();
  });
});
