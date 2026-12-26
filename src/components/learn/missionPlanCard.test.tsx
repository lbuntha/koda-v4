import { LessonRoomReward } from "./LessonRoomReward";
import { PreferencesAPI } from "../../lib/preferences";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { earnPlanIfDone } from "../../lib/coinEarner";
import { CoinsAPI } from "../../lib/coins";
import { saveInterests } from "../../lib/interests";
import { localDayOf, setActiveLearner } from "../../lib/learning/learningLog";
import type { LearningEvent } from "../../lib/learning/events";
import type { TodayPlan } from "../../lib/todayPlan";
import { saysCompanion } from "../../skills/kit/testing/companionWordings";
import { MissionPlanCard } from "./MissionPlanCard";

const gate = vi.hoisted(() => ({ closed: false, left: 10 }));
vi.mock("../../lib/sessionTime", async (load) => ({
  ...await load<typeof import("../../lib/sessionTime")>(),
  useStudyGate: () => gate,
  studyGateNow: () => gate,
}));

const day = localDayOf(new Date());
const plan: TodayPlan = {
  day, createdAt: new Date().toISOString(), reviewOn: true,
  steps: [{ kind: "new", ref: "counting/count-in-a-row" }, { kind: "fix", ref: "counting/quick-dice-patterns" }],
};
const props = {
  plan, learner: "mia", done: [false, false], onStart: vi.fn(),
  lessonLabel: (ref: string) => ({ title: ref.endsWith("row") ? "Count the Row" : "Dice", subject: "Counting" }),
};

beforeEach(() => {
  localStorage.clear();
  CoinsAPI.reset();
  setActiveLearner({ id: "mia" });
  saveInterests("mia", ["animals"]);
  props.onStart.mockClear();
  Object.assign(gate, { closed: false, left: 10 });
});
afterEach(() => setActiveLearner(null));

describe("Counting missions", () => {
  it.each(["card", "glass"] as const)("recommends a shorter task without reordering the plan in %s", (look) => {
    const { rerender } = render(<MissionPlanCard {...props} look={look} />);
    expect(screen.getByText("Animal adventure")).toBeTruthy();
    expect(screen.getByText("Let’s explore Count the Row")).toBeTruthy();
    gate.left = 2;
    rerender(<MissionPlanCard {...props} look={look} />);
    expect(screen.getByText("Let’s try Dice again")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(props.onStart).toHaveBeenCalledWith(plan.steps[1]);
    rerender(<MissionPlanCard {...props} look={look} done={[false, true]} />);
    expect(screen.getByText("1/2 done")).toBeTruthy();
    expect(screen.getByText("Let’s explore Count the Row")).toBeTruthy();
  });

  it("uses the current lesson title or a gentle fallback when it disappears", () => {
    const encouragement = { kind: "yesterday", band: "early", ref: "counting/count-in-a-row" } as const;
    const { rerender } = render(<MissionPlanCard {...props} encouragement={encouragement} />);
    expect(screen.getByText(saysCompanion("early", "yesterday", { title: "Count the Row" }))).toBeTruthy();
    rerender(<MissionPlanCard {...props} encouragement={encouragement} lessonLabel={() => null} />);
    expect(screen.getByText(saysCompanion("early", "building"))).toBeTruthy();
    rerender(<MissionPlanCard {...props} encouragement={{ kind: "regular", band: "guided", count: "3" }} />);
    expect(screen.getByText(saysCompanion("guided", "regular", { count: "3" }))).toBeTruthy();
    rerender(<MissionPlanCard {...props} encouragement={{ kind: "improved", band: "guided", count: "2" }} />);
    expect(screen.getByText(saysCompanion("guided", "improvedBy", { count: "2" }))).toBeTruthy();
  });

  it("switches companion text to Khmer while keeping the lesson label", () => {
    const encouragement = { kind: "yesterday", band: "early", ref: "counting/count-in-a-row" } as const;
    render(<MissionPlanCard {...props} encouragement={encouragement} />);
    try {
      act(() => { PreferencesAPI.update({ language: "km" }); });
      expect(screen.getByText(saysCompanion("early", "yesterday", { title: "Count the Row" }, "km"))).toBeTruthy();
    } finally {
      act(() => { PreferencesAPI.update({ language: null }); });
    }
  });

  it("shows one age-appropriate line without changing the Counting task, then pauses it at bedtime", () => {
    const encouragement = { kind: "returned", band: "early" } as const;
    const { rerender } = render(<MissionPlanCard {...props} encouragement={encouragement} />);
    expect(screen.getByText(saysCompanion("early", "returned"))).toBeTruthy();
    expect(screen.getByText("Let’s explore Count the Row")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(props.onStart).toHaveBeenCalledWith(plan.steps[0]);
    gate.closed = true;
    rerender(<MissionPlanCard {...props} encouragement={encouragement} />);
    expect(screen.queryByText(saysCompanion("early", "returned"))).toBeNull();
  });

  it("checks bedtime again at tap time and disables the rows when paused", () => {
    const { rerender } = render(<MissionPlanCard {...props} />);
    gate.closed = true;
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    rerender(<MissionPlanCard {...props} />);
    expect(screen.getByRole("status").textContent).toMatch(/break/);
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    expect(screen.getByRole("button", { name: /Count the Row/ }).hasAttribute("disabled")).toBe(true);
    expect(props.onStart).not.toHaveBeenCalled();
  });

  it("combines synced progress with a real completion and retires the bonus once", () => {
    const synced = { ...plan, done: { "lesson:counting/count-in-a-row": plan.createdAt } };
    localStorage.setItem("koda_today_plan_v1__mia", JSON.stringify(synced));
    render(<MissionPlanCard {...props} plan={synced} done={[true, false]} />);
    expect(screen.getByText("Finish the plan for 20 coins")).toBeTruthy();
    const event = { type: "lesson_completed", skillId: "counting", lessonId: "quick-dice-patterns",
      learnerId: "mia", ts: plan.createdAt, localDay: day } as LearningEvent;
    act(() => {
      expect(earnPlanIfDone("mia", [{ ...event, learnerId: "bob" }])).toBe(0);
      expect(earnPlanIfDone("mia", [event])).toBe(20);
      expect(earnPlanIfDone("mia", [event])).toBe(0);
    });
    expect(screen.queryByText(/Finish the plan/)).toBeNull();
  });
});

it("rechecks bedtime before opening play from lesson results", () => {
  const visit = vi.fn();
  const view = render(<LessonRoomReward learner="mia" onVisit={visit} onHouse={vi.fn()} />);
  const button = screen.getByRole("button", { name: "Take a dance break with Koda" });
  fireEvent.click(button);
  expect(visit).toHaveBeenCalledWith(undefined);
  gate.closed = true;
  fireEvent.click(button);
  expect(visit).toHaveBeenCalledOnce();
  view.rerender(<LessonRoomReward learner="mia" onVisit={visit} onHouse={vi.fn()} />);
  expect(screen.queryByText("Take a dance break with Koda")).toBeNull();
});
