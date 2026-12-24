import { ApiError, request } from "../sync/api";
import { SessionAPI, withFreshToken } from "../sync/session";
import type { CityAppearance, CityFriend, CitySnapshot, OnlineActivity, OnlineFriend, PresenceConnection } from "./types";

const PATH = "/presence";
const VERSION = 1;

export function openCityPresence<Friend extends CityFriend | OnlineFriend = CityFriend>(
  learner: string,
  device: string,
  show: (friends: Friend[]) => void,
  options?: {
    online: true;
    status: (connection: PresenceConnection) => void;
    resume: () => OnlineActivity;
    appearance?: () => CityAppearance;
    /** Milliseconds to the next check: in the City, elsewhere, or with sharing off (admin-set). */
    pollMs?: () => number;
    sharingOffMs?: () => number;
  },
) {
  const path = options?.online ? "/online-presence" : PATH;
  let generation: string | undefined;
  let token: string | undefined;
  let pending: OnlineActivity | undefined;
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
      return request<T>(path, { ...options, token: fresh, timeoutMs: 2500 });
    });

  const sendDeparture = (body: { action: "leave" | "away"; generation: string; sequence?: number }) =>
    request(path, {
      method: "POST", token, keepalive: true, timeoutMs: 2500,
      body: { version: VERSION, ...body },
    }).catch(() => undefined);

  const leave = async () => {
    if (!generation || !token) return;
    const current = generation;
    generation = undefined;
    try {
      // Finish confirmed entry even if the next page already changed the active session.
      if (!options?.online && pending?.state === "entered") {
        await request(path, {
          method: "POST", token, keepalive: true, timeoutMs: 2500,
          body: { version: VERSION, action: "update", generation: current, sequence: ++sequence, ...pending },
        });
      }
    } catch {
      // A missed clean exit is bounded by the server lease.
    } finally {
      pending = undefined;
      await sendDeparture({ action: "leave", generation: current });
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
    let delay = options?.pollMs?.() ?? 1000;
    try {
      if (!generation) {
        const joined = await send<{ version: 1; generation: string }>({
          method: "POST", body: { version: VERSION, action: "join" },
        });
        if (joined.version !== VERSION) throw new Error("Unknown City protocol.");
        generation = joined.generation;
        // A fresh online lease defaults to status only. Restore City visibility
        // after consent or reconnect without replaying an earlier destination.
        pending ??= options?.resume();
      }
      if (closed) return;
      if (!visible()) {
        suspend();
        return;
      }
      // Keep the latest state while a request is in flight. A failed state is
      // discarded so reconnecting never starts a journey from an old tap.
      const activity = pending;
      pending = undefined;
      if (activity) {
        try {
          // The street shows a buddy as they look, and so do the 3D library and the Shop.
          const indoors = activity.state === "entered" && !(options?.online && (activity.place === "library" || activity.place === "shop"));
          const appearance = activity.state === "online" || indoors
            ? undefined : options?.appearance?.();
          await send({
            method: "POST",
            body: { version: VERSION, action: "update", generation, sequence: ++sequence, ...activity, appearance },
          });
        } catch (error) {
          // If a screen transition went missing, start a fresh online lease.
          if (options?.online && error instanceof ApiError && (error.isOffline || error.isServerFault)) {
            generation = undefined;
          }
          throw error;
        }
      }
      if (closed || !visible() || !generation) return;
      const viewedGeneration = generation;
      const snapshot = await send<CitySnapshot<Friend>>({ headers: { "X-City-Session": viewedGeneration } });
      if (snapshot.version !== VERSION || !Array.isArray(snapshot.friends)) throw new Error("Unknown City snapshot.");
      if (!closed && visible() && sameLearner() && viewedGeneration === generation) {
        show(snapshot.friends);
        options?.status("ready");
      }
      misses = 0;
    } catch (error) {
      if (closed) return;
      if (error instanceof ApiError && error.fromService) {
        if (options?.online && error.code === "presence_opted_out") {
          generation = undefined;
          pending = undefined;
          show([]);
          options.status("sharingOff");
          delay = options.sharingOffMs?.() ?? 5000;
          return;
        }
        if ([401, 403, 404].includes(error.status) || error.code === "presence_replaced") {
          denied = true;
          pending = undefined;
          show([]);
          options?.status("unavailable");
          return;
        }
        if (error.code === "presence_rejoin") {
          generation = undefined;
          pending = undefined;
          show([]);
          options?.status("reconnecting");
          delay = 0;
          return;
        }
      }
      misses += 1;
      if (options?.online || misses >= 2) {
        show([]);
        options?.status("reconnecting");
        if (misses >= 2) {
          // Reconnecting through the old lease could make a stale trip visible again.
          generation = undefined;
          pending = undefined;
          delay = 3000;
        }
      }
    } finally {
      busy = false;
      if (closed) void leave();
      else schedule(pending && misses === 0 ? 0 : delay);
    }
  };

  const suspend = () => {
    show([]);
    clearTimeout(timer);
    if (!generation || !token) return;
    if (options?.online) {
      void sendDeparture({ action: "away", generation, sequence: ++sequence });
    } else {
      void leave();
    }
  };

  const onVisibility = () => {
    if (!visible()) suspend();
    else {
      // A fresh visible update clears away without replaying an old trip.
      if (options?.online) pending = options.resume();
      schedule(0);
    }
  };

  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("pageshow", onPageShow);
    if (!busy) void leave();
  };
  const onPageHide = (event: PageTransitionEvent) => {
    if (event.persisted) suspend();
    else {
      close();
      // A regular React cleanup can wait for a request. An unloading page cannot.
      if (generation && token) {
        void sendDeparture({ action: "leave", generation });
        generation = undefined;
      }
    }
  };

  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted && visible()) onVisibility();
  };

  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  schedule(0);

  return {
    /** Check now (walked into the City, sharing just turned on). */
    wake() {
      if (closed || denied) return;
      if (!busy) schedule(0);
    },
    publish(activity: OnlineActivity) {
      if (closed || denied) return;
      pending = activity;
      if (!busy && misses === 0) schedule(0);
    },
    close,
  };
}
