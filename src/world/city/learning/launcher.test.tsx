import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MissionPlanCard } from "../../../components/learn/MissionPlanCard";
import { setActiveLearner } from "../../../lib/learning/learningLog";
import { KodaHomePage } from "../../home/KodaHomePage";
import { KodaCityPage } from "../KodaCityPage";
import { exampleSteps } from "./fixtures";
import { fakeLauncher, journey, reviewFinished } from "./launcherHarness";
import { recommendActivity } from "./plan";

vi.mock("../../../skills/kit/world3d/supportsWebGL", () => ({ supportsWebGL: () => false }));
vi.mock("../../../skills/kit/world3d/World3D", () => ({ World3D: () => null }));
vi.mock("../../../lib/sessionTime", async load => ({
  ...await load<typeof import("../../../lib/sessionTime")>(),
  useStudyGate: () => ({ closed: false, left: 30 }),
  studyGateNow: () => ({ closed: false, left: 30 }),
}));

let live: ReturnType<typeof journey>;
vi.mock("../../../components/learn/useTodayPlan", () => ({ useTodayPlan: () => live }));

beforeEach(() => {
  localStorage.clear();
  live = journey();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(live.plan.day + "T12:00:00"));
  setActiveLearner({ id: live.learner });
});

afterEach(() => {
  cleanup();
  setActiveLearner(null);
  vi.useRealTimers();
});

const entries = ["Direct", "Home", "City Hall"] as const;

async function openPlan(entry: typeof entries[number]) {
  const onPlanStep = fakeLauncher();
  const props = { learner: live.learner, completedLevels: {}, onPlanStep };
  if (entry === "Direct") {
    render(<MissionPlanCard {...live} lessonLabel={() => null} onStart={onPlanStep} />);
  } else if (entry === "Home") {
    render(<KodaHomePage {...props} onShop={vi.fn()} pauseSuggestions />);
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Today's plan/ }));
  } else {
    render(<KodaCityPage {...props} onBack={vi.fn()} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Places" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^City Hall/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Go in" }));
  }
  const start = await screen.findByRole("button", { name: live.done.some(Boolean) ? "Keep going" : "Start" });
  expect(onPlanStep).not.toHaveBeenCalled();
  return { start, launch: onPlanStep };
}

describe.each(entries)("%s plan baseline", entry => {
  it.each(Object.values(exampleSteps))("launches the exact $kind step once without advancing progress", async expected => {
    if (expected.kind === "read") {
      live = journey([reviewFinished]);
    } else if (expected.kind !== "review") {
      live.plan.steps = [{ ...expected }];
      live.done = [false];
    }
    const before = structuredClone(live);
    expect(recommendActivity(live)).toMatchObject({ status: "next", activity: { step: expected } });
    const { start, launch } = await openPlan(entry);
    fireEvent.click(start);
    expect(launch.mock.calls).toEqual([[expected]]);
    expect(live).toEqual(before);
  });

  it.each(["learner switch", "midnight"])("rejects a tap after %s", async change => {
    const { start, launch } = await openPlan(entry);
    if (change === "midnight") vi.setSystemTime(new Date("2026-12-19T00:00:00"));
    else setActiveLearner({ id: "other" });
    fireEvent.click(start);
    expect(launch).not.toHaveBeenCalled();
  });
});
