import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeTripScene } from "./trip";
import { createTripLifecycle } from "./tripLifecycle";
import type { TripRequest, TripResult } from "./types";

const cleanup: Array<() => void> = [];
afterEach(() => {
  cleanup.splice(0).forEach(dispose => dispose());
  vi.restoreAllMocks();
});

function setup() {
  const onResult = vi.fn<(result: TripResult) => void>();
  const walk = vi.fn((request: TripRequest, report: (result: TripResult) => void, signal: AbortSignal) =>
    ({ request, report, signal, finish: fakeTripScene(request, report) }));
  const trips = createTripLifecycle(walk, onResult);
  cleanup.push(trips.dispose);
  function start(place: TripRequest["destination"]) {
    trips.start(place);
    return walk.mock.results.at(-1)!.value;
  }
  return { ...trips, start, walk, onResult };
}

describe("SC2 trip lifecycle", () => {
  it("keeps only the newest walk across rapid redirects back to the same venue", () => {
    const { start, onResult } = setup();
    const first = start("school");
    const second = start("library");
    const last = start("school");
    expect(first.signal.aborted && second.signal.aborted).toBe(true);
    expect(last.signal.aborted).toBe(false);
    expect(first.request.tripId).not.toBe(last.request.tripId);
    first.finish("arrived");
    second.finish("blocked");
    expect(onResult).not.toHaveBeenCalled();
    last.finish("arrived");
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ ...last.request, status: "arrived" });
  });

  it("rejects wrong IDs, wrong venues and duplicate reports", () => {
    const { start, onResult } = setup();
    const { request, report, finish } = start("library");
    report({ ...request, destination: "school", status: "arrived" });
    report({ ...request, tripId: request.tripId + 1, status: "blocked" });
    finish("blocked");
    report({ ...request, status: "arrived" });
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ ...request, status: "blocked" });
  });

  it("invalidates before abort, including synchronous scene notifications", () => {
    const { start, cancel, onResult } = setup();
    const trip = start("school");
    trip.signal.addEventListener("abort", () => trip.finish("arrived"));
    cancel();
    cancel();
    expect(trip.signal.aborted).toBe(true);
    expect(onResult).not.toHaveBeenCalled();
  });

  it.each(["online", "pagehide"])("drops late arrivals after %s and accepts a fresh walk", event => {
    const { start, onResult } = setup();
    const old = start("school");
    window.dispatchEvent(new Event(event));
    expect(old.signal.aborted).toBe(true);
    const fresh = start("school");
    old.finish("arrived");
    fresh.finish("superseded");
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ ...fresh.request, status: "superseded" });
  });

  it("does not resume a backgrounded trip or begin a walk while hidden", () => {
    const { start, walk, onResult } = setup();
    const trip = start("library");
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    start("school");
    expect(walk).toHaveBeenCalledTimes(1);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    trip.finish("arrived");
    expect(trip.signal.aborted).toBe(true);
    expect(onResult).not.toHaveBeenCalled();
  });

  it("ends the active walk on teardown and rejects callbacks and new walks", () => {
    const { start, walk, dispose, onResult } = setup();
    const trip = start("library");
    dispose();
    trip.finish("arrived");
    start("school");
    expect(trip.signal.aborted).toBe(true);
    expect(walk).toHaveBeenCalledTimes(1);
    expect(onResult).not.toHaveBeenCalled();
  });
});
