import { SyncEngine, storageKeyFor } from "./sync";
import { currentLearnerId } from "./learnerProgress";
import { kodaAvatarId, type KodaAvatarId } from "./kodaAvatarIds";

/**
 * What a parent decides about how Koda behaves for one child.
 *
 * Its own document, keyed by the child it is *for*, for the reason
 * `dailyGoal.ts` gives at length: a parent sets these from their own device,
 * and that device holds nothing of the child's to attach them to.
 *
 * One document rather than one per control, so the next setting a parent asks
 * for is a field here and nothing else — no kind, no endpoint, no page
 * plumbing. That is what B1 bought.
 *
 * **Every default is today's behaviour.** A family that never opens this screen
 * must not notice it exists: no cap, help on, streak counted by the day. A
 * default that changed something would make shipping this a silent product
 * change for everyone who already uses Koda.
 *
 * Rights are the server's business, and it holds the matching half: writing
 * needs `learner:update`, which a parent has over their children and a student
 * over only themselves — a student being their own learner, with a row minted
 * at signup so there is something for these to be keyed to. A child's device *reads* this — it is where the rules
 * are enforced — and is refused when it tries to write. A cap a child can lift
 * is not a cap.
 */

export type GoalCadence = "daily" | "weekly";

/**
 * The hours of the day Koda is open, as whole hours on a 24-hour clock.
 *
 * A half-open window: `{ from: 7, to: 20 }` opens at 7am and shuts on the
 * stroke of 8pm. `to` before `from` wraps midnight — 20 to 7 is a household
 * whose child plays in the evening and overnight — which is unusual but is the
 * honest reading of two independent dropdowns, and the parent screen says in
 * words what it will mean rather than leaving a wrapped window to be
 * discovered by the child.
 *
 * Whole hours rather than minutes, deliberately: two lists of twenty-four a
 * parent reads at a glance, against a precision nobody has asked for. If a
 * school run needs 7:30 this becomes minutes-since-midnight and the predicate
 * does not otherwise change.
 */
export type AllowedHours = { from: number; to: number };

/**
 * Where a child's course begins.
 *
 * Three states, not two, because "follow the age band" is a standing rule rather
 * than a number somebody typed:
 *
 * - `"age"` — start where this child's age band starts, recomputed from their
 *   birth year. The default, and the only one that keeps up as a child grows.
 * - `null` — from the very first lesson, whatever their age.
 * - a level — a unit a grown-up pinned by hand, which overrides both.
 *
 * The string is deliberately not a magic number: `0` would have read as "the
 * beginning" to every existing comparison, and a sentinel like `-1` would be a
 * value nobody could recognise in a stored document six months from now.
 */
export type StartingPoint = number | "age" | null;

/*
 * A type alias rather than an interface, and not by taste: an interface has no
 * implicit index signature, so it cannot be handed to `recordDoc`, whose body
 * is a `Record<string, unknown>`. An alias can, which keeps the sync call free
 * of a cast that would have to be repeated by every store like this one.
 */
export type StudyDay = {
  /**
   * Minutes of play a day, or `null` for no cap.
   *
   * Checked when a round *starts*, never mid-round: a child two questions from
   * the end of a lesson should finish it. So the cap is a floor on when the
   * next round may begin, not a stopwatch that cuts them off — which also
   * means a session may overrun by up to one round's length, on purpose.
   */
  sessionMinutes: number | null;
  /**
   * The hours Koda answers the door, or `null` for any time of day.
   *
   * The cap beside it limits *how long*; this limits *when*, and the two are
   * not the same rule — twenty minutes is no answer to a child playing at
   * eleven at night. Checked against the wall clock where the child is, not
   * against the learning day's `dayStartHour`: a bedtime is what the clock in
   * the hall says, and a family who moved their day boundary to 4am did that to
   * the streak, not to bedtime.
   *
   * Enforced at the same door as the cap and on the same terms — a round
   * already open is finished, so a window may overrun by one round. A child
   * pulled off mid-question would learn that the app is arbitrary, which is the
   * lesson `goalCadence` exists to avoid teaching.
   */
  allowedHours: AllowedHours | null;
  /** Omitted follows the account schedule. Null switches reminders off. */
  reminderHour?: number | null;
};

