import { useCallback, useEffect, useState } from "react";
import type { HouseRoomId } from "../../lib/houseParts";
import { HOUSE_ROOM_IDS } from "../../lib/houseParts";
import { SyncEngine } from "../../lib/sync/engine";
import { nudgeKey, storageKeyFor } from "../../lib/sync/kinds";
import { HOUSE_LOOKS, PAINTS, type HouseLookId, type PaintId } from "./looks";

/**
 * How a child decorated the house: its look, its outside colour, each room's
 * colour, and which lamps are off. Free to change, works offline, and the same
 * on every device: one more "room" (`house`) in the child's synced `roomLayout`
 * record. What is *built* is not here: that is bought, and the server's.
 */
export interface HouseStyle {
  look: HouseLookId;
  out?: PaintId;
  paint: Partial<Record<HouseRoomId, PaintId>>;
  off: readonly HouseRoomId[];
}

export const HOUSE_STYLE_START: HouseStyle = { look: "starter", paint: {}, off: [] };

const keyOf = (learner: string) => storageKeyFor("roomLayout", learner)!;
type Body = { rooms?: Record<string, Record<string, string>> };
const read = (learner: string): Body | null => {
  try {
    return JSON.parse(localStorage.getItem(keyOf(learner)) ?? "null") as Body | null;
  } catch {
    return null;
  }
};

const isPaint = (v: unknown): v is PaintId => typeof v === "string" && Object.hasOwn(PAINTS, v);

/** The saved words made safe: a look or colour this app does not know is left out. */
export function styleFrom(saved: unknown): HouseStyle {
  if (!saved || typeof saved !== "object") return HOUSE_STYLE_START;
  const s = saved as Record<string, unknown>;
  const paint: Partial<Record<HouseRoomId, PaintId>> = {};
  for (const id of HOUSE_ROOM_IDS) if (isPaint(s[`paint.${id}`])) paint[id] = s[`paint.${id}`] as PaintId;
  return {
    look: typeof s.look === "string" && Object.hasOwn(HOUSE_LOOKS, s.look) ? (s.look as HouseLookId) : "starter",
    ...(isPaint(s.out) ? { out: s.out } : {}),
    paint,
    off: HOUSE_ROOM_IDS.filter((id) => s[`light.${id}`] === "off"),
  };
}

export const styleTo = (style: HouseStyle): Record<string, string> => ({
  look: style.look,
  ...(style.out ? { out: style.out } : {}),
  ...Object.fromEntries(Object.entries(style.paint).map(([id, p]) => [`paint.${id}`, p as string])),
  ...Object.fromEntries(style.off.map((id) => [`light.${id}`, "off"])),
});

export const loadHouseStyle = (learner: string): HouseStyle => styleFrom(read(learner)?.rooms?.house);

export function saveHouseStyle(learner: string, style: HouseStyle): void {
  const body = { rooms: { ...(read(learner)?.rooms ?? {}), house: styleTo(style) } };
  try {
    localStorage.setItem(keyOf(learner), JSON.stringify(body));
    nudgeKey(keyOf(learner));
  } catch {
    /* Storage full or off: still sent, so other phones get it. */
  }
  SyncEngine.recordDoc("roomLayout", learner, body, { learnerId: learner });
}

/** The child's house style, live (another phone's change arrives too), and a way to change it. */
export function useHouseStyle(learner: string): [HouseStyle, (change: Partial<HouseStyle>) => void] {
  const [style, setStyle] = useState(() => loadHouseStyle(learner));
  useEffect(() => {
    const key = keyOf(learner);
    const pulled = (e: StorageEvent) => {
      if (e.key !== key && e.key !== null) return;
      const next = loadHouseStyle(learner);
      setStyle((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    };
    window.addEventListener("storage", pulled);
    return () => window.removeEventListener("storage", pulled);
  }, [learner]);
  const change = useCallback((by: Partial<HouseStyle>) => {
    const next = { ...loadHouseStyle(learner), ...by };
    setStyle(next);
    saveHouseStyle(learner, next);
  }, [learner]);
  return [style, change];
}
