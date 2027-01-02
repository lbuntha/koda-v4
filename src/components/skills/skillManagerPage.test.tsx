import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const publication = vi.hoisted(() => vi.fn());
vi.mock("../../lib/skillRegistryApi", async (original) => ({
  ...(await original<typeof import("../../lib/skillRegistryApi")>()),
  setSkillPublication: publication,
  fetchSkillLearners: async () => ({ sudoku: 8 }),
}));
vi.mock("../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../lib/sync")>()),
  usePermissions: () => ({ can: () => true }),
  useSession: () => ({ familyId: null }),
}));

import { SkillManagerPage } from "./SkillManagerPage";

/** The list, with only the Thinking Games puzzles: Sudoku is on a later page otherwise. */
const show = () => {
  render(<SkillManagerPage />);
  fireEvent.change(screen.getByLabelText("Search skills"), { target: { value: "puzzles" } });
};

beforeEach(() => {
  localStorage.setItem("koda_skill_board_view", "list");
  publication.mockReset().mockResolvedValue({});
});

it("publishes at once, and Undo puts it back", async () => {
  show();
  const before = screen.getByRole("switch", { name: "Publish Sudoku" }).getAttribute("aria-checked") === "true";
  fireEvent.click(screen.getByRole("switch", { name: "Publish Sudoku" }));
  fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
  await waitFor(() => expect(publication).toHaveBeenCalledTimes(2));
  expect(publication.mock.calls).toEqual([["sudoku", before ? "draft" : "published"], ["sudoku", before ? "published" : "draft"]]);
});

it("names what could not be changed", async () => {
  publication.mockRejectedValue(new Error("offline"));
  show();
  fireEvent.click(screen.getByRole("switch", { name: "Publish Sudoku" }));
  expect((await screen.findByRole("alert")).textContent).toContain("Sudoku");
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});

it("opens a skill beside the list, finds a lesson, steps on and closes", async () => {
  show();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^Sudoku/ })); });
  const panel = screen.getByRole("dialog", { name: "Sudoku" });
  expect(within(panel).getByText("Learners who added it").nextSibling?.textContent).toBe("8");
  fireEvent.click(within(panel).getByRole("tab", { name: /^Lessons/ }));
  fireEvent.change(within(panel).getByLabelText("Search lessons"), { target: { value: "first picture" } });
  expect(within(panel).getByText("Your First Picture Sudoku")).toBeTruthy();
  expect(within(panel).getAllByRole("listitem")).toHaveLength(1);
  fireEvent.click(within(panel).getByRole("button", { name: "Next" }));
  expect(screen.queryByRole("dialog", { name: "Sudoku" })).toBeNull();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("works on a skill in full screen, and the next skill stays that size", async () => {
  show();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^Sudoku/ })); });
  fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
  expect(screen.getByRole("dialog").className).not.toContain("max-w-");
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Next" })); });
  fireEvent.click(screen.getByRole("button", { name: "Exit full screen" }));
  expect(screen.getByRole("dialog").className).toContain("max-w-");
});
