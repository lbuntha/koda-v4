/**
 * Tangram's own settings and their defaults. The manifest lists the same
 * values (a test checks it), so a fresh install plays exactly as the code
 * falls back to.
 */
export const SETTINGS = {
  /** How close a dropped piece must land to snap into place. */
  snapHelp: "normal",
  /** Tray pieces start turned as the lesson says, always unturned, or always turned. */
  startTurns: "lesson",
  /** Seconds without progress before "Stuck? Tap Hint" shows; "off" never. */
  hintOffer: "off",
} as const;

export type SnapHelp = "gentle" | "normal" | "exact";
export type StartTurns = "lesson" | "unturned" | "turned";
export type HintOffer = "off" | "30" | "60";

/** Board units a drop may be from a spot that fits. */
export const SNAP_REACH: Record<SnapHelp, number> = { gentle: 1.6, normal: 1.1, exact: 0.6 };

export const snapReach = (value: unknown): number => SNAP_REACH[value as SnapHelp] ?? SNAP_REACH.normal;

export const hintOfferSeconds = (value: unknown): number | undefined =>
  value === "30" || value === "60" ? Number(value) : undefined;

/** Whether tray pieces start turned, given the setting and the lesson. */
export function startsTurned(setting: unknown, lessonTurns: string | undefined): boolean {
  if (setting === "turned") return true;
  if (setting === "unturned") return false;
  return lessonTurns === "random";
}
