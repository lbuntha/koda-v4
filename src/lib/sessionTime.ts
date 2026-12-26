import { useEffect, useState, useSyncExternalStore } from "react";
import { translate } from "./i18n";

import { StreakAPI, dayKey } from "./streak";
import { currentLearnerId } from "./learnerProgress";
import { ChildSettingsAPI, studyDay, type AllowedHours, type ChildSettings } from "./childSettings";
import { noteDailyLimitReached } from "./learning/dailyLimit";
import { learnerId as deviceId } from "./learning/learningLog";
import { Permissions, SessionAPI, SyncEngine, System } from "./sync";
import { Billing } from "./billing";
import { storageKeyFor } from "./sync/kinds";
import { totalSeconds } from "./playTimeMerge";

/**
 * How long a child has been playing today.
 *
 * This device's seconds are kept here, written every tick. They also go to
 * the learner's other devices as a synced `playTime` document — one entry per
 * device, sent at most once a minute and at once when the cap is reached — and
 * the cap is read against the sum. Before, a child with a tablet *and* a phone
 * got the cap twice over (Thana, on four devices, got it four times).
 * Offline, a device counts what it knows: its own time plus whatever it last
 * heard from the others.
 *
 * The day boundary is the streak's own, not midnight, so a household that has
 * moved `dayStartHour` to 4am gets one consistent idea of "today" across the
 * flame, the daily goal and the cap.
 */

const KEY = "koda_session_time_v1";

interface Tally {
  /** The learning day these seconds belong to. */
  day: string;
  seconds: number;
}

const listeners = new Set<() => void>();
let version = 0;

const notify = () => {
  version += 1;
  for (const cb of listeners) cb();
};

const keyFor = (learnerId: string): string => `${KEY}__${learnerId}`;

const today = (now: Date = new Date()): string => dayKey(now, StreakAPI.current().dayStartHour);

const read = (learnerId: string, now: Date = new Date()): Tally => {
  try {
    const raw = localStorage.getItem(keyFor(learnerId));
    const parsed = raw ? (JSON.parse(raw) as Partial<Tally>) : null;
    const day = today(now);
    // A tally from yesterday is not this day's, and reading it as such is how a
    // cap would still be spent when a child picks the tablet up in the morning.
    if (!parsed || parsed.day !== day) return { day, seconds: 0 };
    const seconds = Number(parsed.seconds);
    return { day, seconds: Number.isFinite(seconds) && seconds > 0 ? seconds : 0 };
  } catch {
    return { day: today(now), seconds: 0 };
  }
};

/* ---------- the other devices' time, synced ---------- */

const playKey = (learnerId: string) => storageKeyFor("playTime", learnerId)!;
type PlayDoc = { day: string; devices: Record<string, number> };

const readPlay = (learnerId: string): PlayDoc | null => {
  try {
    const raw = localStorage.getItem(playKey(learnerId));
    const parsed = raw ? (JSON.parse(raw) as PlayDoc) : null;
    return parsed && typeof parsed.day === "string" ? parsed : null;
  } catch {
    return null;
  }
};

/** Seconds the learner's other devices have reported for `day`. */
const othersSeconds = (learnerId: string, day: string): number => {
  const doc = readPlay(learnerId);
  if (!doc || doc.day !== day) return 0;
  const others = Object.fromEntries(Object.entries(doc.devices ?? {}).filter(([id]) => id !== deviceId));
  return totalSeconds({ day, devices: others }, day);
};

/** When this device last sent its time, per learner: once a minute is plenty. */
const lastSent = new Map<string, number>();
export const PLAY_SEND_MS = 60_000;

const sharePlayTime = (learnerId: string, tally: Tally, force: boolean): void => {
  const doc = readPlay(learnerId);
  const devices = doc && doc.day === tally.day ? { ...doc.devices } : {};
  devices[deviceId] = tally.seconds;
  const next: PlayDoc = { day: tally.day, devices };
  try {
    localStorage.setItem(playKey(learnerId), JSON.stringify(next));
  } catch {
    /* the local tally still holds this device's time */
  }
  // Only the signed-in learner's own record: anything else is refused, and a
  // refusal stops the whole upload queue.
  if (SessionAPI.current()?.learnerId !== learnerId) return;
  const now = Date.now();
  if (!force && now - (lastSent.get(learnerId) ?? 0) < PLAY_SEND_MS) return;
  lastSent.set(learnerId, now);
  try {
    SyncEngine.recordDoc("playTime", learnerId, next as unknown as Record<string, unknown>, { learnerId });
  } catch {
    /* offline or signed out: the next send carries it */
  }
};

