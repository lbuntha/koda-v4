import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MissionPlanCard } from "../../../components/learn/MissionPlanCard";
import { setActiveLearner } from "../../../lib/learning/learningLog";
import { addDays } from "../../../lib/learning/review";
import { PreferencesAPI } from "../../../lib/preferences";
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
const refresh = vi.fn();
const contentAvailable = vi.fn(() => true);
const latestPlan = vi.fn(() => live.plan);
vi.mock("../../../components/learn/useTodayPlan", () => ({
  useTodayPlan: () => ({ ...live, latestPlan, contentAvailable, refresh }),
}));

beforeEach(() => {
  localStorage.clear();
  refresh.mockClear();
  latestPlan.mockReset();
  contentAvailable.mockReset();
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
  const start = await screen.findByRole("button", { name: entry !== "Direct" ? "Start here" : live.done.some(Boolean) ? "Keep going" : "Start" });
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
    // The City also says where the step was chosen, so the lesson closes back there.
    expect(launch.mock.calls).toEqual([entry === "City Hall" ? [expected, "cityhall"] : [expected]]);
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

describe("world activity choices", () => {
  it.each(["Home", "City Hall"] as const)("closes %s on Later without starting or changing progress", async entry => {
    const { launch } = await openPlan(entry);
    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    expect(screen.queryByRole("button", { name: "Start here" })).toBeNull();
    expect(launch).not.toHaveBeenCalled();
    expect(live.done).toEqual([false, false]);
  });

  it("blocks a replacement collection with the same completion key", async () => {
    live.plan.steps = [exampleSteps.write];
    live.done = [false];
    const { start, launch } = await openPlan("City Hall");
    latestPlan.mockReturnValue({ ...live.plan, steps: [{ ...exampleSteps.write, collectionId: "replacement" }] });
    fireEvent.click(start);
    expect(refresh).toHaveBeenCalledOnce();
    expect(launch).not.toHaveBeenCalled();
  });

  it.each([
    { place: "Koda School", expected: exampleSteps.review, opens: "learn", id: "school" },
    { place: "Library", expected: exampleSteps.read, opens: "books", id: "library" },
  ])("keeps browsing separate from the matching task at $place without WebGL", async ({ place, expected, opens, id }) => {
    const onOpen = vi.fn();
    const launch = fakeLauncher();
    render(<KodaCityPage learner={live.learner} completedLevels={{}} onPlanStep={launch} onBack={vi.fn()} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: "Places" }));
    fireEvent.click(screen.getByRole("menuitem", { name: new RegExp("^" + place) }));
    fireEvent.click(await screen.findByRole("button", { name: "Today's plan" }));
    expect(launch).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Start here" }));
    expect(launch.mock.calls).toEqual([[expected, id]]);
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Go in" }));
    await vi.waitFor(() => expect(onOpen).toHaveBeenCalledWith({ kind: opens }, id));
    expect(launch).toHaveBeenCalledOnce();
  });
});

describe("why this step (SC9-01)", () => {
  afterEach(() => PreferencesAPI.update({ language: "en" }));

  const missedYesterday = () => {
    const day = addDays(live.plan.day, -1);
    localStorage.setItem(`koda_review_v1__${live.learner}`, JSON.stringify({
      version: 1, topics: {}, fixed: [],
      mistakes: { [exampleSteps.fix.ref]: {
        key: exampleSteps.fix.ref, skillId: "addition", lessonId: "doubles", activityId: "a", conceptKey: "add-doubles",
        examples: [], firstDay: day, lastWrongDay: day, misses: 1, rightDays: [], dueDay: live.plan.day,
      } },
    }));
  };

  it("says when the mistake to fix was made, at Home and in Khmer", async () => {
    live.plan.steps = [{ ...exampleSteps.fix }];
    live.done = [false];
    missedYesterday();
    await openPlan("Home");
    expect(screen.getByText("You missed a question here yesterday. Try a new one.")).toBeTruthy();
    PreferencesAPI.update({ language: "km" });
    expect(await screen.findByText("អ្នកឆ្លើយខុសនៅមេរៀននេះកាលពីម្សិលមិញ។ សាកសំណួរថ្មីមួយ។")).toBeTruthy();
  });

  it("calls a review that is not due a warm-up, at City Hall too", async () => {
    live.plan.steps = [{ ...exampleSteps.review }];
    live.done = [false];
    await openPlan("City Hall");
    expect(screen.getByText("A quick warm-up to start.")).toBeTruthy();
  });

  it("keeps the plain sentence when the records show nothing", async () => {
    live.plan.steps = [{ ...exampleSteps.fix }];
    live.done = [false];
    await openPlan("Home");
    expect(screen.getByText("Try a question you missed earlier.")).toBeTruthy();
  });
});
