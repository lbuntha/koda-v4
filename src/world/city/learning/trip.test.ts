import { describe, expect, it, vi } from "vitest";
import { exampleTrips, fakeTripScene } from "./trip";
import type { TripResult } from "./types";

describe.each(exampleTrips)("SC2 trip to $destination", (request) => {
  it.each(["arrived", "superseded", "blocked"] as const)("reports %s exactly once", (status) => {
    const report = vi.fn<(result: TripResult) => void>();
    const finish = fakeTripScene(request, report);
    expect(report).not.toHaveBeenCalled();
    finish(status);
    finish("arrived");
    expect(report).toHaveBeenCalledTimes(1);
    expect(report.mock.calls[0][0]).toStrictEqual({ ...request, status });
  });
});

it("keeps local IDs distinct and reports only trip fields when callbacks finish out of order", () => {
  const results: TripResult[] = [];
  const report = (result: TripResult) => results.push(result);
  const [school, library] = exampleTrips;
  expect(school.tripId).not.toBe(library.tripId);
  const extra = { ...school, unrelated: "outside the scene" };
  const first = fakeTripScene(extra, report);
  const second = fakeTripScene(library, report);
  second("arrived");
  first("superseded");
  expect(results).toStrictEqual([
    { tripId: library.tripId, destination: "library", status: "arrived" },
    { tripId: school.tripId, destination: "school", status: "superseded" },
  ]);
});
