import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ProfilePage } from "./ProfilePage";

const viewer = { role: "child", learnerId: "mia", learnerName: "Mia", learnerBirthYear: undefined as number | undefined };
vi.mock("../../lib/sync", async (original) => ({
  ...await original<typeof import("../../lib/sync")>(),
  useSession: () => viewer,
  usePermissions: () => ({ can: () => false }),
}));
vi.mock("../../lib/profileStats", async (original) => ({
  ...await original<typeof import("../../lib/profileStats")>(),
  fetchProfileStats: async () => null,
}));

it.each([5, 7, 8, 12, undefined])("uses the recorded age %s for presentation and keeps preferences available", (age) => {
  viewer.learnerBirthYear = age ? new Date().getFullYear() - age : undefined;
  const { container } = render(<ProfilePage />);
  const young = age !== undefined && age <= 7;
  expect(Boolean(container.querySelector('header img[src*="koda-full-"]'))).toBe(young);
  const account = container.querySelector("details");
  expect(Boolean(account)).toBe(young);
  if (account) {
    expect(account.open).toBe(false);
    fireEvent.click(account.querySelector("summary")!);
    expect(account.open).toBe(true);
  }
  expect(screen.getByRole("combobox")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "My interests" }));
  expect(screen.getByRole("button", { name: "Animals" })).toBeTruthy();
});

it("keeps interests off an adult profile", () => {
  const adult = { ...viewer, role: "parent", learnerId: "", learnerBirthYear: undefined };
  const previous = { ...viewer };
  try {
    Object.assign(viewer, adult);
    render(<ProfilePage />);
    expect(screen.queryByRole("button", { name: "My interests" })).toBeNull();
  } finally {
    Object.assign(viewer, previous);
  }
});
