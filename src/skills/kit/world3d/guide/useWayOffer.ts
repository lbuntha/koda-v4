import { useCallback, useEffect, useRef, useState } from "react";

const LOOK_MS = 500;
/** Pictures nobody taps fold into the small button after this. */
const FOLD_MS = 12_000;

export interface WayOfferOptions<T> {
  /** Koda's feet; nothing without a 3D place. */
  pose(): { x: number; z: number } | null | undefined;
  /** Milliseconds Koda stands still before anything shows. */
  wait(): number;
  /** False: only the small button comes by itself (an older child). */
  opens: boolean;
  /** Something else is going on: a trip, a panel, a hello. */
  busy: boolean;
  /** What to offer, asked once as the pictures open, so none moves under a finger. */
  make(): T | null;
}
export interface WayOffer<T> {
  /** The pictures up now. */
  shown: T | null;
  /** Folded into the small button. */
  small: boolean;
  open(): void;
  close(): void;
}

/**
 * When to show the child some places to go: once Koda has stood still for a
 * while and nothing else is going on. Gone as soon as Koda moves.
 */
export function useWayOffer<T>(options: WayOfferOptions<T>): WayOffer<T> {
  const now = useRef(options);
  now.current = options;
  const [shown, setShown] = useState<T | null>(null);
  const [small, setSmall] = useState(false);
  /** The same two, for the clock. */
  const state = useRef<"none" | "open" | "small">("none");
  const since = useRef(Date.now());

  const turn = useCallback((next: "none" | "open" | "small") => {
    since.current = Date.now();
    if (state.current === next) return;
    const made = next === "open" ? now.current.make() : null;
    if (next === "open" && !made) return;
    state.current = next;
    setShown(made);
    setSmall(next === "small");
  }, []);

  useEffect(() => {
    let last: { x: number; z: number } | null = null;
    const look = () => {
      const { pose, wait, opens, busy } = now.current;
      const at = pose() ?? null;
      const moved = !at || !last || Math.hypot(at.x - last.x, at.z - last.z) > 0.05;
      last = at && { x: at.x, z: at.z };
      if (moved || busy || document.hidden) return turn("none");
      const stood = Date.now() - since.current;
      if (state.current === "none" && stood >= wait()) turn(opens ? "open" : "small");
      else if (state.current === "open" && stood >= FOLD_MS) turn("small");
    };
    /* Looking around counts as doing something: the pictures wait their turn. */
    const touched = () => void (since.current = Date.now());
    const clock = window.setInterval(look, LOOK_MS);
    window.addEventListener("pointerdown", touched, { capture: true, passive: true });
    return () => {
      window.clearInterval(clock);
      window.removeEventListener("pointerdown", touched, { capture: true });
    };
  }, [turn]);

  const free = !options.busy;
  return { shown: free ? shown : null, small: free && small, open: useCallback(() => turn("open"), [turn]), close: useCallback(() => turn("none"), [turn]) };
}
