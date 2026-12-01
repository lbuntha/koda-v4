/**
 * Two copies of one learner's study time today, joined.
 *
 * Body: `{ day, devices: { <deviceId>: seconds } }`. Each device writes only
 * its own entry and its seconds only grow during a day, so a join can never
 * lose time: the later day wins whole, and on the same day each device keeps
 * the larger of its two readings. A learner's time today is the sum.
 *
 * No imports: the sync table (`sync/kinds.ts`) calls it. Mirrors
 * `merge_play_time` in `server/app/services/sync.py`.
 */

type Body = Record<string, unknown>;

const devicesOf = (body: Body): Record<string, number> => {
  const raw = body.devices;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [id, s] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof s === "number" && Number.isFinite(s) && s > 0) out[id] = s;
  }
  return out;
};

export function mergePlayTime(local: Body, pulled: Body): Body {
  const ld = typeof local.day === "string" ? local.day : "";
  const pd = typeof pulled.day === "string" ? pulled.day : "";
  if (ld !== pd) return ld > pd ? { day: ld, devices: devicesOf(local) } : { day: pd, devices: devicesOf(pulled) };
  const devices = devicesOf(local);
  for (const [id, s] of Object.entries(devicesOf(pulled))) devices[id] = Math.max(devices[id] ?? 0, s);
  return { day: ld, devices };
}

/** Seconds across every device on `day`; 0 for a body from another day. */
export const totalSeconds = (body: Body | null | undefined, day: string): number =>
  body && body.day === day ? Object.values(devicesOf(body)).reduce((a, b) => a + b, 0) : 0;
