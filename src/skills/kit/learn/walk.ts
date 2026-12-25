/**
 * "Let's do it together", as data: what the child taps, on their own numbers.
 *
 * Each skill turns its question into one of these pictures. Every walk carries
 * out the real method and stops one step short, so the last thing (how many in
 * all, where the hop lands, what the parts make) is the child's to work out.
 */
interface Asked {
  /** The skill's own line for what is left to work out, e.g. "walk.total". */
  task: string;
}

export type Walk =
  /** Equal groups, tapped one at a time; each shows the count so far. */
  | (Asked & { kind: "groups"; sizes: number[]; look: "plate" | "row"; count: "total" | "each" })
  /** A pile shared out: `frames[n]` is what each plate holds after n taps. */
  | (Asked & { kind: "fill"; total: number; frames: number[][]; look: "plate" | "row"; move: string })
  /** Hops on a line. `find` is what the child still has to say. */
  | (Asked & { kind: "line"; from: number; jumps: number[]; find: "landing" | "jumps" })
  /** One relationship at a time, each ending in the child's own sum. */
  | (Asked & { kind: "cards"; cards: string[] });

export const walkLength = (walk: Walk): number =>
  walk.kind === "groups" ? walk.sizes.length : walk.kind === "fill" ? walk.frames.length - 1
    : walk.kind === "line" ? walk.jumps.length : walk.cards.length;

/** The lines a skill's own catalog must hold to show this walk. */
export function walkWords(walk: Walk): string[] {
  const steps = walk.kind === "groups" ? ["walk.group"] : walk.kind === "fill" ? [walk.move]
    : walk.kind === "line" ? walk.jumps.map((jump) => (jump < 0 ? "walk.hopBack" : "walk.hopOn")) : ["walk.next"];
  return [...new Set([walk.task, ...steps, "worked.return"])];
}

const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);

/** The number a walk has reached after `taps`, when it counts something. */
export function reached(walk: Walk, taps: number): number | undefined {
  if (walk.kind === "groups") return walk.count === "total" ? sum(walk.sizes.slice(0, taps)) : walk.sizes[taps - 1];
  if (walk.kind === "line") return walk.from + sum(walk.jumps.slice(0, taps));
  return undefined;
}

/**
 * Whether the number reached is the one the child is being asked for. Koda
 * neither shows nor says that one.
 */
export const keepsBack = (walk: Walk, taps: number): boolean =>
  taps === walkLength(walk)
  && ((walk.kind === "groups" && walk.count === "total") || (walk.kind === "line" && walk.find === "landing"));

/** `size` in every group, `groups` times over. */
export const equalGroups = (groups: number, size: number): number[] => Array<number>(groups).fill(size);

/** One each to every plate, round after round. */
export const dealFrames = (plates: number, rounds: number): number[][] =>
  Array.from({ length: rounds + 1 }, (_, round) => Array<number>(plates).fill(round));

/** One full group at a time. */
export const packFrames = (groups: number, size: number): number[][] =>
  Array.from({ length: groups + 1 }, (_, made) => Array<number>(made).fill(size));
