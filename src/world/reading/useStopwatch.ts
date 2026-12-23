import { useEffect, useRef, type RefObject } from "react";
import { runWatch, startWatch, stopWatch, type Stopwatch } from "./stopwatch";

/** A stopwatch that starts now (with `before` ms on it) and stops while the app is hidden. */
export function useStopwatch(before = 0): RefObject<Stopwatch> {
  const watch = useRef<Stopwatch>({ ...startWatch(Date.now()), banked: before });
  useEffect(() => {
    const seen = () => {
      watch.current = document.hidden ? stopWatch(watch.current, Date.now()) : runWatch(watch.current, Date.now());
    };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, []);
  return watch;
}
