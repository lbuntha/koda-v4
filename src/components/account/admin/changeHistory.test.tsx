import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const request = vi.fn();
vi.mock("../../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../../lib/sync")>()),
  accessToken: async () => "token",
  request: (...args: unknown[]) => request(...args),
}));

import { ChangeHistory } from "./ChangeHistory";

const change = (over: object) => ({ id: "sh_1", label: "Open signup", by: "Koda owner", at: "2026-12-26T10:00:00Z", from: true, to: false, canUndo: true, ...over });

beforeEach(() => request.mockReset());

it("says who changed what, and takes it back", async () => {
  request.mockResolvedValueOnce({ changes: [change({}), change({ id: "sh_2", label: "Gemini key", from: null, to: null, canUndo: false })], next: null });
  const undone = vi.fn();
  render(<ChangeHistory onUndone={undone} />);
  expect(await screen.findByText("On → Off")).toBeTruthy();
  expect(screen.getByText("Changed")).toBeTruthy();
  expect(screen.getAllByRole("button")).toHaveLength(1);

  request.mockResolvedValueOnce({ id: "account.signupOpen", value: true }).mockResolvedValueOnce({ changes: [], next: null });
  fireEvent.click(screen.getByRole("button", { name: "Undo the change to Open signup" }));
  await waitFor(() => expect(undone).toHaveBeenCalledWith({ id: "account.signupOpen", value: true }));
  expect(await screen.findByText("No changes yet.")).toBeTruthy();
});

it("goes on to older changes from where the page ended", async () => {
  request.mockResolvedValueOnce({ changes: [change({})], next: "2026-12-26T10:00:00Z" });
  render(<ChangeHistory onUndone={vi.fn()} />);
  request.mockResolvedValueOnce({ changes: [change({ id: "sh_0", label: "Maintenance" })], next: null });
  fireEvent.click(await screen.findByText("Show older changes"));
  expect(await screen.findByText("Maintenance")).toBeTruthy();
  expect(screen.getByText("Open signup")).toBeTruthy();
  expect(request.mock.calls[1][0]).toContain("before=2026-12-26T10%3A00%3A00Z");
});