export const SHIFTS = ["morning", "afternoon", "fullDay", "flexible"] as const;
export const CURRICULA = ["national", "international", "bilingual", "other"] as const;
export const GOALS = ["read", "write", "color", "puzzle"] as const;

export type ChildSettings = StudyDay & {
  /** Days the reminder may come, Monday is 0 (as the server counts). Omitted means every day. */
  reminderDays?: number[];
  weekend?: StudyDay;
  countAppTime?: boolean;
  schoolGrade?: number;
  schoolShift?: typeof SHIFTS[number];
  curriculum?: typeof CURRICULA[number];
  priorities?: string[];
  goals?: (typeof GOALS[number])[];
  /**
   * Whether Koda's help is offered to this child at all.
   *
   * Composes with the plan rather than replacing it: the family must have
   * `ai.koda` *and* the parent must have left this on. Two different people
   * saying no for two different reasons, and a child should be told which.
   */
  aiHelpEnabled: boolean;
  /**
   * Whether the streak counts days or weeks.
   *
   * `weekly` exists because for a four-to-eight-year-old a daily streak is a
   * punishment mechanic: the child does not control device access, the parent
   * does, and a run broken because Tuesday was busy teaches a six-year-old that
   * the app is arbitrary. Counting weeks keeps the reward and drops the blame.
   */
  goalCadence: GoalCadence;
  /**
   * Where this child's course begins: `"age"`, `null`, or a pinned level.
   *
   * Defaults to `"age"`, so a child is placed by the age bands the curriculum
   * already carries rather than by a grown-up guessing among a hundred and seven
   * units. `null` is now an explicit choice — "start at the very beginning" —
   * and not the absence of one.
   *
   * The manual form of placement: "Mia already knows counting to twenty, start
   * her at Unit 3." Deliberately **not** implemented by writing mastery
   * evidence the child never earned — that would poison the parent's own report
   * with concepts marked secure on zero questions answered, and the report is
   * only worth reading because it is true. This opens the door; it does not
   * claim anybody walked through it.
   *
   * Adaptive placement, when it exists, writes this same field. The manual
   * control and the automatic one then share one data model, and the report
   * stays honest under both.
   */
  startingPoint: StartingPoint;
  /**
   * Which teacher Koda is for this child, or `null` for the default.
   *
   * A child's setting rather than a family's, because that is the point of
   * having more than one: a six-year-old and an eleven-year-old in the same
   * house do not want the same teacher.
   *
   * An id that no longer exists falls back to the default rather than breaking,
   * so an operator may retire a character without stranding anybody.
   */
  personaId: string | null;
  /** The child’s choice of assistant appearance. */
  kodaAvatar: KodaAvatarId;
  /**
   * Whether Today's plan brings back mistakes and topics due for review.
   *
   * On by default — the parent asked for it to be — so this breaks the "every
   * default is today's behaviour" rule above on purpose. Only what is
   * *offered* changes: mistakes and review dates are recorded either way
   * (`learning/review.ts`), from facts the learning log already keeps, so
   * switching it back on picks up where it left off.
   */
  reviewEnabled: boolean;
  /**
   * Whether this child may play with others: racing a lesson or Rebus Rush in
   * a room with friends. On by default, like review; a grown-up switches it
   * off here. The server checks the same synced value before it lets the child
   * open or join a room (`routers/rebus_rooms.py`, `_parent_allows`).
   */
  groupPlayEnabled: boolean;
  /**
   * Playing one game with a child nobody introduced: the same age group, a
   * made-up name, no chat. Off until a grown-up turns it on; the server checks
   * it too (`routers/play.py`).
   */
  playMyAge: boolean;
  /** Learning music (`lib/music`) for this child at all. Off here is off everywhere, whatever the child chooses. */
  musicEnabled: boolean;
  /** Music in practice lessons too. Off by default: practice stays quiet. */
  musicInPractice: boolean;
  /** Songs may be downloaded on mobile data, not only on Wi-Fi. */
  musicOnMobileData: boolean;
};

export const CHILD_SETTINGS_DEFAULTS: ChildSettings = {
  sessionMinutes: null,
  allowedHours: null,
  aiHelpEnabled: true,
  goalCadence: "daily",
  startingPoint: "age",
  personaId: null,
  kodaAvatar: "bear",
  reviewEnabled: true,
  groupPlayEnabled: true,
  playMyAge: false,
  musicEnabled: true,
  musicInPractice: false,
  musicOnMobileData: false,
};

