/** Seconds from the start of a repeating sequence. A short pair breaks up the longer pauses. */
const BLINKS = [2.2, 6.4, 9.5, 9.84, 14.8, 18.6];
const ease = (n: number) => {
  const t = Math.min(1, Math.max(0, n));
  return t * t * (3 - 2 * t);
};

export function blinkAt(seconds: number): number {
  const clock = seconds % 20;
  for (const start of BLINKS) {
    const t = clock - start;
    if (t < 0) break;
    if (t < 0.21) return ease(t / 0.065) * (1 - ease((t - 0.1) / 0.11));
  }
  return 0;
}

/** Brief looks to either side, with longer stretches of attention straight ahead. */
export function glanceAt(seconds: number): number {
  const t = seconds % 17;
  const look = (start: number, hold: number) => ease((t - start) / 0.36) * (1 - ease((t - start - hold) / 0.55));
  return 0.17 * look(2.2, 1.2) - 0.13 * look(8.5, 1.55) + 0.09 * look(13.6, 0.65);
}

/** One slow breath. The eyelids droop before the jaw opens and linger after it closes. */
export function yawnAt(progress: number) {
  const droop = ease(progress / 0.23) * (1 - ease((progress - 0.79) / 0.21));
  const jaw = ease((progress - 0.14) / 0.31) * (1 - ease((progress - 0.55) / 0.22));
  return { jaw, lids: 0.56 * droop + 0.44 * jaw, nod: 0.65 * droop - 1.65 * jaw };
}
