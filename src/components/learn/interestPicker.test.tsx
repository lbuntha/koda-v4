import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { InterestPicker } from "./InterestPicker";
import { SyncEngine } from "../../lib/sync/engine";

vi.mock("../../lib/sync/engine", () => ({ SyncEngine: { recordDoc: vi.fn() } }));

beforeEach(() => localStorage.clear());

it("saves interests for just this learner and allows the choice to be changed", () => {
  const { rerender } = render(<InterestPicker key="mia" learner="mia" />);
  fireEvent.click(screen.getByRole("button", { name: "Animals" }));
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(SyncEngine.recordDoc).toHaveBeenCalledWith("interests", "mia", { topics: ["animals"] }, { learnerId: "mia" });
  fireEvent.click(screen.getByRole("button", { name: "My interests" }));
  expect(screen.getByRole("button", { name: "Animals" }).getAttribute("aria-pressed")).toBe("true");
  rerender(<InterestPicker key="sam" learner="sam" />);
  expect(screen.getByRole("button", { name: "Animals" }).getAttribute("aria-pressed")).toBe("false");
});
