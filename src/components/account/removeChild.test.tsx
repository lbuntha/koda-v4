import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const request = vi.fn();
vi.mock("../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../lib/sync")>()),
  accessToken: async () => "token",
  request: (...args: unknown[]) => request(...args),
  usePermissions: () => ({ can: () => true }),
}));
vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));
vi.mock("./FamilyPinCard", () => ({ FamilyPinCard: () => null }));

import { Billing, FREE_ENTITLEMENTS } from "../../lib/billing";
import { LearnersPage } from "./LearnersPage";

/** Free is one child: removing them must make room at once, without a reload. */
it("removes a child after asking, then lets the parent add another", async () => {
  let children = [{ id: "l1", displayName: "Mia", avatarSeed: "s", birthYear: 2018, createdAt: "2026-11-01T00:00:00Z", hasActiveCode: false }];
  request.mockImplementation(async (path: string, options?: { method?: string }) => {
    if (options?.method === "DELETE") children = [];
    return path === "/learners" ? { learners: children } : {};
  });
  const refresh = vi.spyOn(Billing, "refresh").mockResolvedValue(FREE_ENTITLEMENTS);
  const onAddChild = vi.fn();
  render(<LearnersPage onAddChild={onAddChild} />);

  await screen.findByText("Mia");
  expect(screen.getByText(/The Free plan is for 1 child/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  fireEvent.click(await screen.findByRole("button", { name: "Remove child" }));
  expect(request).not.toHaveBeenCalledWith("/learners/l1", expect.objectContaining({ method: "DELETE" }));
  fireEvent.click(await screen.findByRole("button", { name: "Remove child" }));

  expect(await screen.findByText("Mia was removed.")).toBeTruthy();
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  await waitFor(() => expect(screen.queryByText(/The Free plan is for 1 child/)).toBeNull());
  fireEvent.click(screen.getAllByRole("button", { name: "Add child" })[0]);
  expect(onAddChild).toHaveBeenCalled();
});
