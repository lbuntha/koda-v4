import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../../../lib/preferences";

const request = vi.fn();
vi.mock("../../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../../lib/sync")>()),
  accessToken: async () => "token",
  request: (...args: unknown[]) => request(...args),
  usePermissions: () => ({ can: () => true }),
}));

import { CityEventsPage } from "./CityEventsPage";
import { blankEvent, cleanEvent, eventId, loadEvents, problemWith } from "./cityEventsAdmin";

const year = new Date().getFullYear();
const LIST = { events: [
  { id: "pchum-ben", country: "KH", name: { en: "Pchum Ben", km: "ភ្ជុំបិណ្ឌ" }, date: { kind: "yearly", starts: {} }, days: 3, look: "lanterns", on: true },
  { id: "christmas", country: "GB", name: { en: "Christmas", km: "បុណ្យណូអែល" }, date: { kind: "fixed", month: 12, day: 25 }, days: 2, look: "tree", on: true },
] };

const serve = (stored = JSON.stringify(LIST)) => {
  request.mockImplementation(async (path: string, options?: { method?: string; body?: { value: string } }) => {
    if (options?.method === "PATCH") return { value: options.body!.value };
    if (path === "/system") return { "world.events": stored };
    throw new Error(path);
  });
};
const lastSaved = () => JSON.parse(request.mock.calls.filter(([, o]) => o?.method === "PATCH").at(-1)![1].body.value);

afterEach(() => {
  request.mockReset();
  PreferencesAPI.update({ language: "en" });
});

describe("Events page rules (SC10-05)", () => {
  it("starts from the app's own list until something is saved", () => {
    expect(loadEvents("").saved).toBe(false);
    expect(loadEvents("").rows.length).toBeGreaterThan(10);
    expect(loadEvents(JSON.stringify(LIST)).rows.map((e) => e.id)).toEqual(["pchum-ben", "christmas"]);
  });
  it("makes a new id from the name, never one already taken", () => {
    expect(eventId("Koda Reading Week!", [])).toBe("koda-reading-week");
    expect(eventId("Christmas", ["christmas"])).toBe("christmas-2");
  });
  it("checks a row like the server does", () => {
    expect(problemWith(cleanEvent(blankEvent()))).toBe("names");
    const named = { ...blankEvent(), name: { en: "A", km: "ក" } };
    expect(problemWith(cleanEvent(named))).toBeNull();
    expect(problemWith(cleanEvent({ ...named, date: { kind: "once", start: "2027-03-07", end: "2027-03-01" } }))).toBe("order");
    expect(problemWith(cleanEvent({ ...named, fact: { en: "Only English", km: "" } }))).toBe("fact");
    expect(cleanEvent({ ...named, fact: { en: " ", km: "" } }).fact).toBeUndefined();
  });
});

describe("Events page (SC10-05)", () => {
  it("lists the events, flags a lunar holiday with no date this year, and filters by country", async () => {
    serve();
    render(<CityEventsPage />);
    expect(await screen.findByText("Pchum Ben")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain(`1 holiday needs a date for ${year}: Pchum Ben.`);
    expect(screen.getByText("Needs a date")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /United Kingdom/ }));
    expect(screen.queryByText("Pchum Ben")).toBeNull();
    expect(screen.getByText("Christmas")).toBeTruthy();
  });

  it("turns an event off and saves the list", async () => {
    serve();
    render(<CityEventsPage />);
    fireEvent.click(await screen.findByRole("switch", { name: "Christmas on" }));
    await waitFor(() => expect(lastSaved().events[1].on).toBe(false));
    expect(await screen.findByText("Christmas is off.")).toBeTruthy();
  });

  it("types in this year's lunar date, and the reminder goes away", async () => {
    serve();
    render(<CityEventsPage />);
    const row = (await screen.findByText("Pchum Ben")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "Add a year" }));
    fireEvent.change(screen.getByLabelText(`First day in ${year}`), { target: { value: `${year}-10-05` } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(lastSaved().events[0].date.starts).toEqual({ [year]: `${year}-10-05` }));
    expect(await screen.findByText("Saved Pchum Ben.")).toBeTruthy();
    expect(screen.queryByText("Needs a date")).toBeNull();
  });

  it("adds a one-time event for every country, and refuses one without names", async () => {
    serve();
    render(<CityEventsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "New event" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Give the event a name in every needed language.")).toBeTruthy();
    // SC12a: one tab per content language; each says what is still needed.
    expect(screen.getByRole("tab", { name: /Khmer\s*needed/ })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Name (English)"), { target: { value: "Reading Week" } });
    fireEvent.click(screen.getByRole("tab", { name: /Khmer/ }));
    fireEvent.change(screen.getByLabelText("Name (Khmer)"), { target: { value: "សប្ដាហ៍អាន" } });
    expect(screen.getByRole("tab", { name: "Khmer" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Country"), { target: { value: "all" } });
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "once" } });
    fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "2027-03-01" } });
    fireEvent.change(screen.getByLabelText("Ends"), { target: { value: "2027-03-07" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(lastSaved().events[2]).toMatchObject({
      id: "reading-week", country: "all", name: { en: "Reading Week", km: "សប្ដាហ៍អាន" },
      date: { kind: "once", start: "2027-03-01", end: "2027-03-07" }, on: true,
    }));
  });

  it("says so in Khmer", async () => {
    PreferencesAPI.update({ language: "km" });
    serve("");
    render(<CityEventsPage />);
    expect(await screen.findByRole("heading", { name: "ព្រឹត្តិការណ៍" })).toBeTruthy();
    expect(screen.getByText("នេះជាបញ្ជីដែលមកជាមួយ Koda។ ការរក្សាទុកលើកដំបូង ធ្វើឱ្យវាជារបស់អ្នក។")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "កែ" }).length).toBeGreaterThan(10);
  });
});
