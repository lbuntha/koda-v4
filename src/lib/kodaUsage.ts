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
  /** Questions asked today. Missing from an older server. */
  writingUsed?: number;
}

const DEADLINE_MS = 4_000;
const RETRY_MS = 3_000;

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
    if (!open) return;
    let live = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    // One more try when the first read fails: a server busy after a restart
    // answers late, and the note is worth a second ask, not a third.
    void fetchKodaToday().then((answer) => {
      if (!live) return;
      if (answer) setToday(answer);
      else retry = setTimeout(refresh, RETRY_MS);
    });
    return () => {
      live = false;
      if (retry) clearTimeout(retry);
    };
  }, [open, refresh]);
  /** The voice line reports seconds left as it goes; no extra request needed. */
  const setTalkLeft = useCallback((seconds: number | null) => {
    setToday((prev) => (prev ? { ...prev, talkSecondsLeft: seconds } : prev));
  }, []);
  return { today, refresh, setTalkLeft };
}
