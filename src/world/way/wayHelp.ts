/** How much Koda helps a child find the way. The one table to change it. */
export interface WayHelp {
  /** Up to this age. */
  upTo: number;
  /** Places offered, today's lesson included. */
  places: number;
  /** Milliseconds Koda stands before anything is offered. */
  wait: number;
  /** The pictures come by themselves; false = only a small button that opens them. */
  opens: boolean;
  /** Left, right, up the stairs… at a turn. */
  words: boolean;
}

const HELP: readonly WayHelp[] = [
  { upTo: 6, places: 2, wait: 5000, opens: true, words: true },
  { upTo: 9, places: 3, wait: 6500, opens: true, words: true },
  { upTo: Infinity, places: 3, wait: 2500, opens: false, words: false },
];
/** An unknown age gets the middle help: enough for a young child, not in the way of an older one. */
const MIDDLE = HELP[1];

export const wayHelpFor = (age: number | null | undefined): WayHelp => (age == null ? MIDDLE : HELP.find((h) => age <= h.upTo)!);

/** After this many walks just for fun, today's lesson comes back sooner. */
export const FREE_WALKS = 3;
export const SOONER_MS = 2000;
