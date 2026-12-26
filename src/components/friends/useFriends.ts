import { useCallback, useEffect, useState } from "react";
import { translate } from "../../lib/i18n";
import { LeaderboardAPI, type FriendLists } from "../../lib/leaderboardApi";
import type { ApiError } from "../../lib/sync";

/** One child's friends and requests. Another child's late answer never lands here. */
export function useFriends(learnerId: string) {
  const [state, setState] = useState<{ learnerId: string; lists: FriendLists } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!learnerId) return;
    try {
      const lists = await LeaderboardAPI.friends(learnerId, signal);
      if (signal?.aborted) return;
      setState({ learnerId, lists });
      setError(null);
    } catch (caught) {
      if (!signal?.aborted) setError((caught as ApiError).message || translate("friends.loadError"));
    }
  }, [learnerId]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    // A parent comes back from Messenger to see whether the other family answered.
    const again = () => { if (document.visibilityState === "visible") void load(controller.signal); };
    document.addEventListener("visibilitychange", again);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", again);
    };
  }, [load]);

  /** Do one thing to a friend, then show the lists as the server has them. */
  const act = useCallback(async (change: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    try {
      await change();
      await load();
      return true;
    } catch (caught) {
      setError((caught as ApiError).message);
      return false;
    } finally {
      setBusy(false);
    }
  }, [load]);

  return { lists: state?.learnerId === learnerId ? state.lists : null, error, busy, load, act };
}
