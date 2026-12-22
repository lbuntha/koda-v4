/**
 * SC10-05 · The rules behind the admin Events page, kept out of the screen so
 * they can be tested alone. The list is the `world.events` system setting; the
 * server checks it again on save (app/models/world_events.py).
 */
import { CITY_EVENTS, parseEvents, type CityEvent, type EventDate } from "../../../skills/kit/world3d/time/events";
import { EVENTS_SETTING } from "../useCityEvents";
import { cleanTexts, DEFAULT_CONTENT_LANGUAGES, isBlank, missingIn, neededCodes } from "../../../lib/contentLanguages";

export { EVENTS_SETTING };

/** Countries an event can belong to. "all" = every child, whatever their country. */
export const EVENT_COUNTRIES = ["KH", "GB", "US", "all"] as const;
export type EventCountry = (typeof EVENT_COUNTRIES)[number];

/** How the date is given, as the form offers it. */
export type DateMode = "fixed" | "rule" | "yearly" | "once";
export const modeOf = (d: EventDate): DateMode =>
  d.kind === "nthWeekday" || d.kind === "easter" ? "rule" : d.kind;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The saved list, or a copy of the list the app ships with while nothing is saved. */
export function loadEvents(raw: unknown): { rows: CityEvent[]; saved: boolean } {
  const saved = parseEvents(raw);
  return saved ? { rows: saved, saved: true } : { rows: structuredClone([...CITY_EVENTS]), saved: false };
}

/** A new id from the English name: lower case, dashes, never one already taken. */
export function eventId(nameEn: string, taken: readonly string[]): string {
  const base = nameEn.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 56) || "event";
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/** A fresh row for "New event". */
export const blankEvent = (): CityEvent => ({
  id: "",
  country: "KH",
  name: {},
  date: { kind: "fixed", month: 1, day: 1 },
  days: 1,
  look: "flags",
  on: true,
});

/** The date each mode starts from when the admin switches to it. */
export function dateFor(mode: DateMode, year: number): EventDate {
  switch (mode) {
    case "fixed": return { kind: "fixed", month: 1, day: 1 };
    case "rule": return { kind: "nthWeekday", month: 11, weekday: 4, n: 4 };
    case "yearly": return { kind: "yearly", starts: { [String(year)]: "" } };
    case "once": return { kind: "once", start: "", end: "" };
  }
}

/**
 * What is wrong with a row, as an i18n key under admin.cityEvents.problem, or
 * null when it can be saved. Same rules as the server.
 */
export function problemWith(e: CityEvent, needed: readonly string[] = neededCodes(DEFAULT_CONTENT_LANGUAGES)): string | null {
  if (missingIn(e.name, needed).length) return "names";
  if (!(EVENT_COUNTRIES as readonly string[]).includes(e.country)) return "country";
  if (!Number.isInteger(e.days) || e.days < 1 || e.days > 31) return "days";
  const d = e.date;
  if (d.kind === "fixed" && !(d.day >= 1 && d.day <= new Date(2024, d.month, 0).getDate())) return "date";
  if (d.kind === "yearly" && Object.values(d.starts).some((v) => !DAY_RE.test(v))) return "date";
  if (d.kind === "once" && (!DAY_RE.test(d.start) || !DAY_RE.test(d.end))) return "date";
  if (d.kind === "once" && d.end < d.start) return "order";
  if (e.fact && missingIn(e.fact, needed).length) return "fact";
  return null;
}

/** A row ready to store: trimmed, empty years dropped, no half-written fact. */
export function cleanEvent(e: CityEvent): CityEvent {
  const fact = e.fact && !isBlank(e.fact) ? cleanTexts(e.fact) : undefined;
  const date: EventDate = e.date.kind === "yearly"
    ? { kind: "yearly", starts: Object.fromEntries(Object.entries(e.date.starts).filter(([, v]) => v)) }
    : e.date;
  const out: CityEvent = { ...e, name: cleanTexts(e.name), date, days: e.date.kind === "once" ? 1 : e.days };
  if (fact) out.fact = fact; else delete out.fact;
  if (fact && !out.activity) out.activity = "fact";
  return out;
}

/** The value the server stores. */
export const serialiseEvents = (rows: readonly CityEvent[]): string => JSON.stringify({ events: rows });