/* A pulled copy from another device moves the gate. */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key && e.key.startsWith(playKey(""))) notify();
  });
}

/** Whether a cap has been spent. `null` is no cap, and never reached. */
export const capReached = (spentMinutes: number, cap: number | null): boolean =>
  cap !== null && spentMinutes >= cap;

/**
 * Whether Koda is open at `now`. No window means always.
 *
 * The wall clock where the child is — `getHours()`, not the learning day — for
 * the reason `allowedHours` gives: a bedtime is what the clock in the hall says.
 *
 * Half-open, so `to` is the hour it shuts rather than the last hour allowed: at
 * 20 the window `{ from: 7, to: 20 }` is closed. A window whose `to` is at or
 * before its `from` wraps midnight, which is why this is not a single
 * comparison — 20 to 7 must be open at 23:00 and at 02:00 and shut at noon.
 */
export const withinAllowedHours = (
  hours: AllowedHours | null,
  now: Date = new Date(),
): boolean => {
  return hourAllowed(hours, now.getHours());
};

export const hourAllowed = (hours: AllowedHours | null, hour: number): boolean => {
  if (!hours) return true;
  return hours.from < hours.to
    ? hour >= hours.from && hour < hours.to
    : hour >= hours.from || hour < hours.to;
};

/** Outside the current window, the next opening may use a different day's rule. */
export function nextOpeningHour(settings: ChildSettings, now = new Date()): number {
  const todayHours = studyDay(settings, now).allowedHours;
  if (todayHours && now.getHours() < todayHours.from) return todayHours.from;
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const next = studyDay(settings, midnight).allowedHours;
  return !next || hourAllowed(next, 0) ? 0 : next.from;
}

/** An hour as a child's grown-up would say it, for both screens that name one. */
export const hourLabel = (hour: number): string => {
  // Worded per language: Khmer names the part of the day — morning, afternoon,
  // evening — where English has only AM and PM.
  if (hour === 0) return translate("time.midnight");
  if (hour === 12) return translate("time.noon");
  if (hour < 12) return translate("time.morning", { hour: String(hour) });
  return translate(hour < 18 ? "time.afternoon" : "time.evening", { hour: String(hour - 12) });
};

/* ---------- the Free plan's daily minutes ---------- */

/** The Admin > System setting: minutes a day on the Free plan, or "off". */
export const FREE_MINUTES_SETTING = "plan.freeMinutes";
/** What a device assumes before it has heard the setting. Matches the server's default. */
export const DEFAULT_FREE_MINUTES = 15;

/**
 * Minutes a day the Free plan gives each child, or `null` when it gives no limit.
 *
 * Everything is open on Free — every skill, book and course — for this many
 * minutes a day; a paid plan has no Koda limit at all (a grown-up's own limit
 * still holds). Operators and staff are never limited: they are testing, not
 * learning. Per child, because the minutes are counted per learner.
 */
export function freePlanMinutes(): number | null {
  if (Billing.current().planId !== "free") return null;
  if (Permissions.can("system:write")) return null;
  return freeMinutesSetting();
}

