import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../../../lib/preferences";
import { CityRecap } from "./CityRecap";
import type { Growth } from "./growth";

const titles: Record<string, string> = { "counting/count-all": "Count Them All", "addition/doubles": "Doubles", "addition/count-on": "Counting on" };
const label = (ref: string) => (titles[ref] ? { title: titles[ref] } : null) as never;
const growth = (extra: Partial<Growth> = {}): Growth => ({
  from: "2026-12-21", to: "2026-12-21", fixed: [], remembered: [], next: { kind: "none" },
  practised: { lessons: [{ skillId: "counting", lessonId: "count-all", rounds: 2, minutes: 6 }], books: [], days: 1, minutes: 6 },
  ...extra,
});
const props = { place: "school" as const, steps: [], lessonLabel: label, next: { title: "Make Ten", reason: "A quick warm-up to start." }, onNext: vi.fn(), onDone: vi.fn() };

afterEach(() => { cleanup(); PreferencesAPI.update({ language: "en" }); });

describe("CityRecap (SC9-02)", () => {
  it("shows practice, fixed and remembered apart, and what's next", () => {
    render(<CityRecap {...props} growth={growth({
      fixed: [{ key: "addition/doubles", conceptKey: "add-doubles", day: "2026-12-21" }],
      remembered: [{ conceptKey: "count-on", skillId: "addition", lessonId: "count-on", step: 2, day: "2026-12-21" }],
    })} />);
    expect(screen.getByText("Back from Koda School")).toBeTruthy();
    expect(screen.getByRole("region", { name: "You practised" }).textContent).toContain("Count Them All2 rounds · 6 min");
    const easier = screen.getByRole("region", { name: "Got easier" }).textContent;
    expect(easier).toContain("FixedDoubles");
    expect(easier).toContain("RememberedCounting on");
    expect(screen.getByRole("region", { name: "Next" }).textContent).toBe("NextMake TenA quick warm-up to start.");
  });

  it("says how long they worked when nothing got easier yet, never more", () => {
    render(<CityRecap {...props} growth={growth()} />);
    expect(screen.queryByRole("region", { name: "Got easier" })).toBeNull();
    expect(screen.getByText("You learnt for 6 minutes today. Keep going!")).toBeTruthy();
  });

  it("speaks Khmer", () => {
    PreferencesAPI.update({ language: "km" });
    render(<CityRecap {...props} growth={growth()} />);
    expect(screen.getByRole("heading", { name: "ថ្ងៃនេះអ្នករៀនបានអ្វីខ្លះ?" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "អ្នកបានហាត់" }).textContent).toBe("អ្នកបានហាត់Count Them All2 ជុំ · 6 នាទី");
    expect(screen.getByRole("button", { name: "ជំហានបន្ទាប់" })).toBeTruthy();
  });
});
