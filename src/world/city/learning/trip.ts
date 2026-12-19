import type { TripRequest, TripResult } from "./types";

/** Synthetic SC2 trips only. IDs are local to this fake scene. */
export const exampleTrips = [
  { tripId: 1, destination: "school" },
  { tripId: 2, destination: "library" },
] as const satisfies readonly TripRequest[];

/** Let tests choose when each scene reports its outcome, without a clock or WebGL. */
export function fakeTripScene(
  { tripId, destination }: TripRequest,
  report: (result: TripResult) => void,
) {
  let finished = false;
  return (status: TripResult["status"]) => {
    if (finished) return;
    finished = true;
    report({ tripId, destination, status });
  };
}
