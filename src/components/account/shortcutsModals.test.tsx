import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StatisticsModal } from "./StatisticsModal";
import { NavShortcuts } from "../NavShortcuts";

vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));
vi.mock("../account/NotificationsBell", () => ({ NotificationsBell: () => null }));

afterEach(cleanup);

describe("StatisticsModal", () => {
  it("renders Today daily goal and course progress when open", () => {
    render(
      <StatisticsModal
        isOpen={true}
        onClose={vi.fn()}
        stats={{
          source: "recorded",
          updatedAt: null,
          dayStreak: 5,
          longestStreak: 10,
          starsEarned: 14,
          lessonsMastered: 8,
          lessonsAvailable: 284,
          dailyGoal: 4,
          dailySolved: 2,
          topThreeFinishes: 1,
          league: "Bronze",
          childrenCount: 0,
          codesWaiting: 0,
          permissionsCount: 0,
        }}
      />
    );

    expect(screen.getByText("Statistics")).toBeTruthy();
    expect(screen.getByText("Today")).toBeTruthy();
    expect(screen.getByText("Daily goal")).toBeTruthy();
    expect(screen.getByText("2 / 4")).toBeTruthy();
    expect(screen.getByText("Course progress")).toBeTruthy();
    expect(screen.getByText("8 / 284")).toBeTruthy();
    expect(screen.getByText("Stars earned")).toBeTruthy();
  });
});

describe("NavShortcuts", () => {
  it("renders the Profile and Statistics tiles, and no badges", () => {
    render(<NavShortcuts activeTab="settings" onSelectTab={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Profile" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Statistics" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Achievements" })).toBeNull();
  });

  it("opens Statistics modal when Statistics tile is clicked", () => {
    render(<NavShortcuts activeTab="settings" onSelectTab={vi.fn()} />);

    expect(screen.queryByText("Today")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Statistics" }));
    expect(screen.getByText("Today")).toBeTruthy();
  });
});
