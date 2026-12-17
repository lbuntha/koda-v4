import { useCallback, useEffect, useRef, useState } from "react";
import { currentAvatar } from "../useKodaAvatar";
import { wornItem } from "../shop";
import { WEARABLES } from "../wardrobe";
import { request } from "../sync/api";
import { openCityPresence } from "./cityClient";
import type { CityActivity, CityFriend, OnlineActivity, OnlineFriend, PresenceConnection } from "./types";

const EMPTY: OnlineFriend[] = [];

export interface OnlinePresenceView {
  enabled: boolean;
  connection: PresenceConnection;
  friends: readonly OnlineFriend[];
}

export function cityVisitors(friends: readonly OnlineFriend[]): CityFriend[] {
  return friends.filter((friend): friend is OnlineFriend & CityFriend => !friend.away && friend.state !== "online");
}

export function useOnlinePresence(learner?: string | null, device?: string | null, inCity = false) {
  const [enabled, setEnabled] = useState(false);
  const [connection, setConnection] = useState<PresenceConnection>("unavailable");
  const [roster, setRoster] = useState<{ learner: string; device: string; friends: OnlineFriend[] }>();
  const client = useRef<ReturnType<typeof openCityPresence<OnlineFriend>> | null>(null);
  const activity = useRef<OnlineActivity>({ state: "online" });
  const offered = useRef(new Set<string>());
  const visibleCity = useRef(inCity);
  visibleCity.current = inCity;

  useEffect(() => {
    if (!learner || !device) return;
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      try {
        const rollout = await request<{ enabled: boolean }>("/online-presence/availability", { signal: controller.signal });
        if (!controller.signal.aborted) setEnabled(rollout.enabled === true);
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
        resume: () => ({ state: visibleCity.current ? "idle" : "online" }),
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

  const publish = useCallback((state: OnlineActivity) => {
    const previous = activity.current;
    if (previous.state === state.state && ("place" in previous ? previous.place : null) === ("place" in state ? state.place : null)) return;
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
