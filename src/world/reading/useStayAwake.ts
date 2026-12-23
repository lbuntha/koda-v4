import { useEffect } from "react";

/**
 * Keep the screen on while a child rests without touching it: a phone that
 * sleeps after 30 seconds would end the minute halfway. Quietly does nothing
 * where the browser cannot. The browser lets go by itself when the app is
 * hidden, so it is asked again on the way back.
 */
export function useStayAwake(on: boolean): void {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null;
    let live = true;
    const hold = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then((got) => {
        if (live) lock = got;
        else void got.release();
      }).catch(() => { /* low battery, or not allowed: the phone may sleep */ });
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release().catch(() => {});
    };
  }, [on]);
}
