import { describe, expect, it } from "vitest";
import { dayPhase, PHASE_RULES } from "./clock";
import { CITY_EVENTS, easter, eventsOn, repeats, spanIn, type CityEvent } from "./events";

const at = (h: number, m = 0) => new Date(2027, 0, 10, h, m);
const ids = (day: string, country?: string | null, rows?: readonly CityEvent[]) => eventsOn(day, country, rows).map((e) => e.id);
const row = (over: Partial<CityEvent>): CityEvent => ({
  id: "x", country: "all", name: { en: "X", km: "X" }, date: { kind: "fixed", month: 1, day: 1 }, days: 1, look: "flags", on: true, ...over,
});

describe("day phase (phone clock)", () => {
  it("changes at each rule's edge", () => {
    expect(dayPhase(at(4, 59))).toBe("night");
    expect(dayPhase(at(5, 0))).toBe("morning");
    expect(dayPhase(at(9, 59))).toBe("morning");
    expect(dayPhase(at(10, 0))).toBe("day");
    expect(dayPhase(at(17, 29))).toBe("day");
    expect(dayPhase(at(17, 30))).toBe("evening");
    expect(dayPhase(at(19, 29))).toBe("evening");
    expect(dayPhase(at(19, 30))).toBe("night");
    expect(dayPhase(at(0, 0))).toBe("night");
  });

  it("follows a different rules table", () => {
    expect(dayPhase(at(18, 0), { ...PHASE_RULES, evening: 18.5 })).toBe("day");
  });
});

describe("date rules", () => {
  it("finds Easter Sunday", () => {
    expect(easter(2026)).toBe("2026-04-05");
    expect(easter(2027)).toBe("2027-03-28");
    expect(easter(2028)).toBe("2028-04-16");
  });

  it("finds the 4th Thursday of November and the last Monday of May", () => {
    const thanksgiving = CITY_EVENTS.find((e) => e.id === "us-thanksgiving")!;
    expect(spanIn(thanksgiving, 2026)?.start).toBe("2026-11-26");
    expect(spanIn(thanksgiving, 2027)?.start).toBe("2027-11-25");
    expect(spanIn(row({ date: { kind: "nthWeekday", month: 5, weekday: 1, n: -1 } }), 2027)?.start).toBe("2027-05-31");
    expect(spanIn(row({ date: { kind: "nthWeekday", month: 2, weekday: 1, n: 5 } }), 2027)).toBeNull();
  });

  it("shows a yearly-typed day only in the years typed in", () => {
    const lunar = row({ date: { kind: "yearly", starts: { "2027": "2027-10-05" } }, days: 3 });
    expect(ids("2027-10-07", "KH", [lunar])).toEqual(["x"]);
    expect(ids("2027-10-08", "KH", [lunar])).toEqual([]);
    expect(ids("2028-10-05", "KH", [lunar])).toEqual([]);
  });

  it("runs a one-time event from start to end, once", () => {
    const once = row({ date: { kind: "once", start: "2027-03-01", end: "2027-03-07" }, days: 1 });
    expect(repeats(once)).toBe("once");
    expect(ids("2027-02-28", "KH", [once])).toEqual([]);
    expect(ids("2027-03-01", "KH", [once])).toEqual(["x"]);
    expect(ids("2027-03-07", "KH", [once])).toEqual(["x"]);
    expect(ids("2028-03-03", "KH", [once])).toEqual([]);
    expect(repeats(row({}))).toBe("yearly");
  });

  it("keeps a span that crosses New Year", () => {
    const christmas = CITY_EVENTS.find((e) => e.id === "gb-christmas")!;
    const late = row({ date: { kind: "fixed", month: 12, day: 31 }, days: 2 });
    expect(ids("2027-12-26", "GB", [christmas])).toEqual(["gb-christmas"]);
    expect(ids("2027-12-27", "GB", [christmas])).toEqual([]);
    expect(ids("2028-01-01", "KH", [late])).toEqual(["x"]);
    expect(ids("2028-01-02", "KH", [late])).toEqual([]);
  });
});

describe("by country", () => {
  it("shows a child their own country's rows plus the ones for everyone", () => {
    expect(ids("2027-11-09", "KH")).toEqual(["kh-independence-day"]);
    expect(ids("2027-11-09", "US")).toEqual([]);
    expect(ids("2027-12-25", "us")).toEqual(["us-christmas"]);
    expect(ids("2027-01-01", "GB")).toEqual(["new-year"]);
    expect(ids("2027-04-15", "KH")).toEqual(["khmer-new-year"]);
  });

  it("shows only the rows for everyone when the country is unknown", () => {
    expect(ids("2027-01-01", undefined)).toEqual(["new-year"]);
    expect(ids("2027-11-09", null)).toEqual([]);
  });

  it("hides a row that is switched off", () => {
    expect(ids("2027-01-01", "KH", [row({ on: false })])).toEqual([]);
  });

  it("ships rows with unique ids and both names", () => {
    expect(new Set(CITY_EVENTS.map((e) => e.id)).size).toBe(CITY_EVENTS.length);
    for (const e of CITY_EVENTS) expect(e.name.en && e.name.km).toBeTruthy();
  });
});

describe("the admin's saved list (SC10-05)", () => {
  it("reads a saved list, drops rows that don't fit, and falls back when empty", async () => {
    const { parseEvents, needsDate } = await import("./events");
    expect(parseEvents("")).toBeNull();
    expect(parseEvents("not json")).toBeNull();
    const good = row({ id: "a" });
    const rows = parseEvents(JSON.stringify({ events: [good, { ...good, id: "b", date: { kind: "moon" } }, { ...good, id: "c", name: {} }, { ...good, id: "d", name: { th: "ดี" } }] }));
    // SC12a: a name may be in any one language; a row with none is dropped.
    expect(rows!.map((e) => e.id)).toEqual(["a", "d"]);
    const lunar = row({ id: "lunar", date: { kind: "yearly", starts: { "2027": "2027-10-05" } } });
    expect(needsDate([lunar, good], 2028).map((e) => e.id)).toEqual(["lunar"]);
    expect(needsDate([lunar], 2027)).toEqual([]);
  });
});

describe("City time from settings", () => {
  it("reads 'H:MM' times and falls back when unreadable or out of order", async () => {
    const { parseClock, phaseRulesFrom, PHASE_RULES, dayPhase } = await import("./clock");
    expect(parseClock("17:30")).toBe(17.5);
    expect(parseClock("bad")).toBeNull();
    const rules = phaseRulesFrom({ evening: "18:00", night: "20:00" });
    expect(rules).toEqual({ ...PHASE_RULES, evening: 18, night: 20 });
    expect(dayPhase(new Date(2027, 0, 1, 19, 45), rules)).toBe("evening");
    expect(phaseRulesFrom({ evening: "21:00", night: "19:00" })).toEqual(PHASE_RULES);
  });
});