/** What the owner gives the Free plan, whatever this family is on. */
export function freeMinutesSetting(): number | null {
  const raw = System.snapshot()[FREE_MINUTES_SETTING];
  if (raw === undefined || raw === true) return DEFAULT_FREE_MINUTES;
  if (raw === false || raw === "off") return null;
  const n = Number.parseInt(String(raw), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Subscribe once for screens that display one or more learners' limits. */
export function useFreePlanMinutes(): number | null {
  useSyncExternalStore(Billing.subscribe, Billing.version);
  useSyncExternalStore(System.subscribe, System.snapshot);
  return freePlanMinutes();
}

/** Which limit holds today: the grown-up's, the Free plan's, or none. */
export type CapReason = "parent" | "plan" | null;

/** The smaller of the grown-up's cap and the plan's, and which one it is. A tie is the grown-up's. */
export function effectiveCap(parent: number | null, plan: number | null): { cap: number | null; reason: CapReason } {
  if (parent === null && plan === null) return { cap: null, reason: null };
  if (plan === null || (parent !== null && parent <= plan)) return { cap: parent, reason: "parent" };
  return { cap: plan, reason: "plan" };
}

/** How long is left, in whole minutes. `null` when there is no cap. */
export const minutesLeft = (spentMinutes: number, cap: number | null): number | null =>
  cap === null ? null : Math.max(0, cap - spentMinutes);

export const SessionTimeAPI = {
  version: () => version,

  subscribe(cb: () => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },

  /** Minutes played today on every device, rounded down — a part-minute has not been spent. */
  spentToday(learnerId: string = currentLearnerId(), now: Date = new Date()): number {
    return Math.floor(SessionTimeAPI.secondsToday(learnerId, now) / 60);
  },

  /** Seconds played today on every device, for a caller that needs the finer reading. */
  secondsToday(learnerId: string = currentLearnerId(), now: Date = new Date()): number {
    const mine = read(learnerId, now);
    return mine.seconds + othersSeconds(learnerId, mine.day);
  },

  /** Add time to today's tally. */
  record(seconds: number, learnerId: string = currentLearnerId(), now: Date = new Date()): void {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    const tally = read(learnerId, now);
    const next: Tally = { day: tally.day, seconds: tally.seconds + Math.round(seconds) };
    try {
      localStorage.setItem(keyFor(learnerId), JSON.stringify(next));
    } catch {
      // An unwritable store means the cap does not hold on this device. The
      // round still runs; nothing about a child's play depends on this.
    }
    // The moment the day's minutes first reach the cap is the one a parent is
    // told about. Crossing, not "over": every later tick is the same fact.
    // The grown-up is told when *their* limit is reached; the Free plan's own minutes are not theirs to hear about.
    const limit = effectiveCap(studyDay(ChildSettingsAPI.for(learnerId), now).sessionMinutes, freePlanMinutes());
    const cap = limit.reason === "parent" ? limit.cap : null;
    const plan = limit.reason === "plan" ? limit.cap : null;
    const others = othersSeconds(learnerId, tally.day);
    const crossed =
      cap !== null && Math.floor((tally.seconds + others) / 60) < cap && Math.floor((next.seconds + others) / 60) >= cap;
    if (crossed && cap !== null) noteDailyLimitReached(cap, now);
    const planCrossed =
      plan !== null && Math.floor((tally.seconds + others) / 60) < plan && Math.floor((next.seconds + others) / 60) >= plan;
    // Sent at once on the crossing, so the other devices close now, not a minute late.
    sharePlayTime(learnerId, next, crossed || planCrossed);
    notify();
  },

  /**
   * Send this device's time now, skipping the once-a-minute wait.
   *
   * For when play stops: an activity closing, or the app going to the
   * background. Without it, the last part-minute stayed on this device until
   * the child played here again, and the phone counted that much too little.
   * Sending a body already sent costs nothing — the engine skips it.
   */
  share(learnerId: string = currentLearnerId(), now: Date = new Date()): void {
    const tally = read(learnerId, now);
    if (tally.seconds > 0) sharePlayTime(learnerId, tally, true);
  },

  /** Give a child their day back. A parent's decision, never a child's. */
  reset(learnerId: string = currentLearnerId()): void {
    try {
      localStorage.removeItem(keyFor(learnerId));
    } catch {
      /* nothing to undo */
    }
    notify();
  },
};

/** City uses the same daily clock and closing screen as whole-app limits. */
export function screenTimePolicy({
  wholeApp, city, limitReached, accountOpen, profileOpen, studying, finishing = false,
}: {
  wholeApp: boolean;
  city: boolean;
  limitReached: boolean;
  accountOpen: boolean;
  profileOpen: boolean;
  studying: boolean;
  /** A book or a rest already on in the Reading Room: it is finished before the limit closes the room. */
  finishing?: boolean;
}): { closed: boolean; counting: boolean } {
  if (!wholeApp && !city) return { closed: false, counting: studying };
  return { closed: limitReached && !finishing, counting: !limitReached && !accountOpen && !profileOpen };
}

/** How often the clock is written down while a round runs. */
export const TICK_MS = 15_000;

/**
 * Count visible time while the selected usage rule applies.
 *
 * Ticks rather than timing start-to-finish, so a tab left open on a finished
 * lesson does not bank an hour, and a child who closes the app mid-round has
 * still spent the minutes they actually played. The last part-tick is dropped,
 * which errs in the child's favour — the right direction for a limit.
 */
export function useSessionClock(active: boolean): void {
  const learnerId = currentLearnerId();
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      // Only while the tab is actually in front of somebody: a backgrounded
      // tablet on a kitchen counter is not play.
      if (document.visibilityState === "visible") {
        SessionTimeAPI.record(TICK_MS / 1000, learnerId);
      }
    }, TICK_MS);
    // Play stopping is when the other devices should hear the last of it.
    const onHidden = () => {
      if (document.visibilityState === "hidden") SessionTimeAPI.share(learnerId);
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onHidden);
      SessionTimeAPI.share(learnerId);
    };
  }, [active, learnerId]);
}

