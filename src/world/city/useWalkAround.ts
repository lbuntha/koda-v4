import { useCallback, useEffect, useRef, useState } from "react";
import { createIdle } from "../../skills/kit/world3d/activities/idle";
import { createOutings, type Outing } from "../../skills/kit/world3d/activities/outings";

/** Seconds: how long the child leaves Koda alone before Koda sets off, Koda's rest between two spots, and at a door, where the child may be reading. */
const ALONE = { min: 15, max: 25 };
const REST = { min: 2, max: 5 };
const AT_DOOR = { min: 16, max: 20 };
/** Then Koda waits for the child: a forgotten phone does not walk all night. */
const SPOTS_A_WALK = 8;
/** How long Koda says where it is going. */
const SAY_MS = 3000;

export interface WalkAround<T extends Outing> {
  /** Where Koda stands; null = no 3D City here. */
  pose(): { x: number; z: number } | null;
  /** Everything Koda may walk to now. */
  spots(): readonly T[];
  /** Walk there and do what one does there; settles when done, or when the child took over. */
  visit(spot: T): Promise<void>;
  /** Something else is going on: a panel, a trip the child chose, a hello. */
  busy: boolean;
  /** Standing by a door, with its "Go in?" card up. */
  atDoor: boolean;
}

/**
 * Koda walks about the City by itself: after the child has left it alone for a
 * while, or at once with `start()`. Any touch gives Koda back to the child.
 */
export function useWalkAround<T extends Outing>(options: WalkAround<T>) {
  const now = useRef(options);
  now.current = options;
  const walking = useRef(false);
  const left = useRef(SPOTS_A_WALK);
  /** Where Koda says it is going: for a moment, as it sets off. */
  const [heading, setHeading] = useState<T | null>(null);
  /** Koda is out on a walk of its own, resting between two spots included. */
  const [alone, setAlone] = useState(false);

  const start = useCallback(() => {
    left.current = SPOTS_A_WALK;
    walking.current = true;
  }, []);

  useEffect(() => {
    let away = false;
    let hush: number | undefined;
    let last: { x: number; z: number } | null = null;
    const outings = createOutings();
    const timers = { alone: createIdle(ALONE), rest: createIdle(REST), door: createIdle(AT_DOOR) };
    const again = () => Object.values(timers).forEach((timer) => timer.reset());
    const touched = () => {
      walking.current = false;
      setHeading(null);
      setAlone(false);
      left.current = SPOTS_A_WALK;
      again();
    };
    const setOff = async (at: { x: number; z: number }) => {
      const { spots, visit } = now.current;
      const spot = outings.next(spots(), at);
      if (!spot) return;
      walking.current = true;
      left.current -= 1;
      away = true;
      setAlone(true);
      setHeading(spot);
      window.clearTimeout(hush);
      hush = window.setTimeout(() => setHeading(null), SAY_MS);
      try {
        await visit(spot);
      } finally {
        away = false;
        if (left.current <= 0) setAlone(false);
      }
    };
    const tick = () => {
      const { pose, busy, atDoor } = now.current;
      const at = pose();
      const moved = at && last && Math.hypot(at.x - last.x, at.z - last.z) > 0.05;
      last = at;
      /* At a door the child chose, the card waits for the child. */
      if (!at || moved || busy || away || document.hidden || left.current <= 0 || (atDoor && !walking.current)) return again();
      const timer = !walking.current ? timers.alone : atDoor ? timers.door : timers.rest;
      if (timer.update(1, true)) void setOff(at);
    };
    const clock = window.setInterval(tick, 1000);
    const input = ["pointerdown", "keydown", "wheel"] as const;
    input.forEach((kind) => window.addEventListener(kind, touched, { capture: true, passive: true }));
    return () => {
      window.clearInterval(clock);
      window.clearTimeout(hush);
      input.forEach((kind) => window.removeEventListener(kind, touched, { capture: true }));
    };
  }, []);

  return { start, heading, alone };
}
