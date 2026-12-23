import { useCallback, useEffect, useRef, useState } from "react";
import { currentAvatar } from "../useKodaAvatar";
import { wornItem } from "../shop";
import { WEARABLES } from "../wardrobe";
import { request } from "../sync/api";
import { openCityPresence } from "./cityClient";
import type { CityActivity, CityFriend, OnlineActivity, OnlineFriend, PresenceConnection } from "./types";

const EMPTY: OnlineFriend[] = [];

/** Admin-set check gaps in seconds (Admin → Koda World), with the server's defaults. */
export interface PresenceIntervals { city: number; outside: number; sharingOff: number }
export const DEFAULT_INTERVALS: PresenceIntervals = { city: 1, outside: 15, sharingOff: 300 };
/** Buddies in the 3D library only come, sit and go: seconds between checks there. Under the server's "away" limit. */
const LIBRARY_SECONDS = 3;
/** Saving the sharing choice on this phone fires this, so the check runs at once. */
export const PRESENCE_SETTINGS_EVENT = "koda:presence-settings";

function readIntervals(value: Partial<PresenceIntervals>): PresenceIntervals {
  const pick = (key: keyof PresenceIntervals) => {
    const n = Number(value[key]);
    return Number.isFinite(n) && n >= 1 ? n : DEFAULT_INTERVALS[key];
  };
  return { city: pick("city"), outside: pick("outside"), sharingOff: pick("sharingOff") };
}

/** Buddies online now (not away): the room's "online" label counts these. */
export function onlineCount(friends: readonly OnlineFriend[]): number {
  return friends.filter((friend) => !friend.away).length;
}

export interface OnlinePresenceView {
  enabled: boolean;
  connection: PresenceConnection;
  friends: readonly OnlineFriend[];
}

export function cityVisitors(friends: readonly OnlineFriend[]): CityFriend[] {
  return friends.filter((friend): friend is OnlineFriend & CityFriend => !friend.away && friend.state !== "online");
}

export function useOnlinePresence(learner?: string | null, device?: string | null, inCity = false, inLibrary = false) {
  const [enabled, setEnabled] = useState(false);
  const intervals = useRef<PresenceIntervals>(DEFAULT_INTERVALS);
  const [connection, setConnection] = useState<PresenceConnection>("unavailable");
  const [roster, setRoster] = useState<{ learner: string; device: string; friends: OnlineFriend[] }>();
  const client = useRef<ReturnType<typeof openCityPresence<OnlineFriend>> | null>(null);
  const activity = useRef<OnlineActivity>({ state: "online" });
  const offered = useRef(new Set<string>());
  const visibleCity = useRef(inCity);
  visibleCity.current = inCity;
  const visibleLibrary = useRef(inLibrary);
  visibleLibrary.current = inLibrary;

  useEffect(() => {
    if (!learner || !device) return;
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      try {
        const rollout = await request<{ enabled: boolean } & Partial<PresenceIntervals>>("/online-presence/availability", { signal: controller.signal });
        if (controller.signal.aborted) return;
        intervals.current = readIntervals(rollout);
        setEnabled(rollout.enabled === true);
      } catch {
        if (!controller.signal.aborted) retry = setTimeout(() => void check(), 5000);
      }
    };
    void check();
    return () => {
      controller.abort();
      clearTimeout(retry);
    };
  }, [learner, device]);

  useEffect(() => {
    offered.current.clear();
  }, [learner, device]);

  useEffect(() => {
    if (!enabled || !learner || !device) return;
    setRoster(undefined);
    setConnection("reconnecting");
    const next = openCityPresence<OnlineFriend>(
      learner, device, (friends) => setRoster({ learner, device, friends }),
      {
        online: true,
        status: setConnection,
        /* Still sitting in the library after a lost connection: say so again. */
        resume: () => visibleLibrary.current ? activity.current : { state: visibleCity.current ? "idle" : "online" },
        pollMs: () => (visibleCity.current ? intervals.current.city : visibleLibrary.current ? Math.min(LIBRARY_SECONDS, intervals.current.outside) : intervals.current.outside) * 1000,
        sharingOffMs: () => intervals.current.sharingOff * 1000,
        appearance: () => ({
          avatar: currentAvatar(),
          items: WEARABLES.flatMap((slot) => {
            const item = wornItem(learner, slot);
            return item ? [item.id] : [];
          }),
        }),
      },
    );
    client.current = next;
    next.publish(activity.current);
    return () => {
      client.current = null;
      next.close();
    };
  }, [enabled, learner, device]);

  // Walking into the City checks at once instead of waiting out the slow gap.
  useEffect(() => {
    if (inCity || inLibrary) client.current?.wake();
  }, [inCity, inLibrary]);

  useEffect(() => {
    const wake = () => client.current?.wake();
    window.addEventListener(PRESENCE_SETTINGS_EVENT, wake);
    return () => window.removeEventListener(PRESENCE_SETTINGS_EVENT, wake);
  }, []);

  const publish = useCallback((state: OnlineActivity) => {
    const previous = activity.current;
    if (previous.state === state.state && ("place" in previous ? previous.place : null) === ("place" in state ? state.place : null)
      && ("spot" in previous ? previous.spot : undefined) === ("spot" in state ? state.spot : undefined)) return;
    activity.current = state;
    client.current?.publish(state);
  }, []);
  const publishCity = useCallback((state: CityActivity) => {
    if (visibleCity.current) publish(state);
  }, [publish]);
  const alreadyOffered = useCallback((id: string) => offered.current.has(id), []);
  const dismiss = useCallback((id: string) => { offered.current.add(id); }, []);

  const friends = roster && roster.learner === learner && roster.device === device ? roster.friends : EMPTY;
  return { enabled, connection, friends, publish, publishCity, alreadyOffered, dismiss };
}
