import type { TeachingDay } from "./learning/performance";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { accessToken, request } from "./sync";
import { LearningLog } from "./learning/learningLog";
import { JOURNAL_DAYS, buildJournal, mergeJournalEvents, type Journal, type JournalEvent } from "./learning/journal";

/**
 * "My learning" for one child: the device's own events at once, the server's
 * when they arrive.
 *
 * Offline first: on the child's own tablet the page draws from what the tablet
 * holds before any request is made, and a failed or slow request leaves it as
 * it is. A parent's phone holds none of the child's events, so it waits for
 * the server — and says so if it cannot reach it.
 */

interface JournalResponse {
  teaching?: TeachingDay[] | null;
  learnerId: string;
  days: number;
  events: JournalEvent[];
  titles: Record<string, string>;
}

/** Deadline for the server's rows: past this, the device's own answer stands. */
const JOURNAL_TIMEOUT_MS = 8_000;

export async function fetchJournal(learnerId: string, signal?: AbortSignal, teaching = false): Promise<JournalResponse> {
  const token = await accessToken();
  return request<JournalResponse>(`/sync/journal/${encodeURIComponent(learnerId)}?days=${JOURNAL_DAYS}${teaching ? "&teaching=true" : ""}`, {
    token,
    signal,
    timeoutMs: JOURNAL_TIMEOUT_MS,
  });
}

export interface JournalState {
  teaching?: TeachingDay[] | null;
  journal: Journal;
  /** Book titles by `book@rev`, from the server. */
  titles: Record<string, string>;
  /** The server has answered (or failed): nothing more is coming. */
  settled: boolean;
  /** The server could not be reached. */
  offline: boolean;
}

/** This device's own events for one learner, kept current as rounds finish. */
function useLocalEvents(learnerId: string | null): JournalEvent[] {
  const localVersion = useSyncExternalStore(LearningLog.subscribe, LearningLog.version, LearningLog.version);
  return useMemo(
    () => learnerId
      ? LearningLog.deviceEvents().filter(e => e.learnerId === learnerId) as unknown as JournalEvent[]
      : [],
    [learnerId, localVersion],
  );
}

/** The journal from this device alone: no request, so Home draws it at once and offline. */
export function useLocalJournal(learnerId: string | null): Journal {
  const local = useLocalEvents(learnerId);
  return useMemo(() => buildJournal(local), [local]);
}

export function useLearningJournal(learnerId: string | null, { teaching = false } = {}): JournalState {
  const [server, setServer] = useState<JournalResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const local = useLocalEvents(learnerId);

  useEffect(() => {
    if (!learnerId) return;
    const controller = new AbortController();
    setServer(null);
    setFailed(false);
    fetchJournal(learnerId, controller.signal, teaching)
      .then(result => {
        if (!controller.signal.aborted) setServer(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [learnerId, teaching]);

  // Effects run after paint. A previous child's response must disappear immediately.
  const current = server?.learnerId === learnerId ? server : null;
  const journal = useMemo(() => buildJournal(mergeJournalEvents(local, current?.events ?? [])), [local, current]);
  return { journal, teaching: teaching ? current?.teaching : undefined, titles: current?.titles ?? {}, settled: Boolean(current) || failed, offline: failed };
}
