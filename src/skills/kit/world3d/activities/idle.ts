/**
 * Koda has stood quietly for a while: a random 5–10 seconds by default, then
 * Koda may speak up ("Shall we read?"). Feed it every frame with whether Koda
 * is still; it says true once per quiet spell, then waits a new random time.
 * Any movement starts the count again. A kit tool: any place can use it.
 */
export interface IdleTimer {
  /** True on the frame the quiet spell is long enough. */
  update(dt: number, still: boolean): boolean;
  /** Start counting again (e.g. the child just did something). */
  reset(): void;
}

export function createIdle(opts: { min?: number; max?: number; random?: () => number } = {}): IdleTimer {
  const min = opts.min ?? 5;
  const max = opts.max ?? 10;
  const random = opts.random ?? Math.random;
  const pick = () => min + (max - min) * random();
  let wait = pick();
  let quiet = 0;
  return {
    update(dt, still) {
      if (!still) {
        quiet = 0;
        return false;
      }
      quiet += dt;
      if (quiet < wait) return false;
      quiet = 0;
      wait = pick();
      return true;
    },
    reset() {
      quiet = 0;
    },
  };
}
