import { useEffect, useRef, type RefObject } from "react";
import { runWatch, startWatch, stopWatch, type Stopwatch } from "./stopwatch";

/** A stopwatch that starts now and stops while the app is hidden. */
export function useStopwatch(): RefObject<Stopwatch> {
  const watch = useRef<Stopwatch>(startWatch(Date.now()));
  useEffect(() => {
    const seen = () => {
      watch.current = document.hidden ? stopWatch(watch.current, Date.now()) : runWatch(watch.current, Date.now());
    };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, []);
  return watch;
}
