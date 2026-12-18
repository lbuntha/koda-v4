import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const request = vi.fn();
vi.mock("../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../lib/sync")>()),
  accessToken: async () => "token",
  refreshSystem: vi.fn(),
  request: (...args: unknown[]) => request(...args),
  usePermissions: () => ({ can: () => true }),
}));

import { SystemPanel } from "./AdminPage";

const row = (id: string, value: string, options?: string[]) => ({
  id, group: "Koda World", label: id, description: "", type: "text", value, isSet: true, hint: null, updatedAt: null, options,
});

describe("Admin settings with choices", () => {
  it("shows a dropdown of only the allowed values and saves the one picked", async () => {
    request.mockImplementation(async (_path: string, options?: { method?: string; body?: { value: string } }) => {
      if (options?.method === "PATCH") return row("presence.outsideSeconds", options.body!.value, ["5", "15", "30"]);
      return { settings: [row("presence.outsideSeconds", "15", ["5", "15", "30"]), row("site.notice", "hello")] };
    });
    render(<SystemPanel show="switches" />);
    const select = await screen.findByTestId("setting-select-presence.outsideSeconds");
    expect(select.tagName).toBe("SELECT");
    expect([...(select as HTMLSelectElement).options].map((o) => o.value)).toEqual(["5", "15", "30"]);
    expect(screen.getByDisplayValue("hello").tagName).toBe("INPUT");
    fireEvent.change(select, { target: { value: "30" } });
    await waitFor(() => expect(request).toHaveBeenCalledWith(
      "/system/settings/presence.outsideSeconds", expect.objectContaining({ method: "PATCH", body: { value: "30" } }),
    ));
  });
});
