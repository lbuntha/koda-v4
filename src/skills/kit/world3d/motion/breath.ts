/**
 * A slow breath to follow: in for 4 seconds, out for 6. Longer out than in is
 * what calms. Pure, so the ring on the glass and Koda's body read one breath
 * and can never drift apart. Six of them are exactly a minute.
 */
export const BREATH = { in: 4, out: 6 } as const;
export const BREATH_SECONDS = BREATH.in + BREATH.out;

const soft = (k: number) => (1 - Math.cos(Math.PI * k)) / 2;

export interface Breath {
  /** Which breath this is, from 0. */
  index: number;
  part: "in" | "out";
  /** 0 empty … 1 full. */
  fullness: number;
}

export function breathAt(seconds: number): Breath {
  const at = Math.max(0, seconds);
  const index = Math.floor(at / BREATH_SECONDS);
  const into = at - index * BREATH_SECONDS;
  return into < BREATH.in
    ? { index, part: "in", fullness: soft(into / BREATH.in) }
    : { index, part: "out", fullness: 1 - soft((into - BREATH.in) / BREATH.out) };
}
