/**
 * Nearby: which spot (a door, a gate, a stall…) Koda is standing by, told
 * only when it changes. Feed it Koda's pose every frame; it answers while
 * Koda stands still within `radius` of a spot, and null once Koda walks away.
 */
export interface NearbySpot<I extends string = string> {
  id: I;
  at: { x: number; z: number };
}

export function createNearby<I extends string>(spots: () => readonly NearbySpot<I>[], radius: number, onChange: (id: I | null) => void) {
  let now: I | null = null;
  return {
    /** Call each frame. `still` = Koda is standing (not walking), and in sight. */
    check(at: { x: number; z: number }, still: boolean): I | null {
      let near: I | null = null;
      if (still) {
        let best = radius;
        for (const spot of spots()) {
          const d = Math.hypot(spot.at.x - at.x, spot.at.z - at.z);
          if (d < best) {
            best = d;
            near = spot.id;
          }
        }
      }
      if (near !== now) {
        now = near;
        onChange(near);
      }
      return now;
    },
    get current() {
      return now;
    },
  };
}
