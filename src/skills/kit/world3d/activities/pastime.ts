import { EVENING_HOUR } from "../brain/suggest";

/**
 * Koda's own time: when nobody has tapped anything for a while, Koda does one
 * small everyday thing by itself — looks out of the window, checks the shelf,
 * waves at the child — the way a pet or a friend lives in a room. No words, no
 * panels, never a lesson or a break: it only makes the room feel alive.
 *
 * Pastimes are data. A place says which targets it has (a window, a bed…) and
 * acts the moves out; a new pastime is one more line here. A kit tool: any
 * place with a Koda can use it.
 */

/** Where a pastime happens. "here" = where Koda stands now. */
export type PastimeTarget = "here" | "window" | "shelf" | "mirror" | "bed" | "desk" | "box" | "plant" | "mat";

/** What Koda does there, with the moves Koda's body has today. */
export type PastimeMove =
  | "look" // turn to the thing and look at it a moment
  | "lookAround" // glance left, then right
  | "think"
  | "nod"
  | "wave" // turn to the child and wave
  | "stretch"
  | "yawn"
  | "dance"
  | "spin"
  | "cheer";

export interface Pastime {
  id: string;
  to: PastimeTarget;
  moves: readonly PastimeMove[];
}

export const PASTIMES: readonly Pastime[] = [
  { id: "window", to: "window", moves: ["look", "think"] },
  { id: "shelf", to: "shelf", moves: ["look", "nod"] },
  { id: "mirror", to: "mirror", moves: ["look", "wave"] },
  { id: "bed", to: "bed", moves: ["look", "stretch"] },
  { id: "plant", to: "plant", moves: ["look", "nod"] },
  { id: "box", to: "box", moves: ["look", "cheer"] },
  { id: "desk", to: "desk", moves: ["look", "think"] },
  { id: "mat", to: "mat", moves: ["dance"] },
  { id: "lookAround", to: "here", moves: ["lookAround"] },
  { id: "wave", to: "here", moves: ["wave"] },
  { id: "stretch", to: "here", moves: ["stretch"] },
  { id: "spin", to: "here", moves: ["spin", "nod"] },
];

/** Keep the same places and selection weights, but wind down instead of waking up. */
export function pastimeMoves(pastime: Pastime, hour: number): readonly PastimeMove[] {
  if (hour < EVENING_HOUR) return pastime.moves;
  return pastime.moves.map(move => move === "stretch" ? "yawn" : move);
}

/** How long the room must be quiet before Koda starts one, in seconds (a random time in between). */
export const PASTIME_QUIET = { min: 20, max: 30 } as const;

/**
 * The next pastime: one whose target this place has, never the one just done.
 * Pastimes that walk somewhere come up twice as often as ones on the spot,
 * so Koda moves about the room.
 */
export function pickPastime(
  has: (target: PastimeTarget) => boolean,
  last: string | null,
  random: () => number = Math.random,
  list: readonly Pastime[] = PASTIMES,
): Pastime | null {
  const options = list.filter((p) => p.id !== last && (p.to === "here" || has(p.to)));
  if (!options.length) return null;
  const weight = (p: Pastime) => (p.to === "here" ? 1 : 2);
  let roll = random() * options.reduce((sum, p) => sum + weight(p), 0);
  for (const p of options) {
    roll -= weight(p);
    if (roll < 0) return p;
  }
  return options[options.length - 1];
}
