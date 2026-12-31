import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const log = vi.fn();
const can = vi.fn();
vi.mock("../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../lib/sync")>()),
  usePermissions: () => ({ can }),
}));
vi.mock("../../lib/push", async (original) => ({
  ...(await original<typeof import("../../lib/push")>()),
  notificationLog: (...args: unknown[]) => log(...args),
}));
vi.mock("./NotifyEventsPanel", () => ({ NotifyEventsPanel: () => <p>events panel</p> }));
vi.mock("./notify/NotifySchedule", () => ({ PANEL: "", NotifySchedule: () => <p>schedule</p> }));
vi.mock("./PushAnnounce", () => ({ PushAnnounce: () => <p>announce panel</p> }));

import { NotificationSettingsPage } from "./NotificationSettingsPage";

const send = (n: number, over = {}) => ({
  id: `pl_${n}`, kind: "weekly_summary", title: `Message ${n}`, body: "", people: [], familyId: null, driver: "smtp",
  devices: 1, delivered: 1, outcomes: { sent: 1 }, at: new Date(Date.UTC(2026, 11, 26, 12, 0, -n)).toISOString(), channel: "email", ...over,
});
/** Everything finer than the four messages is folded under Advanced. */
const openPage = () => {
  const view = render(<NotificationSettingsPage />);
  const fold = screen.getByText("Advanced").closest("details")!;
  fold.open = true;
  fireEvent(fold, new Event("toggle"));
  return view;
};
const tab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));

beforeEach(() => {
  log.mockReset();
  can.mockReturnValue(true);
});

describe("Notification settings", () => {
  it("opens on the schedule, with three tabs under Advanced", () => {
    render(<NotificationSettingsPage />);
    expect(screen.getByText("schedule")).toBeTruthy();
    expect(screen.queryByRole("tab")).toBeNull();
  });

  it("has three tabs, and opens on the messages", () => {
    openPage();
    expect(screen.getAllByRole("tab").map((x) => x.textContent)).toEqual(["Messages", "Send now", "History"]);
    expect(screen.getByText("events panel")).toBeTruthy();
    tab("Send now");
    expect(screen.getByText("announce panel")).toBeTruthy();
  });

  it("says in words why a message did not arrive", async () => {
    log.mockResolvedValue({ summary: [], sends: [send(1, { delivered: 0, outcomes: { unverified: 1 } })] });
    openPage();
    tab("History");
    expect((await screen.findAllByText(/1 email not confirmed/)).length).toBeGreaterThan(0);
    expect(screen.queryByText("Show older messages")).toBeNull();
  });

  it("goes on to older messages a page at a time", async () => {
    const first = Array.from({ length: 50 }, (_, n) => send(n));
    log.mockResolvedValueOnce({ summary: [], sends: first }).mockResolvedValueOnce({ summary: [], sends: [send(50)] });
    openPage();
    tab("History");
    fireEvent.click(await screen.findByText("Show older messages"));
    await waitFor(() => expect(log).toHaveBeenLastCalledWith(50, first[49].at));
    await waitFor(() => expect(screen.queryByText("Show older messages")).toBeNull());
  });

  it("keeps phone tokens for whoever manages users", () => {
    log.mockResolvedValue({ summary: [], sends: [] });
    can.mockReturnValue(false);
    openPage();
    tab("History");
    expect(screen.queryByText("Phone tokens")).toBeNull();
  });
});
