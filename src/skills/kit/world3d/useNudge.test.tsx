import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNudge } from "./useNudge";

describe("useNudge", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows a titled nudge that pops again for the same words and fades by itself", () => {
    const { result } = renderHook(() => useNudge(1000));
    act(() => result.current.nudge("You already counted that duck."));
    const first = result.current.speech;
    expect(first).toMatchObject({ tone: "nudge", text: "You already counted that duck." });
    expect(first?.title).toBeTruthy();
    act(() => result.current.nudge("You already counted that duck."));
    expect(result.current.speech?.key).not.toBe(first?.key);
    act(() => vi.advanceTimersByTime(1100));
    expect(result.current.speech).toBeNull();
  });
});
