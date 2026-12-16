/**
 * Dance with Koda: a movement break. Koda shows one move at a time, the child
 * does it for real and says "I did it!". Nothing can be wrong. Styles and
 * moves are data, so a new dance is a new list (and, for a new move, one new
 * actor animation). A kit tool: any place with a Koda can run a dance.
 */

/** A move Koda's 3D body can show today. */
export type DanceMove = "jump" | "wave" | "spin" | "stretch" | "cheer" | "nod" | "point";

export interface DanceStyle {
  id: string;
  /** The moves a round picks from. */
  moves: readonly DanceMove[];
}

/** Moves in a round: short, so it stays a break. */
export const DANCE_LENGTH = 4;

/** How long Koda takes to show a move before the child's turn, in ms. */
export const SHOW_MS = 1600;

/**
 * Koda's own dance is free. The other two are prizes (a toy box each) and use
 * Koda's existing moves for now; their own moves (Romvong hand turns, robot
 * arms) come as new animations later.
 */
export const DANCE_STYLES = {
  koda: { id: "koda", moves: ["jump", "wave", "spin", "stretch", "cheer"] },
  robot: { id: "robot", moves: ["spin", "jump", "point", "nod"] },
  romvong: { id: "romvong", moves: ["wave", "spin", "nod", "cheer"] },
} as const satisfies Record<string, DanceStyle>;

export type DanceStyleId = keyof typeof DANCE_STYLES;

/** A round's moves: `length` picks, never the same move twice in a row, a new order each time. */
export function danceRound(style: DanceStyle, length = DANCE_LENGTH, random: () => number = Math.random): DanceMove[] {
  const round: DanceMove[] = [];
  while (round.length < length) {
    const open = style.moves.filter((m) => m !== round.at(-1));
    const pool = open.length ? open : style.moves;
    round.push(pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]);
  }
  return round;
}
