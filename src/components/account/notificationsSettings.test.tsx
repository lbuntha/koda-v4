import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { NotifyChoices } from "../../lib/push";

const push = vi.hoisted(() => ({
  notifyChoices: vi.fn(),
  setNotifyChoices: vi.fn(),
  setNotificationSchedule: vi.fn(),
  support: "granted",
  on: true,
}));
const family = vi.hoisted(() => ({ learners: [] as { id: string; displayName: string; avatarSeed: string }[] }));

vi.mock("../../lib/push", () => ({
  ...push,
  disableNotifications: vi.fn(),
  enableNotifications: vi.fn(),
  notificationsAreOn: () => push.on,
  pushSupport: () => ({ state: push.support }),
  savedChoices: () => null,
  testMyOwnDevices: vi.fn(),
}));
vi.mock("../../lib/useFamilyLearners", () => ({ useFamilyLearners: () => family }));

import { ChildSettingsAPI } from "../../lib/childSettings";
import { NotificationsSettings } from "./NotificationsSettings";

const base: NotifyChoices = {
  pushEnabled: true, emailEnabled: true, emailVerified: true, emailAddress: "dara@example.com", email: true,
  reminder: false, report: "week", needs: true, news: true,
  reportDay: 6, reportHour: 18, dailyHour: 19, reminderHour: 17, quietFrom: 21, quietTo: 7,
};
const child = (id: string, displayName: string) => ({ id, displayName, avatarSeed: id });

beforeEach(() => {
  localStorage.clear();
  push.support = "granted";
  push.on = true;
  push.notifyChoices.mockReset().mockResolvedValue(base);
  push.setNotifyChoices.mockReset().mockImplementation((patch) => Promise.resolve({ ...base, ...patch }));
  family.learners = [child("l_dara", "Dara")];
});

const reminder = () => screen.findByRole("switch", { name: "Study reminder" });

describe("a parent's notifications", () => {
  it("are four messages in two places, in few words", async () => {
    render(<NotificationsSettings />);
    expect(await screen.findByText("Sunday, 6 PM")).toBeTruthy();
    expect(screen.getAllByRole("region").length).toBeGreaterThanOrEqual(4);
    expect(screen.getByRole("switch", { name: "When Dara needs you" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Phone" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Quiet 9 PM to 7 AM")).toBeTruthy();
  });

  it("keep the reminder's days and hour with the child", async () => {
    render(<NotificationsSettings />);
    fireEvent.click(await reminder());
    await waitFor(() => expect(ChildSettingsAPI.for("l_dara").reminderHour).toBe(17));
    expect(push.setNotifyChoices).toHaveBeenCalledWith({ reminder: true });

    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    fireEvent.click(screen.getByRole("button", { name: "Saturday" }));
    fireEvent.click(screen.getByRole("button", { name: "Sunday" }));
    expect(ChildSettingsAPI.for("l_dara")).toMatchObject({ reminderHour: 18, reminderDays: [0, 1, 2, 3, 4] });
    expect(screen.getByText("Monday to Friday, 6 PM")).toBeTruthy();
  });

  it("turn on for the chosen child only, and leave the family's weekend rules alone", async () => {
    family.learners = [child("l_dara", "Dara"), child("l_mia", "Mia")];
    ChildSettingsAPI.set("l_mia", { weekend: { sessionMinutes: 20, allowedHours: null } });
    render(<NotificationsSettings />);
    fireEvent.click(await screen.findByRole("radio", { name: "Mia" }));
    fireEvent.click(await reminder());

    await waitFor(() => expect(ChildSettingsAPI.for("l_mia").reminderHour).toBe(17));
    expect(ChildSettingsAPI.for("l_mia").weekend).toEqual({ sessionMinutes: 20, allowedHours: null, reminderHour: 17 });
    expect(ChildSettingsAPI.for("l_dara").reminderHour).toBeNull();
  });

  it("say when the hour is outside play hours", async () => {
    push.notifyChoices.mockResolvedValue({ ...base, reminder: true });
    ChildSettingsAPI.set("l_dara", { reminderHour: 20, allowedHours: { from: 7, to: 19 } });
    render(<NotificationsSettings />);
    expect(await screen.findByText(/Outside Dara's play hours/)).toBeTruthy();
  });

  it("change how often the report comes", async () => {
    render(<NotificationsSettings />);
    fireEvent.click(await screen.findByRole("radio", { name: "Daily" }));
    await waitFor(() => expect(push.setNotifyChoices).toHaveBeenCalledWith({ report: "day" }));
    expect(screen.getByText("Study days, 7 PM")).toBeTruthy();
  });

  it("go back, and say so, when a change could not be saved", async () => {
    push.setNotifyChoices.mockRejectedValue(new Error("offline"));
    render(<NotificationsSettings />);
    const news = await screen.findByRole("switch", { name: "News from Koda" });
    fireEvent.click(news);
    expect(await screen.findByText("Not saved. Check your internet.")).toBeTruthy();
    expect(news.getAttribute("aria-checked")).toBe("true");
  });

  it("leave out what the owner switched off, and ask for a confirmed address", async () => {
    push.notifyChoices.mockResolvedValue({ ...base, news: null, emailVerified: false });
    render(<NotificationsSettings />);
    expect(await screen.findByText("Confirm dara@example.com to get emails.")).toBeTruthy();
    expect(screen.queryByText("News from Koda")).toBeNull();
    expect(screen.queryByRole("button", { name: "Email" })).toBeNull();
  });
});