/**
 * Today's study time, as one reading.
 *
 * The parent's cap and the child's spent minutes live in two stores, on two
 * different schedules — the cap arrives by sync from a grown-up's phone, the
 * clock moves while a round runs — and the rule is the pair of them read
 * together. This is that reading, in one place, subscribed to both.
 *
 * A hook rather than four lines in `App`, because those four lines *were* the
 * rule and nothing could test them: they sat inside a component that mounts
 * sign-in, sync and the whole nav shell. Here the rule is reachable on its own.
 */
export interface StudyGate {
  /** Minutes a day allowed — the grown-up's or the Free plan's, whichever is smaller — or `null` for no cap. */
  cap: number | null;
  /** Whose limit `cap` is, so the closed screen can say the right thing. */
  capReason: CapReason;
  /** Minutes played today, on this device. */
  spent: number;
  /** Minutes still available, or `null` when there is no cap. */
  left: number | null;
  /** Whether today's study time is spent, and a new round must be refused. */
  dayDone: boolean;
  /** The hours the grown-up opened, or `null` for any time of day. */
  hours: AllowedHours | null;
  /** Whether Koda is shut by the clock on the wall rather than by minutes spent. */
  outsideHours: boolean;
  /**
   * Whether a new round must be refused, for either reason.
   *
   * What the door asks. The two reasons stay separate beside it because the
   * child is told *which* — "you have had your twenty minutes" and "Koda is
   * asleep" are different sentences, and a screen that guessed would be wrong
   * half the time.
   */
  closed: boolean;
}

/**
 * The gate as it stands this instant, read fresh from both stores.
 *
 * Exists because a rendered value is the wrong thing to decide on. `dayDone`
 * moves when the clock ticks, which React hears about; `outsideHours` moves
 * when the hour changes, which nothing announces. A child sitting on the lesson
 * picker at 19:59 holds a render that said "open", and a cap read from that
 * render would let them start a round at 20:01. So the door reads this and the
 * screens read the hook.
 */
export const studyGateNow = (now: Date = new Date()): StudyGate => {
  const { sessionMinutes, allowedHours: hours } = studyDay(ChildSettingsAPI.current(), now);
  const { cap, reason: capReason } = effectiveCap(sessionMinutes, freePlanMinutes());
  const spent = SessionTimeAPI.spentToday(undefined, now);
  const dayDone = capReached(spent, cap);
  const outsideHours = !withinAllowedHours(hours, now);
  return {
    cap,
    capReason,
    spent,
    left: minutesLeft(spent, cap),
    dayDone,
    hours,
    outsideHours,
    closed: dayDone || outsideHours,
  };
};

/* `System` has no version counter: the snapshot object changes identity on every store. */
const systemVersion = (): unknown => System.snapshot();

