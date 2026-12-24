import { useCallback, useEffect, useState } from "react";
import { lowMemoryDevice } from "../skills/kit/world3d/perf";
import { usePresence } from "../skills/kit/world3d/ui/usePresence";

const SLOW_ASKED_KEY = "koda.home.slowAsked";

/**
 * A slow phone: Koda suggests the plain view, once per phone, and the 3D place
 * stays. `on`: only where there is a plain view to go to.
 */
export function useSlowAsk(on: boolean, onAsk?: () => void) {
  const [asking, setAsking] = useState(false);
  const shown = usePresence(asking);
  const ask = useCallback(() => {
    if (!on) return;
    try {
      if (localStorage.getItem(SLOW_ASKED_KEY)) return;
      localStorage.setItem(SLOW_ASKED_KEY, "1");
    } catch {
      return;
    }
    onAsk?.();
    setAsking(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  useEffect(() => {
    if (lowMemoryDevice()) ask();
  }, [ask]);
  return { ask, shown, close: useCallback(() => setAsking(false), []) };
}
