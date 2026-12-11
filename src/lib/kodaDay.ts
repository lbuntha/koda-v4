import { SessionAPI } from "./sync/session";

/**
 * Whose day a Koda question or call counts against, as the server reads it.
 *
 * The signed-in child's id when there is one (a parent's session acting for a
 * child names them; a child's own token already is them), and the device's
 * offset from UTC so "today" is the child's today and not the server's.
 */
export function kodaDay(): { learnerId?: string; tzOffsetMinutes: number } {
  const learnerId = SessionAPI.current()?.learnerId ?? undefined;
  return { ...(learnerId ? { learnerId } : {}), tzOffsetMinutes: -new Date().getTimezoneOffset() };
}