/** Below this a cap is not a limit, it is a locked door. */
export const SESSION_MINUTES_MIN = 5;
/** Three hours is not a cap anybody is enforcing; it is a shrug. */
export const SESSION_MINUTES_MAX = 180;

/** Shared prefix of every learner's key, for the storage listener below. */
const BASE_KEY = "koda_child_settings_v1";

const listeners = new Set<() => void>();
let version = 0;

const notify = () => {
  version += 1;
  for (const cb of listeners) cb();
};

const keyFor = (learnerId: string): string => storageKeyFor("childSettings", learnerId)!;

const clampMinutes = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(SESSION_MINUTES_MAX, Math.max(SESSION_MINUTES_MIN, Math.round(n)));
};

/** An hour of the day, or `null` for anything that is not one. */
const clampHour = (value: unknown): number | null => {
  // Explicitly, because `Number(null)` is `0` — a missing half of a window would
  // otherwise read as a perfectly good midnight.
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const hour = Math.floor(n);
  return hour >= 0 && hour <= 23 ? hour : null;
};

/**
 * Read a stored window, or `null` if it is not one.
 *
 * `from === to` is refused rather than stored. A zero-length window is not a
 * bedtime, it is a locked door, and it is the same judgement that keeps
 * `SESSION_MINUTES_MIN` at five: a control a parent can accidentally set to
 * "never" should decline instead.
 */
const clampHours = (value: unknown): AllowedHours | null => {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<AllowedHours>;
  const from = clampHour(raw.from);
  const to = clampHour(raw.to);
  if (from === null || to === null || from === to) return null;
  return { from, to };
};

/** Weekend settings replace the entire day, including an explicit no-limit choice. */
export function studyDay(settings: ChildSettings, now: Date): StudyDay {
  return settings.weekend && [0, 6].includes(now.getDay()) ? settings.weekend : settings;
}

/** Whether the parent wants the study reminder on this weekday. */
export const reminderOn = (settings: ChildSettings, now: Date): boolean =>
  !settings.reminderDays || settings.reminderDays.includes((now.getDay() + 6) % 7);

function reminder(raw?: Partial<StudyDay> | null) {
  if (raw?.reminderHour === null) return { reminderHour: null };
  const hour = clampHour(raw?.reminderHour);
  return hour === null ? {} : { reminderHour: hour };
}

function extraSettings(raw: Partial<ChildSettings> | null) {
  if (!raw) return {};
  const extra: Partial<ChildSettings> = {};
  if (raw.countAppTime === true) extra.countAppTime = true;
  const weekend = raw.weekend;
  if (weekend && typeof weekend === "object" && "sessionMinutes" in weekend && "allowedHours" in weekend) {
    extra.weekend = {
      sessionMinutes: weekend.sessionMinutes === null ? null : clampMinutes(weekend.sessionMinutes) ?? clampMinutes(raw.sessionMinutes),
      allowedHours: weekend.allowedHours === null ? null : clampHours(weekend.allowedHours) ?? clampHours(raw.allowedHours),
      ...reminder(weekend),
    };
  }
  const { schoolGrade, schoolShift, curriculum, priorities, goals } = raw;
  if (schoolGrade !== undefined && Number.isInteger(schoolGrade) && schoolGrade >= 1 && schoolGrade <= 12) extra.schoolGrade = schoolGrade;
  if (schoolShift && SHIFTS.includes(schoolShift)) extra.schoolShift = schoolShift;
  if (curriculum && CURRICULA.includes(curriculum)) extra.curriculum = curriculum;
  if (Array.isArray(priorities) && priorities.length) extra.priorities = [...new Set(priorities.filter(id => typeof id === "string" && id.length <= 80))].slice(0,3);
  if (Array.isArray(goals) && goals.length) extra.goals = GOALS.filter(goal => goals.includes(goal));
  if (Array.isArray(raw.reminderDays)) {
    const days = [0, 1, 2, 3, 4, 5, 6].filter((day) => raw.reminderDays!.includes(day));
    if (days.length > 0 && days.length < 7) extra.reminderDays = days;
  }
  return { ...extra, ...reminder(raw) };
}

