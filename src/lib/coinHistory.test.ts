import { describe, expect, it } from "vitest";
import { coinDays, firstRows, lessonRef, relativeDay, rowCount } from "./coinHistory";
import { localDayOf } from "./learning/learningLog";

const at = (day: string, hour: number) => new Date(`${day}T${String(hour).padStart(2, "0")}:00:00`).toISOString();

const log = [
  { at: at("2026-12-06", 9), coins: 10, why: "round", ref: "addition/l1", stars: 2 },
  { at: at("2026-12-08", 8), coins: 50, why: "welcome" },
  { at: at("2026-12-08", 10), coins: -250, why: "shop", ref: "frame-violet" },
  { at: at("2026-12-07", 18), coins: 15, why: "book" },
  { at: at("2026-12-08", 9), coins: 12, why: "round", ref: "market-day/coins-1", stars: 3 },
];

describe("coin history by day", () => {
  it("groups newest day first, newest entry first, with each day's total", () => {
    const days = coinDays(log);
    expect(days.map((d) => d.day)).toEqual(["2026-12-08", "2026-12-07", "2026-12-06"]);
    expect(days[0].entries.map((e) => e.coins)).toEqual([-250, 12, 50]);
    expect(days[0].net).toBe(-188);
  });

  it("filters to earned or spent", () => {
    expect(rowCount(coinDays(log, "earned"))).toBe(4);
    expect(coinDays(log, "spent").map((d) => d.entries.length)).toEqual([1]);
  });

  it("shows only the first rows, keeping the days", () => {
    const cut = firstRows(coinDays(log), 4);
    expect(rowCount(cut)).toBe(4);
    expect(cut.map((d) => d.day)).toEqual(["2026-12-08", "2026-12-07"]);
    expect(cut[0].net).toBe(-188);
  });

  it("names today and yesterday on the child's clock", () => {
    const now = new Date("2026-12-08T12:00:00");
    expect(relativeDay(localDayOf(now), now)).toBe("today");
    expect(relativeDay("2026-12-07", now)).toBe("yesterday");
    expect(relativeDay("2026-12-06", now)).toBeNull();
  });

  it("splits a lesson reference", () => {
    expect(lessonRef("market-day/coins-1")).toEqual({ skillId: "market-day", lessonId: "coins-1" });
    expect(lessonRef("frame-violet")).toBeNull();
    expect(lessonRef(undefined)).toBeNull();
  });
});
