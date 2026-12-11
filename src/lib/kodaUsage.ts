import { useCallback, useEffect, useState } from "react";

import { kodaDay } from "./kodaDay";
import { request } from "./sync/api";
import { accessToken } from "./sync/session";

/**
 * How much of today's Koda the active child has left.
 *
 * Read when a Koda panel opens, to say "3 questions left today". A note, not a
 * gate: the server enforces every limit itself, so a read that fails or runs
 * past its deadline answers `null` and the panel opens as usual.
 */
export interface KodaToday {
  /** `null` is no limit. */
  talkSecondsLeft: number | null;
  writingLeft: number | null;
  talkInPlan: boolean;
  writingInPlan: boolean;
}

const DEADLINE_MS = 4_000;

export async function fetchKodaToday(): Promise<KodaToday | null> {
  try {
    const token = await accessToken();
    if (!token) return null;
    const day = kodaDay();
    const query = new URLSearchParams({ tzOffsetMinutes: String(day.tzOffsetMinutes) });
    if (day.learnerId) query.set("learnerId", day.learnerId);
    return await request<KodaToday>(`/koda/usage/today?${query}`, { token, timeoutMs: DEADLINE_MS });
  } catch {
    return null;
  }
}

/** Today's allowance while a panel is open; `refresh` after a question is answered. */
export function useKodaUsage(open: boolean) {
  const [today, setToday] = useState<KodaToday | null>(null);
  const refresh = useCallback(() => {
    void fetchKodaToday().then((answer) => {
      if (answer) setToday(answer);
    });
  }, []);
  useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);
  /** The voice line reports seconds left as it goes; no extra request needed. */
  const setTalkLeft = useCallback((seconds: number | null) => {
    setToday((prev) => (prev ? { ...prev, talkSecondsLeft: seconds } : prev));
  }, []);
  return { today, refresh, setTalkLeft };
}
