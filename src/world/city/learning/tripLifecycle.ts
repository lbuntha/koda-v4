import type { TripRequest, TripResult } from "./types";

type Report = (result: TripResult) => void;
type Walk = (request: TripRequest, report: Report, signal: AbortSignal, mode: "walk" | "bus") => void;

/**
 * One coordinator per mounted scene. Only the current walk can publish a result.
 * Cancel on direct start or a session change; dispose on scene teardown.
 * The caller keeps the selected learning activity outside this boundary.
 */
export function createTripLifecycle(walk: Walk, onResult: Report) {
  let sequence = 0;
  let active: AbortController | undefined;
  let disposed = false;

  function cancel() {
    const previous = active;
    // An abort handler can synchronously report a final position.
    active = undefined;
    previous?.abort();
  }

  function start(destination: TripRequest["destination"], mode: "walk" | "bus" = "walk") {
    if (disposed || document.hidden) return;
    const tripId = ++sequence;
    cancel();
    if (disposed || sequence !== tripId) return;
    const controller = new AbortController();
    active = controller;
    const report: Report = result => {
      if (active !== controller || result.tripId !== tripId || result.destination !== destination) return;
      active = undefined;
      onResult({ tripId, destination, status: result.status });
    };
    try {
      walk({ tripId, destination }, report, controller.signal, mode);
    } catch (error) {
      if (active === controller) cancel();
      throw error;
    }
  }

  function visibilityChanged() {
    if (document.hidden) cancel();
  }

  document.addEventListener("visibilitychange", visibilityChanged);
  window.addEventListener("pagehide", cancel);
  window.addEventListener("online", cancel);

  function dispose() {
    disposed = true;
    document.removeEventListener("visibilitychange", visibilityChanged);
    window.removeEventListener("pagehide", cancel);
    window.removeEventListener("online", cancel);
    cancel();
  }

  return { start, cancel, dispose };
}
