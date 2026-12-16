import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DANCE_LENGTH, SHOW_MS } from "../../skills/kit/world3d/activities/dance";
import { DanceBreak } from "./DanceBreak";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const style = { id: "test", moves: ["jump", "wave"] } as const;
const watch = () => act(() => { vi.advanceTimersByTime(SHOW_MS); });

describe("Dance with Koda", () => {
  it("shows one move at a time, waits for the child, then cheers and offers the plan", () => {
    const onDance = vi.fn();
    const onPose = vi.fn();
    const onDone = vi.fn();
    const onPlan = vi.fn();
    render(<DanceBreak style={style} onDance={onDance} onPose={onPose} onDone={onDone} onPlan={onPlan} />);
    for (let i = 0; i < DANCE_LENGTH; i++) {
      expect(onDance).toHaveBeenCalledTimes(i + 1);
      const did = screen.getByRole("button", { name: "I did it!" });
      expect(did).toHaveProperty("disabled", true);
      watch();
      expect(did).toHaveProperty("disabled", false);
      fireEvent.click(did);
    }
    expect(screen.getByRole("status").textContent).toBe("Great break! Ready to learn?");
    expect(onPose).toHaveBeenCalledWith("celebrating");
    expect(onDone).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Go to Today's plan" }));
    expect(onPlan).toHaveBeenCalled();
  });

  it("shows the same move again on request, and redraws do not restart the show", () => {
    const onDance = vi.fn();
    const view = render(<DanceBreak style={style} onDance={onDance} onPose={vi.fn()} onDone={vi.fn()} />);
    const first = onDance.mock.calls[0][0];
    view.rerender(<DanceBreak style={style} onDance={onDance} onPose={vi.fn()} onDone={vi.fn()} />);
    expect(onDance).toHaveBeenCalledTimes(1);
    watch();
    fireEvent.click(screen.getByRole("button", { name: "Show me again" }));
    expect(onDance).toHaveBeenCalledTimes(2);
    expect(onDance.mock.calls[1][0]).toBe(first);
  });

  it("can dance again from the end", () => {
    const onDance = vi.fn();
    render(<DanceBreak style={style} onDance={onDance} onPose={vi.fn()} onDone={vi.fn()} />);
    for (let i = 0; i < DANCE_LENGTH; i++) {
      watch();
      fireEvent.click(screen.getByRole("button", { name: "I did it!" }));
    }
    fireEvent.click(screen.getByRole("button", { name: "Dance again" }));
    expect(screen.getByRole("button", { name: "I did it!" })).toBeTruthy();
    expect(onDance).toHaveBeenCalledTimes(DANCE_LENGTH + 1);
  });
});