/**
 * Read a stored body into a complete, sane settings object.
 *
 * Never throws and never returns a partial: a half-pulled document or a value
 * somebody hand-edited falls back to the default for that field alone, so one
 * bad number cannot switch off a cap that was set beside it.
 */
const sanitise = (raw: Partial<ChildSettings> | null): ChildSettings => ({
  ...extraSettings(raw),
  sessionMinutes: clampMinutes(raw?.sessionMinutes),
  allowedHours: clampHours(raw?.allowedHours),
  // `!== false`, not `?? true`: anything that is not an explicit "off" leaves
  // help on, because losing it to a malformed document is the worse failure.
  aiHelpEnabled: raw?.aiHelpEnabled !== false,
  // The other way round: only an explicit yes from a grown-up sends photos to the AI.
  goalCadence: raw?.goalCadence === "weekly" ? "weekly" : "daily",
  startingPoint: clampStart(raw?.startingPoint),
  // A string or nothing. Not checked against the roster here: this runs before
  // the roster has loaded, and an id nobody recognises already falls back to
  // the default teacher when it is looked up.
  personaId: typeof raw?.personaId === "string" && raw.personaId ? raw.personaId : null,
  kodaAvatar: kodaAvatarId(raw?.kodaAvatar),
  // On unless a grown-up said no, like `aiHelpEnabled`.
  reviewEnabled: raw?.reviewEnabled !== false,
  groupPlayEnabled: raw?.groupPlayEnabled !== false,
  // The other way round: meeting someone new takes an explicit yes.
  playMyAge: raw?.playMyAge === true,
  musicEnabled: raw?.musicEnabled !== false,
  musicInPractice: raw?.musicInPractice === true,
  musicOnMobileData: raw?.musicOnMobileData === true,
});

/**
 * A starting point: `"age"`, a level, or `null` for the very beginning.
 *
 * A document written before this field had three states carries a number or
 * `null`, and both still mean exactly what they meant. Anything unreadable falls
 * back to `"age"` rather than to `null`, because `"age"` is the default and a
 * damaged document should land on the default like every other field here.
 */
const clampStart = (value: unknown): StartingPoint => {
  if (value === "age") return "age";
  if (value === null) return null;
  if (value === undefined) return "age";
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
};

const read = (learnerId: string): ChildSettings => {
  try {
    const raw = localStorage.getItem(keyFor(learnerId));
    return sanitise(raw ? (JSON.parse(raw) as Partial<ChildSettings>) : null);
  } catch {
    return { ...CHILD_SETTINGS_DEFAULTS };
  }
};

export const ChildSettingsAPI = {
  /** Change signal for `useSyncExternalStore`. */
  version: () => version,

  subscribe(cb: () => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },

  /** One child's settings, complete, with defaults where nothing was set. */
  for(learnerId: string): ChildSettings {
    return read(learnerId);
  },

  /** The settings that apply to whoever is playing on this device right now. */
  current(): ChildSettings {
    return read(currentLearnerId());
  },

  /** Whether anybody has set anything for this child, as opposed to inheriting. */
  isSet(learnerId: string): boolean {
    try {
      return localStorage.getItem(keyFor(learnerId)) !== null;
    } catch {
      return false;
    }
  },

  /**
   * Change some of a child's settings, leaving the rest alone.
   *
   * A patch rather than a whole body, because two controls on one screen must
   * not overwrite each other — and because the document is the growth seam, so
   * a caller that predates a field should not be able to erase it.
   */
  set(learnerId: string, patch: Partial<ChildSettings>): ChildSettings {
    const next = sanitise({ ...read(learnerId), ...patch });
    try {
      localStorage.setItem(keyFor(learnerId), JSON.stringify(next));
    } catch {
      // A blocked store costs this device the saved value; the upload still
      // carries it to the child's own device.
    }
    SyncEngine.recordDoc("childSettings", learnerId, next, { learnerId });
    notify();
    return next;
  },
};

/**
 * Settings changed on another device.
 *
 * `apply.ts` writes the learner's key and announces it, so a cap a parent sets
 * on their phone reaches the child's tablet by the path a second tab already
 * uses — and the tablet is where it is enforced.
 */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (!event.key || !event.key.startsWith(`${BASE_KEY}__`)) return;
    notify();
  });
}
