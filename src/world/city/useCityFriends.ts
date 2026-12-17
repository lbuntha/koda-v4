import { useCallback, useEffect, useRef, useState } from "react";
import { openCityPresence } from "../../lib/presence/cityClient";
import type { CityActivity, CityFriend } from "../../lib/presence/types";
import { useSession } from "../../lib/sync";

const EMPTY: CityFriend[] = [];

export function useCityFriends(learner: string) {
  const session = useSession();
  const device = session?.learnerId === learner ? session.deviceId : undefined;
  const [friends, setFriends] = useState(EMPTY);
  const connection = useRef<ReturnType<typeof openCityPresence> | null>(null);
  const pending = useRef<CityActivity | null>(null);

  useEffect(() => {
    setFriends(EMPTY);
    if (!device || !learner) return;
    const client = openCityPresence(learner, device, setFriends);
    connection.current = client;
    if (pending.current) client.publish(pending.current);
    pending.current = null;
    return () => {
      connection.current = null;
      client.close();
    };
  }, [device, learner]);

  const publish = useCallback((activity: CityActivity) => {
    if (connection.current) connection.current.publish(activity);
    else pending.current = activity;
  }, []);
  return { friends: device ? friends : EMPTY, publish };
}
