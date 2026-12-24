import { useEffect, useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../../../lib/preferences";
import { cityStreets } from "../cityStreets";
import { kodaStreet as classic } from "../kodaStreet";
import { TravelControls } from "./TravelControls";
import { fakeTripScene } from "./trip";
import { createTripLifecycle } from "./tripLifecycle";
import { tripRouter } from "./tripRoute";
import type { TripRequest, TripResult } from "./types";

vi.mock("../../../lib/sync", () => ({ SyncEngine: { recordDoc: () => {} } }));

const { roads } = cityStreets(classic);
const from = classic.scenery.town!.lookout;
const task = { title: "Count on", minutes: 3 };
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
let dispose: (() => void) | undefined;

beforeEach(() => { PreferencesAPI.update({ language: "en" }); });
afterEach(() => {
  dispose?.();
  cleanup();
  vi.restoreAllMocks();
  PreferencesAPI.update({ language: null });
});

// Only the scene and launch are simulated. A closure can occur after the
// estimate is displayed, so route again at the moment Walk is pressed.
function journey(webGL = true) {
  const closed = new Set<string>();
  const plan = vi.fn(tripRouter(classic, roads));
  const launch = vi.fn();
  const results = vi.fn<(result: TripResult) => void>();
  const walks: { request: TripRequest; signal: AbortSignal; finish: ReturnType<typeof fakeTripScene> }[] = [];
  const trips = createTripLifecycle((request, report, signal) => {
    const route = plan(request, from, closed);
    if (route.status === "blocked") return report(route);
    walks.push({ request, signal, finish: fakeTripScene(request, report) });
  }, results);
  dispose = trips.dispose;

  function Example() {
    const [selected, select] = useState<"school" | "library">("school");
    const [blocked, setBlocked] = useState(false);
    useEffect(() => {
      results.mockImplementation(result => setBlocked(result.status === "blocked"));
    }, []);
    return <TravelControls {...task} selected={selected}
      destination={{ status: "mapped", places: ["school", "library"] }}
      walkSeconds={webGL && !blocked ? 12 : null}
      onWalk={trips.start}
      onStartHere={() => { trips.cancel(); launch(task); }}
      onChangeVenue={() => {
        trips.cancel();
        setBlocked(false);
        select(selected === "school" ? "library" : "school");
      }}
    />;
  }
  render(<Example />);
  return { closed, plan, launch, results, walks };
}

it("rechecks closed bridges before walking and keeps the same task available here", () => {
  const { closed, walks, results, launch } = journey();
  for (const bridge of classic.terrain.bridges) closed.add(bridge.id);
  click("Walk to Koda School");
  expect(walks).toHaveLength(0);
  expect(results).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ destination: "school", status: "blocked" }));
  expect(screen.queryByRole("button", { name: /Walk/ })).toBeNull();
  expect(launch).not.toHaveBeenCalled();
  click("Start here");
  expect(launch).toHaveBeenCalledExactlyOnceWith(task);
});

it("cancels walking on direct start and ignores a late arrival", () => {
  const { walks, results, launch } = journey();
  click("Walk to Koda School");
  click("Start here");
  expect(walks[0].signal.aborted).toBe(true);
  walks[0].finish("arrived");
  expect(results).not.toHaveBeenCalled();
  expect(launch).toHaveBeenCalledExactlyOnceWith(task);
});

it("accepts only the redirected arrival and never launches automatically", () => {
  const { walks, results, launch } = journey();
  click("Walk to Koda School");
  click("Change venue");
  expect(walks[0].signal.aborted).toBe(true);
  expect(screen.getByRole("heading", { name: task.title })).toBeTruthy();
  click("Walk to Library");
  act(() => walks[1].finish("arrived"));
  walks[0].finish("arrived");
  expect(results).toHaveBeenCalledExactlyOnceWith({
    tripId: walks[1].request.tripId, destination: "library", status: "arrived",
  });
  expect(launch).not.toHaveBeenCalled();
});

it("allows direct study without requesting a canvas context or planning a walk", () => {
  const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  const { walks, plan, launch } = journey(false);
  expect(screen.queryByRole("button", { name: /Walk/ })).toBeNull();
  click("Start here");
  expect(context).not.toHaveBeenCalled();
  expect(plan).not.toHaveBeenCalled();
  expect(walks).toHaveLength(0);
  expect(launch).toHaveBeenCalledExactlyOnceWith(task);
});

it("offers a new venue after a mid-walk obstruction without starting the task", () => {
  const { walks, launch, results } = journey();
  click("Walk to Koda School");
  act(() => walks[0].finish("blocked"));
  expect(screen.queryByRole("button", { name: /Walk/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Start here" })).toBeTruthy();
  click("Change venue");
  click("Walk to Library");
  act(() => walks[1].finish("arrived"));
  expect(results.mock.calls.map(([result]) => result.status)).toEqual(["blocked", "arrived"]);
  expect(launch).not.toHaveBeenCalled();
});
