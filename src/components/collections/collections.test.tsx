import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { BadgeRule } from "../../lib/badges";

const rules: BadgeRule[] = [
  { id: "first", label: "First Steps", description: "Earned your first 50 XP.", icon: "art:badge-first-steps", metric: "xp", threshold: 50 },
  { id: "turtle", label: "Trail Turtle", description: "Practised fourteen days running.", icon: "art:critter-tula-trail-turtle", metric: "streak", threshold: 14 },
  { id: "frog", label: "Star Frog", description: "Collected 25 stars.", icon: "art:critter-dew-star-frog", metric: "stars", threshold: 25 },
];

vi.mock("../../lib/badges", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/badges")>()),
  useBadges: () => rules,
}));
vi.mock("../../lib/badgeFigures", () => ({
  useBadgeFigures: () => ({ xp: 120, longestStreak: 4, starsEarned: 20 }),
}));

const { CollectionsPage } = await import("./CollectionsPage");

describe("Collections", () => {
  beforeEach(() => render(<CollectionsPage />));

  it("says how many are collected", () => {
    expect(screen.getByText("1 of 3 collected")).toBeTruthy();
  });

  it("shows a collected one with its story and a locked one with how far along", () => {
    const earned = screen.getByRole("button", { name: /First Steps/ });
    expect(within(earned).getByText("Earned your first 50 XP.")).toBeTruthy();
    expect(within(earned).getByText("Featuring Pip")).toBeTruthy();
    const frog = screen.getByRole("listitem", { name: /Star Frog/ });
    expect(within(frog).getAllByText("20 / 25").length).toBeGreaterThan(0);
    expect(within(frog).getByText("Collected 25 stars.")).toBeTruthy();
  });

  it("browses the badges by what earns them", () => {
    fireEvent.click(screen.getByRole("tab", { name: "Stars" }));
    expect(screen.getByText("0 of 1 collected")).toBeTruthy();
    expect(screen.getAllByRole("listitem").map((item) => item.getAttribute("aria-label"))).toEqual(["Star Frog"]);
  });

  it("puts collected first, then the nearest locked one", () => {
    const names = screen.getAllByRole("listitem").map((item) => item.getAttribute("aria-label"));
    expect(names).toEqual(["First Steps", "Star Frog", "Trail Turtle"]);
  });

  it("opens a collected one big", () => {
    fireEvent.click(screen.getByRole("button", { name: /First Steps/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(within(screen.getByRole("dialog")).getByText("First Steps")).toBeTruthy();
  });
});
