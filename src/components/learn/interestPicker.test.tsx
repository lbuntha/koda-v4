import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { InterestPicker } from "./InterestPicker";
import { SyncEngine } from "../../lib/sync/engine";

vi.mock("../../lib/sync/engine", () => ({ SyncEngine: { recordDoc: vi.fn() } }));

beforeEach(() => localStorage.clear());

it("saves interests for just this learner and allows the choice to be changed", () => {
  const { rerender } = render(<InterestPicker key="mia" learner="mia" />);
  fireEvent.click(screen.getByRole("button", { name: "My interests" }));
  fireEvent.click(screen.getByRole("button", { name: "Animals" }));
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(SyncEngine.recordDoc).toHaveBeenCalledWith("interests", "mia", { topics: ["animals"] }, { learnerId: "mia" });
  fireEvent.click(screen.getByRole("button", { name: "My interests" }));
  expect(screen.getByRole("button", { name: "Animals" }).getAttribute("aria-pressed")).toBe("true");
  rerender(<InterestPicker key="sam" learner="sam" />);
  fireEvent.click(screen.getByRole("button", { name: "My interests" }));
  expect(screen.getByRole("button", { name: "Animals" }).getAttribute("aria-pressed")).toBe("false");
});

it("limits the learner to five choices and discards cancelled edits", () => {
  render(<InterestPicker learner="mia" />);
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  click("My interests");
  for (const topic of ["Animals", "Nature", "Food", "Drawing", "Shapes"]) click(topic);
  expect(screen.getByRole("button", { name: "Numbers" }).hasAttribute("disabled")).toBe(true);
  click("Animals");
  click("Numbers");
  click("Cancel");
  click("My interests");
  expect(screen.getByRole("button", { name: "Numbers" }).getAttribute("aria-pressed")).toBe("false");
});
