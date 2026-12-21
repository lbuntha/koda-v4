/**
 * SC10-00 · Holidays and events, by country. A kit tool: the City decorates
 * from it now, and Home or a future Activity Studio can read the same table.
 *
 * One table, rule-based and offline: a row's day comes from a fixed date, a
 * rule (Easter, "4th Thursday of November"), a date typed in each year (lunar
 * days, no internet lookup), or a one-time start and end. A child sees their
 * sign-up country's rows plus the "all" rows. The rows below ship with the app;
 * the admin Events page (SC10-05) replaces or extends them without a release.
 */

/** Local calendar day, "YYYY-MM-DD" (see localDayOf). */
export type Day = string;

export type EventDate =
  /** The same month and day every year. */
  | { kind: "fixed"; month: number; day: number }
  /** Easter Sunday (Western), plus `offset` days. */
  | { kind: "easter"; offset?: number }
  /** The nth weekday of a month (weekday 0 = Sunday; n = -1 for the last one). */
  | { kind: "nthWeekday"; month: number; weekday: number; n: number }
  /** Lunar and other moving days: the first day, typed in for each year. A year left out shows nothing. */
  | { kind: "yearly"; starts: Record<string, Day> }
  /** Happens once, from start to end (both included), then never again. */
  | { kind: "once"; start: Day; end: Day };

export interface CityEvent {
  /** Stays the same for good, so a child's history keeps working. */
  id: string;
  /** ISO two-letter code (KH, GB, US), or "all". */
  country: string;
  name: { en: string; km: string };
  date: EventDate;
  /** How many days the City stays decorated, from the first day. A "once" row uses its own end. */
  days: number;
  /** A decoration id the kit draws (flags, lanterns, boats …). */
  look: string;
  /** An optional fact card or short task; never required. */
  activity?: string;
  on: boolean;
}

export const repeats = (e: CityEvent): "yearly" | "once" => (e.date.kind === "once" ? "once" : "yearly");

const pad = (n: number) => String(n).padStart(2, "0");
const dayOf = (y: number, m: number, d: number): Day => {
  const at = new Date(Date.UTC(y, m - 1, d));
  return `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`;
};
const plus = (day: Day, n: number): Day => {
  const [y, m, d] = day.split("-").map(Number);
  return dayOf(y, m, d + n);
};

/** Western Easter Sunday (the anonymous Gregorian rule). */
export function easter(year: number): Day {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return dayOf(year, month, day);
}

function nthWeekday(year: number, month: number, weekday: number, n: number): Day | null {
  if (n === -1) {
    const last = new Date(Date.UTC(year, month, 0));
    return dayOf(year, month, last.getUTCDate() - ((last.getUTCDay() - weekday + 7) % 7));
  }
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const date = 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
  return date <= new Date(Date.UTC(year, month, 0)).getUTCDate() ? dayOf(year, month, date) : null;
}

/** The first and last day of a row in one year, or null when it has none that year. */
export function spanIn(e: CityEvent, year: number): { start: Day; end: Day } | null {
  const days = Math.max(1, Math.floor(e.days));
  let start: Day | null;
  switch (e.date.kind) {
    case "fixed": start = dayOf(year, e.date.month, e.date.day); break;
    case "easter": start = plus(easter(year), e.date.offset ?? 0); break;
    case "nthWeekday": start = nthWeekday(year, e.date.month, e.date.weekday, e.date.n); break;
    case "yearly": start = e.date.starts[String(year)] ?? null; break;
    case "once":
      return Number(e.date.start.slice(0, 4)) === year && e.date.end >= e.date.start ? { start: e.date.start, end: e.date.end } : null;
  }
  return start ? { start, end: plus(start, days - 1) } : null;
}

