import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.fn();
vi.mock("../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../lib/sync")>()),
  accessToken: async () => "token",
  refreshSystem: vi.fn(),
  request: (...args: unknown[]) => request(...args),
  usePermissions: () => ({ can: () => true }),
}));
vi.mock("./ScoringPage", () => ({ ScoringPage: () => <p>stars panel</p> }));
vi.mock("./BillingPage", () => ({ BillingPage: () => <p>plans panel</p> }));
vi.mock("./ApiKeysPanel", () => ({ ApiKeysPanel: () => <p>keys panel</p> }));
vi.mock("./ContentOwnersPanel", () => ({ ContentOwnersPanel: () => <p>owners panel</p> }));
vi.mock("../learn/DiscoveryAdminPanel", () => ({ DiscoveryAdminPanel: () => <p>discovery panel</p> }));
vi.mock("../../rebus/admin/RebusAdminPanel", () => ({ RebusAdminPanel: () => <p>rebus panel</p> }));

import { AdminPage } from "./AdminPage";

const row = (over: { id: string } & Record<string, unknown>) => ({
  label: String(over.id), description: "", type: "bool", value: true, default: true, options: null, more: false, screen: null, tab: "system", ...over,
});
const ROWS = [
  row({ id: "account.signupOpen", label: "Open signup" }),
  row({ id: "world.houseVisits", label: "Friends can visit", tab: "world" }),
  row({ id: "presence.outsideSeconds", label: "Check friends every", tab: "world", more: true, type: "text", value: "15", default: "15", options: ["5", "15", "30"] }),
  row({ id: "ai.chat", label: "Old helper", screen: "none" }),
  row({ id: "push.enabled", label: "Phone messages", tab: "notifications", screen: "notifications" }),
];

beforeEach(() => {
  request.mockReset();
  request.mockImplementation(async (path: string, options?: { method?: string; body?: { value: unknown } }) => {
    if (options?.method !== "PATCH") return { settings: ROWS };
    return { ...ROWS.find((r) => path.endsWith(String(r.id)))!, value: options.body!.value };
  });
});

const tab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
const open = (title: string) => {
  const fold = screen.getByText(title).closest("details")!;
  fold.open = true;
  fireEvent(fold, new Event("toggle"));
};

describe("Admin", () => {
  it("has five tabs, and each setting only in its own", async () => {
    render(<AdminPage />);
    expect(screen.getAllByRole("tab").map((x) => x.textContent)).toEqual(["Learning", "Rewards", "Plans", "Koda World", "System"]);
    tab("System");
    expect(await screen.findByText("Open signup")).toBeTruthy();
    for (const other of ["Friends can visit", "Old helper", "Phone messages"]) expect(screen.queryByText(other)).toBeNull();
    tab("Koda World");
    expect(screen.getByText("Friends can visit")).toBeTruthy();
    expect(screen.queryByText("Check friends every")).toBeNull();
    open("More");
    expect(screen.getByText("Check friends every")).toBeTruthy();
  });

  it("loads a big editor only when it is opened", () => {
    render(<AdminPage />);
    expect(screen.queryByText("discovery panel")).toBeNull();
    open("Discovery page");
    expect(screen.getByText("discovery panel")).toBeTruthy();
  });

  it("finds a setting on any tab, and changes it there", async () => {
    render(<AdminPage />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "friends" } });
    const select = await screen.findByTestId("setting-select-presence.outsideSeconds");
    expect(screen.queryByText("Open signup")).toBeNull();
    fireEvent.change(select, { target: { value: "30" } });
    await waitFor(() => expect(request).toHaveBeenCalledWith("/system/settings/presence.outsideSeconds", expect.objectContaining({ method: "PATCH", body: { value: "30" } })));
    expect(await screen.findByText("Changed")).toBeTruthy();
    fireEvent.click(screen.getByText("Back to default"));
    await waitFor(() => expect(screen.queryByText("Changed")).toBeNull());
  });

  it("opens the keys from a search, and from the door they had before", async () => {
    const view = render(<AdminPage />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "openai" } });
    fireEvent.click(screen.getByRole("button", { name: /API keys/ }));
    expect(await screen.findByText("keys panel")).toBeTruthy();
    view.unmount();
    render(<AdminPage initialTab="keys" />);
    expect(screen.getByRole("tab", { name: "System" }).getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByText("keys panel")).toBeTruthy();
  });

  it("leads to the pages that have their own place", () => {
    const leave = vi.fn();
    render(<AdminPage initialTab="scoring" onOpenTab={leave} />);
    expect(screen.getByText("stars panel")).toBeTruthy();
    fireEvent.click(within(screen.getByText("Shop").closest("button")!).getByText("Shop"));
    expect(leave).toHaveBeenCalledWith("shop-studio");
  });
});
