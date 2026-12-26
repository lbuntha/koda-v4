import { useCallback, useEffect, useState } from "react";
import { PRESENCE_SETTINGS_EVENT } from "../../lib/presence/useOnlinePresence";
import { request } from "../../lib/sync/api";
import { withFreshToken } from "../../lib/sync/session";

export interface PresenceSharing {
  /** When the child is in Koda. */
  presence: boolean;
  /** Where the child is in Koda City; only with `presence`. */
  activity: boolean;
}

/** What friends see of a child being online. `null` while loading, or when Koda has it switched off. */
export function usePresenceSharing(learnerId: string) {
  const [sharing, setSharing] = useState<PresenceSharing | null>(null);
  const path = `/online-presence/settings/${encodeURIComponent(learnerId)}`;

  useEffect(() => {
    const controller = new AbortController();
    setSharing(null);
    void withFreshToken((token) => request<PresenceSharing>(path, { token, signal: controller.signal }))
      .then((found) => { if (!controller.signal.aborted) setSharing(found); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [path]);

  const save = useCallback(async (next: PresenceSharing) => {
    setSharing(await withFreshToken((token) => request<PresenceSharing>(path, { token, method: "PATCH", body: next })));
    window.dispatchEvent(new Event(PRESENCE_SETTINGS_EVENT));
  }, [path]);

  return { sharing, save };
}
