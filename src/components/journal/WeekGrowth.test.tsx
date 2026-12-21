import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { addDays } from "../../lib/learning/review";
import { localDayOf } from "../../lib/learning/learningLog";
import { PreferencesAPI } from "../../lib/preferences";
import { WeekGrowth } from "./WeekGrowth";

const today = localDayOf(new Date());
const names: Record<string, string> = { "addition/doubles": "Doubles", "counting/count-all": "Count Them All", "addition/old": "Old one" };
const lessonName = (skillId: string, lessonId: string) => names[`${skillId}/${lessonId}`] ?? null;
const store = (body: object) => localStorage.setItem("koda_review_v1__kid", JSON.stringify({ version: 1, mistakes: {}, topics: {}, fixed: [], ...body }));

afterEach(() => { cleanup(); localStorage.clear(); PreferencesAPI.update({ language: "en" }); });

describe("WeekGrowth (SC9-03)", () => {
  it("counts days, fixes and remembered reviews apart, this week only, and names the lessons", () => {
    store({
      fixed: [
        { key: "addition/doubles", conceptKey: "add-doubles", day: today },
        { key: "addition/old", conceptKey: "add-old", day: addDays(today, -10) },
      ],
      remembered: [{ conceptKey: "count-all", skillId: "counting", lessonId: "count-all", step: 1, day: addDays(today, -2) }],
    });
    render(<WeekGrowth learnerId="kid" daysPractised={5} lessonName={lessonName} />);
    const card = screen.getByRole("region", { name: "This week's growth" });
    expect(card.textContent).toContain("5days practised");
    expect(card.textContent).toContain("1mistake fixed");
    expect(card.textContent).toContain("1review remembered");
    expect(screen.getByText("Doubles")).toBeTruthy();
    expect(screen.getByText("Count Them All")).toBeTruthy();
    expect(screen.queryByText(/Old one/)).toBeNull();
  });

  it("says plainly when nothing is fixed or remembered yet", () => {
    render(<WeekGrowth learnerId="kid" daysPractised={0} lessonName={lessonName} />);
    expect(screen.getByText("Fixes and remembered reviews show up after practice on later days.")).toBeTruthy();
  });

  it("speaks Khmer", () => {
    PreferencesAPI.update({ language: "km" });
    render(<WeekGrowth learnerId="kid" daysPractised={2} lessonName={lessonName} />);
    expect(screen.getByRole("region", { name: "ការរីកចម្រើនសប្ដាហ៍នេះ" }).textContent).toContain("ថ្ងៃបានហាត់");
  });
});
