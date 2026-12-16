import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { localDayOf } from "../../lib/learning/learningLog";
import { shiftDay } from "../../lib/learning/journal";
import { ReportPerformance } from "./ReportPerformance";

const data = vi.hoisted(() => ({ offline: false }));
vi.mock("../../lib/learningJournal", () => ({
  useLearningJournal: () => {
    const today = localDayOf(new Date());
    return {
      settled: true, offline: data.offline,
      teaching: [
        { day: today, skillId: "counting", shown: 5, helpedCorrect: 4, checks: 3, independent: 2, reviews: 0, retained: 0 },
        { day: shiftDay(today, -8), skillId: "counting", shown: 2, helpedCorrect: 1, checks: 1, independent: 1, reviews: 1, retained: 0 },
      ],
      journal: {
        days: [0, 7, 14].map((back, i) => ({
          day: shiftDay(today, -back),
          lessons: [
            { skillId: "addition", answered: 10, correctFirstTry: [9, 7, 6][i] },
            { skillId: "counting", answered: 10, correctFirstTry: 5 },
          ],
        })),
      },
    };
  },
}));
vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));

it("recalculates both intervals when the parent changes skills and dates", () => {
  const { rerender } = render(<ReportPerformance learnerId="mia" />);
  expect(screen.getByText("Up 10 percentage points")).toBeTruthy();
  expect(screen.getByText("4 of 5")).toBeTruthy();
  expect(screen.getByText("2 of 3")).toBeTruthy();
  expect(screen.getByText("No follow-up yet")).toBeTruthy();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "addition" } });
  expect(screen.queryByText(/After Koda/)).toBeNull();
  expect(screen.getByText("Up 20 percentage points")).toBeTruthy();
  expect(screen.getByText("9 of 10 right first try · 1 active day")).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "14 days" }));
  expect(screen.getByText("16 of 20 right first try · 2 active days")).toBeTruthy();
  expect(screen.getByText("60%")).toBeTruthy();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "counting" } });
  expect(screen.getByText("5 of 7")).toBeTruthy();
  expect(screen.getByText("3 of 4")).toBeTruthy();
  expect(screen.getByText("0 of 1")).toBeTruthy();
  expect(screen.getByText(/Review one example/)).toBeTruthy();
  data.offline = true;
  rerender(<ReportPerformance learnerId="mia" />);
  expect(screen.queryByText(/After Koda/)).toBeNull();
  expect(screen.queryByText("60%")).toBeNull();
  expect(screen.getByRole("status").textContent).toMatch(/Connect/);
});
