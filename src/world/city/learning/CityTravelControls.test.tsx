import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setActiveLearner } from "../../../lib/learning/learningLog";
import { CityTravelControls } from "./CityTravelControls";
import { launchActivity } from "./launch";
import { fakeLauncher, journey } from "./launcherHarness";
import { selectActivity } from "./plan";
import { fakeTripScene } from "./trip";
import type { CityTravel } from "../cityScene";
import type { LearningActivity } from "./types";

vi.mock("../../../lib/sessionTime", async load => ({
  ...await load<typeof import("../../../lib/sessionTime")>(),
  studyGateNow: () => ({ closed: false, left: 30 }),
}));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-18T12:00:00"));
});
afterEach(() => {
  cleanup();
  setActiveLearner(null);
  vi.useRealTimers();
});

function setup(withBus = false) {
  const snapshot = journey();
  setActiveLearner({ id: snapshot.learner });
  const live = { ...snapshot, latestPlan: () => snapshot.plan, refresh: vi.fn(),
    startable: () => true, contentAvailable: () => true, completedLevels: {}, encouragement: null };
  const activity = selectActivity(live.learner, live.plan, live.plan.steps[0]);
  const launch = fakeLauncher();
  const onStart = vi.fn((selected: LearningActivity) => launchActivity(selected, live, launch));
  const onArrival = vi.fn();
  const walks: { signal: AbortSignal; finish: ReturnType<typeof fakeTripScene> }[] = [];
  const travel: CityTravel = {
    seconds: () => 8,
    walk(request, report, signal) {
      expect(Object.keys(request).sort()).toEqual(["destination", "tripId"]);
      walks.push({ signal, finish: fakeTripScene(request, report) });
    },
  };
  if (withBus) travel.ride = (request, report, signal, phase) => {
    travel.walk(request, report, signal);
    phase("riding");
  };
  const props = { activity, travel, title: "Count on", onStart, onArrival,
    destination: { status: "mapped", places: ["school", "library"] } as const };
  const view = render(<CityTravelControls {...props} revision={0} />);
  return { live, activity, walks, onStart, onArrival, launch,
    reconnect: () => view.rerender(<CityTravelControls {...props} revision={1} />) };
}

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("retains the original task through a redirect and waits for explicit start", () => {
  const { walks, activity, onArrival, launch } = setup();
  click("Walk to Koda School");
  click("Change venue");
  click("Walk to Library");
  expect(walks[0].signal.aborted).toBe(true);
  act(() => walks[0].finish("arrived"));
  act(() => walks[1].finish("arrived"));
  expect(onArrival).toHaveBeenCalledExactlyOnceWith(activity, "library");
  expect(launch).not.toHaveBeenCalled();
  click("Start here");
  expect(launch).toHaveBeenCalledExactlyOnceWith(activity.step);
});

it("retains direct study when the scene cannot reach the door", () => {
  const { activity, walks, launch } = setup();
  click("Walk to Koda School");
  act(() => walks[0].finish("blocked"));
  expect(screen.queryByRole("button", { name: /Walk/ })).toBeNull();
  click("Start here");
  expect(launch).toHaveBeenCalledExactlyOnceWith(activity.step);
});

it("drops an old scene callback on reconnect and rejects a remotely completed step", () => {
  const { walks, live, onStart, onArrival, launch, reconnect } = setup();
  click("Walk to Koda School");
  reconnect();
  expect(walks[0].signal.aborted).toBe(true);
  act(() => walks[0].finish("arrived"));
  expect(onArrival).not.toHaveBeenCalled();
  live.done[0] = true;
  click("Start here");
  expect(onStart).toHaveReturnedWith({ status: "refresh", reason: "already-done" });
  expect(launch).not.toHaveBeenCalled();
});

it.each(["learner", "day", "plan", "content", "completion"])("rechecks %s on explicit start after travel", change => {
  const { live, walks, onStart, launch } = setup();
  click("Walk to Koda School");
  act(() => walks[0].finish("arrived"));
  if (change === "learner") setActiveLearner({ id: "another" });
  if (change === "day") vi.setSystemTime(new Date("2026-12-19T12:00:00"));
  if (change === "plan") live.latestPlan = () => ({ ...live.plan, createdAt: "2026-12-18T10:00:00Z" });
  if (change === "content") live.contentAvailable = () => false;
  if (change === "completion") live.done[0] = true;
  click("Start here");
  expect(onStart).toHaveReturnedWith(expect.objectContaining({ status: "refresh" }));
  expect(launch).not.toHaveBeenCalled();
});

it("refreshes the walking estimate without replacing the trip on rotation", () => {
  vi.useFakeTimers();
  const { walks, launch, activity } = setup();
  click("Walk to Koda School");
  expect(screen.getByText("About 8 sec left")).toBeTruthy();
  fireEvent(window, new Event("resize"));
  act(() => { vi.advanceTimersByTime(1000); });
  expect(walks).toHaveLength(1);
  expect(walks[0].signal.aborted).toBe(false);
  click("Start here");
  expect(walks[0].signal.aborted).toBe(true);
  expect(launch).toHaveBeenCalledExactlyOnceWith(activity.step);
});

it("starts the selected activity once when leaving a bus before arrival", () => {
  const { walks, activity, onArrival, onStart } = setup(true);
  click("Take the bus to Koda School");
  expect(screen.getByText("Riding the bus")).toBeTruthy();
  click("Start here");
  expect(walks[0].signal.aborted).toBe(true);
  act(() => walks[0].finish("arrived"));
  expect(onArrival).not.toHaveBeenCalled();
  expect(onStart).toHaveBeenCalledExactlyOnceWith(activity);
});
