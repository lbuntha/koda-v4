import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SidebarNav } from "./SidebarNav";
import { ProfilePage } from "./account/ProfilePage";

vi.mock("./navRecord", async (load) => ({
  ...await load<typeof import("./navRecord")>(),
  useNavItems: () => [
    { id: "profile", label: "Profile" },
    { id: "settings", label: "Settings" },
  ],
}));

vi.mock("../lib/sync", async (load) => ({
  ...await load<typeof import("../lib/sync")>(),
  useSession: () => ({ role: "parent", displayName: "Sam", username: "sam" }),
  usePermissions: () => ({ can: () => false }),
}));

vi.mock("../lib/profileStats", async (load) => ({
  ...await load<typeof import("../lib/profileStats")>(),
  fetchProfileStats: async () => null,
}));

it("opens settings from Profile and keeps Profile selected in the sidebar", () => {
  const navigate = vi.fn();
  const { unmount } = render(<ProfilePage onNavigate={navigate} />);
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  expect(navigate).toHaveBeenCalledWith("settings");
  unmount();

  render(<SidebarNav activeTab="settings" onSelectTab={navigate} />);
  expect(screen.queryByText("Settings")).toBeNull();
  expect(screen.getByText("Profile").closest('[aria-current="page"]')).toBeTruthy();
});
