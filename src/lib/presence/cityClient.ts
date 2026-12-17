import { ApiError, request } from "../sync/api";
import { SessionAPI, withFreshToken } from "../sync/session";
import type { CityActivity, CityFriend, CitySnapshot } from "./types";

const PATH = "/presence";
const VERSION = 1;

export function openCityPresence(
  learner: string,
  device: string,
  show: (friends: CityFriend[]) => void,
) {
  let generation: string | undefined;
  let token: string | undefined;
  let pending: CityActivity | undefined;
  let sequence = 0;
  let misses = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  let closed = false;
  let denied = false;

  const visible = () => document.visibilityState !== "hidden";

  const sameLearner = () => {
    const current = SessionAPI.current();
    return current?.learnerId === learner && current.deviceId === device;
  };

  const send = <T>(options: Parameters<typeof request>[1]) =>
    withFreshToken((fresh) => {
      if (!fresh || !sameLearner()) throw new ApiError(401, "presence_signed_out", "City session ended.");
      token = fresh;
      return request<T>(PATH, { ...options, token: fresh, timeoutMs: 2500 });
    });

  const leave = async () => {
    if (!generation || !token) return;
    const current = generation;
    generation = undefined;
    try {
      // Finish confirmed entry even if the next page already changed the active session.
      if (pending?.state === "entered") {
        await request(PATH, {
          method: "POST", token, timeoutMs: 2500,
          body: { version: VERSION, action: "update", generation: current, sequence: ++sequence, ...pending },
        });
      }
    } catch {
      // A missed clean exit is bounded by the server lease.
    } finally {
      pending = undefined;
      await request(PATH, {
        method: "POST", token, timeoutMs: 2500,
        body: { version: VERSION, action: "leave", generation: current },
      }).catch(() => undefined);
    }
  };

  const schedule = (delay: number) => {
    clearTimeout(timer);
    if (!closed && !denied && visible()) {
      timer = setTimeout(() => void poll(), delay);
    }
  };

  const poll = async () => {
    if (busy || closed || denied || !visible()) return;
    busy = true;
    let delay = 1000;
    try {
      if (!generation) {
        const joined = await send<{ version: 1; generation: string }>({
          method: "POST", body: { version: VERSION, action: "join" },
        });
        if (joined.version !== VERSION) throw new Error("Unknown City protocol.");
        generation = joined.generation;
      }
      if (closed || !visible()) return;
      // Keep the latest state while a request is in flight. A failed state is
      // discarded so reconnecting never starts a journey from an old tap.
      const activity = pending;
      pending = undefined;
      if (activity) {
        await send({
          method: "POST",
          body: { version: VERSION, action: "update", generation, sequence: ++sequence, ...activity },
        });
      }
      if (closed || !visible()) return;
      const snapshot = await send<CitySnapshot>({ headers: { "X-City-Session": generation } });
      if (snapshot.version !== VERSION || !Array.isArray(snapshot.friends)) throw new Error("Unknown City snapshot.");
      if (!closed && visible() && sameLearner()) {
        show(snapshot.friends);
      }
      misses = 0;
    } catch (error) {
      if (closed) return;
      if (error instanceof ApiError && error.fromService) {
        if ([401, 403, 404].includes(error.status) || error.code === "presence_replaced") {
          denied = true;
          pending = undefined;
          show([]);
          return;
        }
        if (error.code === "presence_rejoin") {
          generation = undefined;
          pending = undefined;
          show([]);
          delay = 0;
          return;
        }
      }
      misses += 1;
      if (misses >= 2) {
        show([]);
        delay = 3000;
      }
    } finally {
      busy = false;
      if (closed) void leave();
      else schedule(pending && misses === 0 ? 0 : delay);
    }
  };

  const onVisibility = () => {
    if (!visible()) {
      show([]);
      clearTimeout(timer);
    } else schedule(0);
  };

  document.addEventListener("visibilitychange", onVisibility);
  schedule(0);

  return {
    publish(activity: CityActivity) {
      if (closed || denied) return;
      pending = activity;
      if (!busy && misses === 0) schedule(0);
    },
    close() {
      closed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      if (!busy) void leave();
    },
  };
}
