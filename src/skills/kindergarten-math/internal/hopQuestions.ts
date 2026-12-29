import { createMixer, nextId, type Mixer } from "../../kit/early";
import type { RoundQuestion } from "../../kit";

/** Stones on the path, both ends numbered. */
export const STONES = 6;
/** The frog sits on `start`; `steps` hops along is the number asked for. */
export interface HopQuestion extends RoundQuestion { start: number; steps: number; target: number }

const mixer = createMixer();

export function hopQuestion(index: number, pace = 0, mix: Mixer = mixer): HopQuestion {
  const step = Math.min(3, Math.max(1, index + pace));
  const start = mix.pick("start", Array.from({ length: 5 * step - 4 }, (_, i) => i));
  const steps = mix.pick("steps", [1, 2, 3, 4]);
  const target = start + steps;
  return { id: nextId("hop"), taskKind: "hop_line", expected: String(target), itemCount: STONES, start, steps, target };
}