/** Rows a child in `country` sees on `day`: theirs plus "all", switched on, with `day` inside the span. */
export function eventsOn(day: Day, country: string | null | undefined, rows: readonly CityEvent[] = CITY_EVENTS): CityEvent[] {
  const year = Number(day.slice(0, 4));
  const mine = (country ?? "").toUpperCase();
  return rows.filter((e) => {
    if (!e.on || (e.country !== "all" && e.country.toUpperCase() !== mine)) return false;
    /* A span that starts late in December can run into the new year. */
    return [year - 1, year].some((y) => {
      const span = spanIn(e, y);
      return span !== null && span.start <= day && day <= span.end;
    });
  });
}

/**
 * The rows that ship with the app. Lunar days are typed in per year; a year
 * left out shows nothing until the owner adds it on the Events page.
 */
export const CITY_EVENTS: readonly CityEvent[] = [
  { id: "khmer-new-year", country: "KH", name: { en: "Khmer New Year", km: "ចូលឆ្នាំខ្មែរ" }, date: { kind: "yearly", starts: { "2027": "2027-04-14" } }, days: 3, look: "flags", activity: "fact", on: true },
  { id: "pchum-ben", country: "KH", name: { en: "Pchum Ben", km: "ភ្ជុំបិណ្ឌ" }, date: { kind: "yearly", starts: {} }, days: 3, look: "lanterns", activity: "fact", on: true },
  { id: "water-festival", country: "KH", name: { en: "Water Festival", km: "បុណ្យអុំទូក" }, date: { kind: "yearly", starts: {} }, days: 3, look: "boats", activity: "count-boats", on: true },
  { id: "visak-bochea", country: "KH", name: { en: "Visak Bochea", km: "វិសាខបូជា" }, date: { kind: "yearly", starts: {} }, days: 1, look: "candles", activity: "fact", on: true },
  { id: "kh-childrens-day", country: "KH", name: { en: "Children's Day", km: "ទិវាកុមារអន្តរជាតិ" }, date: { kind: "fixed", month: 6, day: 1 }, days: 1, look: "balloons", activity: "fact", on: true },
  { id: "kh-independence-day", country: "KH", name: { en: "Independence Day", km: "ទិវាឯករាជ្យ" }, date: { kind: "fixed", month: 11, day: 9 }, days: 1, look: "flags", activity: "fact", on: true },
  { id: "gb-easter", country: "GB", name: { en: "Easter", km: "បុណ្យអ៊ីស្ទ័រ" }, date: { kind: "easter" }, days: 2, look: "eggs", activity: "find-eggs", on: true },
  { id: "gb-bonfire-night", country: "GB", name: { en: "Bonfire Night", km: "យប់ភ្លើងបុណ្យ" }, date: { kind: "fixed", month: 11, day: 5 }, days: 1, look: "fireworks", activity: "fact", on: true },
  { id: "gb-christmas", country: "GB", name: { en: "Christmas", km: "បុណ្យណូអែល" }, date: { kind: "fixed", month: 12, day: 25 }, days: 2, look: "tree", activity: "fact", on: true },
  { id: "us-independence-day", country: "US", name: { en: "Independence Day", km: "ទិវាឯករាជ្យអាមេរិក" }, date: { kind: "fixed", month: 7, day: 4 }, days: 1, look: "fireworks", activity: "fact", on: true },
  { id: "us-halloween", country: "US", name: { en: "Halloween", km: "ហាឡូវីន" }, date: { kind: "fixed", month: 10, day: 31 }, days: 1, look: "pumpkins", activity: "count-pumpkins", on: true },
  { id: "us-thanksgiving", country: "US", name: { en: "Thanksgiving", km: "បុណ្យអរព្រះគុណ" }, date: { kind: "nthWeekday", month: 11, weekday: 4, n: 4 }, days: 1, look: "harvest", activity: "fact", on: true },
  { id: "us-christmas", country: "US", name: { en: "Christmas", km: "បុណ្យណូអែល" }, date: { kind: "fixed", month: 12, day: 25 }, days: 2, look: "tree", activity: "fact", on: true },
  { id: "new-year", country: "all", name: { en: "New Year's Day", km: "ចូលឆ្នាំសកល" }, date: { kind: "fixed", month: 1, day: 1 }, days: 1, look: "fireworks", activity: "fact", on: true },
];
