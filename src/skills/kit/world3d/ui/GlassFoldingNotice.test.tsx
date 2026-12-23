import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FOLD_AFTER, GlassFoldingNotice } from "./GlassFoldingNotice";

afterEach(() => vi.useRealTimers());

it("says its words, folds to a picture, and a tap says them again", () => {
  vi.useFakeTimers();
  const notice = () => render(<GlassFoldingNotice id="test-rest" icon={null} text="Time to rest soon." />);
  notice();
  expect(screen.getByText("Time to rest soon.")).toBeTruthy();
  act(() => { vi.advanceTimersByTime(FOLD_AFTER); });
  expect(screen.queryByText("Time to rest soon.")).toBeNull();
  // Covered by a panel and back: still folded, and still named for a screen reader.
  cleanup();
  notice();
  expect(screen.queryByText("Time to rest soon.")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Time to rest soon." }));
  expect(screen.getByText("Time to rest soon.")).toBeTruthy();
});