export function useStudyGate(): StudyGate {
  // Both stores, because either one moving changes the answer: a parent
  // raising the cap from their phone must reopen the tab a child is sitting on.
  useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version);
  useSyncExternalStore(SessionTimeAPI.subscribe, SessionTimeAPI.version);
  // And the plan and the operator's setting: paying must open the tab at once.
  useSyncExternalStore(Billing.subscribe, Billing.version);
  useSyncExternalStore(System.subscribe, systemVersion);

  /*
   * The third input, and the only one with nobody to subscribe to: the hour.
   *
   * Without this, bedtime arrives on a child's screen only when something else
   * happens to re-render it — so the picker they are staring at stays open past
   * eight, and they find out by tapping it. Better that the screen changes under
   * them than that the door does.
   *
   * A capped day must also reopen on the next learning day, even when a
   * child leaves the closed screen in the foreground overnight.
   */
  const { allowedHours: hours, weekend, sessionMinutes } = ChildSettingsAPI.current();
  const watchClock = Boolean(weekend || hours || sessionMinutes || freePlanMinutes());
  const [, setBeat] = useState(0);
  useEffect(() => {
    if (!watchClock) return;
    let timer = 0;
    /*
     * Aimed at the turn of the hour rather than polling.
     *
     * The window only ever changes on the hour, so a 30-second interval would
     * re-render `App` a hundred and twenty times to catch one moment — on a
     * child's tablet, which is the device least able to spare it. A second past
     * the hour is late enough that `getHours()` has certainly moved.
     *
     * Rescheduled from inside, so a device that was asleep through the boundary
     * fires late, re-reads, and lines up again on the next one. Nothing about
     * the rule depends on this being punctual: the door reads the clock itself.
     */
    const schedule = () => {
      const now = new Date();
      const untilNextHour =
        (59 - now.getMinutes()) * 60_000 + (61 - now.getSeconds()) * 1_000;
      timer = window.setTimeout(() => {
        setBeat((beat) => beat + 1);
        schedule();
      }, untilNextHour);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [watchClock]);

  return studyGateNow();
}

/** The share of the day's minutes at which the child is told time is running low. */
export const ALERT_SHARE = 0.8;
/** How long the alert stays on screen. */
export const ALERT_MS = 4_000;

const ALERT_KEY = "koda_time_alert_v1";

/**
 * Whether the "time is running low" alert is due: a cap is set, at least 80% of
 * it is spent, and it is not spent yet (the closed screen says that instead).
 */
export const alertDue = (spentMinutes: number, cap: number | null): boolean =>
  cap !== null && cap > 0 && spentMinutes >= Math.ceil(cap * ALERT_SHARE) && spentMinutes < cap;

/** The day the alert was last shown to a learner on this device, so it shows once a day. */
export const TimeAlertAPI = {
  shownOn(learnerId: string = currentLearnerId()): string | null {
    try {
      return localStorage.getItem(`${ALERT_KEY}__${learnerId}`);
    } catch {
      return null;
    }
  },
  markShown(learnerId: string = currentLearnerId(), now: Date = new Date()): void {
    try {
      localStorage.setItem(`${ALERT_KEY}__${learnerId}`, today(now));
    } catch {
      /* without storage it may show again: a reminder twice is harmless */
    }
  },
  /** Whether it has been shown already this learning day. */
  shownToday(learnerId: string = currentLearnerId(), now: Date = new Date()): boolean {
    return TimeAlertAPI.shownOn(learnerId) === today(now);
  },
};

/**
 * The minutes left when the alert should flash now, else `null`.
 *
 * Fires once, the first time the day's minutes pass 80% of the cap, then clears
 * itself after `ALERT_MS`. It is remembered for the day, so moving between
 * screens or reopening the app does not show it again.
 */
export function useTimeAlert(): number | null {
  const { cap, spent, left } = useStudyGate();
  const [showing, setShowing] = useState<number | null>(null);
  const due = alertDue(spent, cap);
  useEffect(() => {
    if (!due || left === null || TimeAlertAPI.shownToday()) return;
    TimeAlertAPI.markShown();
    setShowing(left);
  }, [due, left]);
  useEffect(() => {
    if (showing === null) return;
    const id = setTimeout(() => setShowing(null), ALERT_MS);
    return () => clearTimeout(id);
  }, [showing]);
  return showing;
}
