import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GlassFlashButton } from "./GlassFlashButton";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("says its name, folds to the icon, and says the new name when it changes", () => {
  const { container, rerender } = render(<GlassFlashButton icon={null} label="Whole library" onClick={() => {}} />);
  const open = () => container.querySelector("[data-open]")!.getAttribute("data-open");
  expect(open()).toBe("true");
  act(() => { vi.advanceTimersByTime(3000); });
  expect(open()).toBe("false");
  expect(screen.getByRole("button", { name: "Whole library" })).toBeTruthy();
  rerender(<GlassFlashButton icon={null} label="Back to Koda" onClick={() => {}} />);
  expect(open()).toBe("true");
  act(() => { vi.advanceTimersByTime(3000); });
  expect(open()).toBe("false");
});
