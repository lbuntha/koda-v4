/**
 * The tutor server's side of the daily Koda limits (`/v1/koda/usage` on the API).
 *
 * Every claim carries two credentials: the service token, which says "this is
 * the tutor server", and the caller's own token, which says whose day it is.
 *
 * Failure rules differ on purpose. Writing fails open: a question costs a
 * fraction of a cent, and a child mid-problem should not lose Koda because the
 * counter blinked. Talking fails closed: an open voice line is the expensive
 * call, and unlimited minutes must never be the result of an outage.
 */

export type LimitReason = "used_up" | "not_in_plan";

export interface DayBody {
  /** The child, when the token is a parent's acting for them. */
  learnerId?: string;
  /** The device's offset from UTC, so "today" is the child's today. */
  tzOffsetMinutes: number;
}

export interface TalkStart {
  allowed: boolean;
  /** `null` is no limit. */
  secondsLeft: number | null;
  reason: LimitReason | "unavailable" | null;
  /** The day the call is charged to, all the way to its end. */
  sessionDay: string;
}

export interface TickBody {
  learnerId?: string;
  sessionDay: string;
  seconds: number;
  tokensIn: number;
  tokensOut: number;
}

/** Seconds from the start of a call until Koda is asked to say goodbye. */
export const wrapUpDelaySeconds = (secondsLeft: number): number => Math.max(0, secondsLeft - 15);

export function createKodaUsage(apiUrl: string, serviceToken: string | undefined) {
  async function post<T>(path: string, auth: string | undefined, body: unknown): Promise<T | null> {
    if (!serviceToken || !auth) return null;
    try {
      const res = await fetch(`${apiUrl}/v1/koda/usage${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: auth,
          "X-Service-Token": serviceToken,
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) return null;
      return res.status === 204 ? ({} as T) : ((await res.json()) as T);
    } catch {
      return null;
    }
  }

  return {
    async claimWriting(auth: string | undefined, body: DayBody): Promise<{ allowed: boolean; reason: LimitReason | null }> {
      const answer = await post<{ allowed: boolean; reason: LimitReason | null }>("/writing", auth, body);
      return answer ? { allowed: answer.allowed, reason: answer.reason } : { allowed: true, reason: null };
    },

    async startTalk(auth: string | undefined, body: DayBody): Promise<TalkStart> {
      const answer = await post<TalkStart>("/talk/start", auth, body);
      return answer ?? { allowed: false, secondsLeft: 0, reason: "unavailable", sessionDay: "" };
    },

    /** Seconds left after this tick; `fallback` when the tick could not be recorded. */
    async tickTalk(auth: string | undefined, body: TickBody, fallback: number | null): Promise<number | null> {
      const answer = await post<{ secondsLeft: number | null }>("/talk/tick", auth, body);
      return answer ? answer.secondsLeft : fallback;
    },

    /** Tokens behind a written answer, for the owner's cost view. Never throws. */
    async reportWritingTokens(
      auth: string | undefined,
      body: DayBody & { tokensIn: number; tokensOut: number },
    ): Promise<void> {
      await post("/tokens", auth, { ...body, kind: "writing" });
    },
  };
}

export type KodaUsage = ReturnType<typeof createKodaUsage>;
