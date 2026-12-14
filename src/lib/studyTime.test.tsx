import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import React from "react";

/**
 * The daily study limit, end to end.
 *
 * `sessionTime.test.ts` pins the arithmetic. This pins the *rule* — the three
 * moving parts that have to agree before a parent's decision reaches a child:
 *
 *   1. the clock, which spends time only while a round is actually being played
 *   2. the gate, which reads the parent's cap against that clock
 *   3. the screen the child is shown once it closes
 *
 * All three ran untested before, because the gate lived as four lines inside
 * `App` and nothing could mount `App`. Every assertion here is about behaviour a
 * parent would describe: "she gets twenty minutes", "reading the menu does not
 * count", "I raised it and it let her back in".
 */

const recordDoc = vi.fn();
vi.mock("./sync", async () => {
  const kinds = await vi.importActual<typeof import("./sync/kinds")>("./sync/kinds");
  return {
    storageKeyFor: kinds.storageKeyFor,
    SyncEngine: { recordDoc: (...args: unknown[]) => recordDoc(...args) },
    SessionAPI: { current: () => ({ learnerId: "l_mia" }) },
    Permissions: { can: (perm: string) => operator && perm === "system:write" },
    System: { snapshot: () => system, subscribe: () => () => {} },
  };
});

/**
 * The family's plan and the operator's Free minutes. Paid by default, so the
 * tests about a grown-up's own cap read only that cap.
 */
let planId = "family";
let operator = false;
let system: Record<string, boolean | string> = {};
vi.mock("./billing", () => ({
  Billing: { current: () => ({ planId }), subscribe: () => () => {}, version: () => 0 },
}));

/** One child on this device, so the clock and the cap key to the same learner. */
vi.mock("./learnerProgress", () => ({ currentLearnerId: () => "l_mia" }));

const load = async () => {
  const sessionTime = await import("./sessionTime");
  const { ChildSettingsAPI } = await import("./childSettings");
  return { ...sessionTime, ChildSettingsAPI };
};

type Loaded = Awaited<ReturnType<typeof load>>;

beforeEach(() => {
  planId = "family";
  operator = false;
  system = {};
  vi.resetModules();
  recordDoc.mockClear();
  localStorage.clear();
  showTab("visible");
});

afterEach(() => {
  vi.useRealTimers();
});

/** jsdom has no real tab, so the one thing the clock asks about is set here. */
const showTab = (state: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
};

/**
 * Start a fake clock at a fixed, boring moment.
 *
 * Vitest's fake timers move `Date` along with them, and these tests advance the
 * clock by up to half an hour. Run late enough in the real day, that crosses the
 * learning-day boundary mid-test: the tally is written against one day and read
 * against the next, and comes back zero.
 *
 * It is not hypothetical. CI ran at 23:30:54Z, the "tablet lying face down" test
 * advanced 31 minutes into the next day, and a green suite went red on a change
 * that had nothing to do with it — the flake was in the test, and it had been
 * waiting since the test was written for CI to run late enough to find it.
 *
 * Mid-morning, mid-month: no boundary within reach of anything here.
 */
const FIXED_NOW = new Date("2026-05-14T09:00:00.000Z");

const useClock = () => {
  vi.useFakeTimers();
  vi.setSystemTime(FIXED_NOW);
};

/** Play for `minutes`, the way the clock actually banks it: one tick at a time. */
const play = (mod: Loaded, minutes: number) => {
  const ticks = Math.round((minutes * 60_000) / mod.TICK_MS);
  act(() => {
    vi.advanceTimersByTime(ticks * mod.TICK_MS);
  });
};

describe("the clock only counts time a child actually spends playing", () => {
  const Round: React.FC<{ open: boolean; clock: Loaded["useSessionClock"] }> = ({
    open,
    clock,
  }) => {
    clock(open);
    return null;
  };

  it("spends nothing while no round is open", async () => {
    const mod = await load();
    useClock();
    render(<Round open={false} clock={mod.useSessionClock} />);

    play(mod, 30);

    // Reading the lesson picker, or the menu, or a report is not study time.
    expect(mod.SessionTimeAPI.spentToday()).toBe(0);
  });

  it("banks the minutes a round is open", async () => {
    const mod = await load();
    useClock();
    render(<Round open clock={mod.useSessionClock} />);

    play(mod, 5);

    expect(mod.SessionTimeAPI.spentToday()).toBe(5);
  });

  it("stops the moment the round closes", async () => {
    const mod = await load();
    useClock();
    const view = render(<Round open clock={mod.useSessionClock} />);

    play(mod, 2);
    view.rerender(<Round open={false} clock={mod.useSessionClock} />);
    play(mod, 20);

    expect(mod.SessionTimeAPI.spentToday()).toBe(2);
  });

  /** The seconds of the last `playTime` doc sent for this device. */
  const lastSentSeconds = (): number | undefined => {
    const calls = recordDoc.mock.calls.filter((c) => c[0] === "playTime");
    const body = calls.at(-1)?.[2] as { devices: Record<string, number> } | undefined;
    return body ? Math.max(...Object.values(body.devices)) : undefined;
  };

  it("sends the last part-minute when the round closes, not when the child next plays here", async () => {
    const mod = await load();
    useClock();
    const view = render(<Round open clock={mod.useSessionClock} />);

    act(() => {
      vi.advanceTimersByTime(3 * mod.TICK_MS);
    });
    // Sent on the first tick, then held back by the once-a-minute wait.
    expect(lastSentSeconds()).toBe(15);

    view.rerender(<Round open={false} clock={mod.useSessionClock} />);
    expect(lastSentSeconds()).toBe(45);
  });

  it("sends it when the app goes to the background", async () => {
    const mod = await load();
    useClock();
    render(<Round open clock={mod.useSessionClock} />);

    act(() => {
      vi.advanceTimersByTime(2 * mod.TICK_MS);
    });
    showTab("hidden");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(lastSentSeconds()).toBe(30);
  });

  it("does not spend a child's day on a tablet lying face down", async () => {
    const mod = await load();
    useClock();
    render(<Round open clock={mod.useSessionClock} />);

    play(mod, 1);
    showTab("hidden");
    play(mod, 30);

    expect(mod.SessionTimeAPI.spentToday()).toBe(1);
  });
});

describe("the gate reads the parent's cap against that clock", () => {
  /** Renders the gate and reports it, the way `App` consumes it. */
  const Gate: React.FC<{ use: Loaded["useStudyGate"] }> = ({ use }) => {
    const gate = use();
    return (
      <div>
        <span data-testid="done">{String(gate.dayDone)}</span>
        <span data-testid="left">{String(gate.left)}</span>
        <span data-testid="cap">{String(gate.cap)}</span>
        <span data-testid="asleep">{String(gate.outsideHours)}</span>
        <span data-testid="closed">{String(gate.closed)}</span>
      </div>
    );
  };

  const gateFor = async (setup: (mod: Loaded) => void) => {
    const mod = await load();
    setup(mod);
    render(<Gate use={mod.useStudyGate} />);
    return mod;
  };

  const done = () => screen.getByTestId("done").textContent;
  const left = () => screen.getByTestId("left").textContent;

  it("never closes on a child whose grown-up set no cap", async () => {
    await gateFor((mod) => mod.SessionTimeAPI.record(4 * 3600));

    expect(done()).toBe("false");
    expect(left()).toBe("null");
  });

  it("stays open right up to the last minute the parent allowed", async () => {
    await gateFor((mod) => {
      mod.ChildSettingsAPI.set("l_mia", { sessionMinutes: 15 });
      mod.SessionTimeAPI.record(14 * 60);
    });

    expect(done()).toBe("false");
    expect(left()).toBe("1");
  });

  it("closes exactly on the minute the parent named", async () => {
    await gateFor((mod) => {
      mod.ChildSettingsAPI.set("l_mia", { sessionMinutes: 15 });
      mod.SessionTimeAPI.record(15 * 60);
    });

    expect(done()).toBe("true");
    expect(left()).toBe("0");
  });

  it("closes while the child is sitting there, as the clock runs out", async () => {
    const mod = await gateFor((m) => {
      m.ChildSettingsAPI.set("l_mia", { sessionMinutes: 20 });
      m.SessionTimeAPI.record(19 * 60);
    });
    expect(done()).toBe("false");

    // The clock's next tick, arriving mid-round.
    act(() => mod.SessionTimeAPI.record(60));

    expect(done()).toBe("true");
  });

  it("lets a child back in when their parent raises the cap from another device", async () => {
    const mod = await gateFor((m) => {
      m.ChildSettingsAPI.set("l_mia", { sessionMinutes: 15 });
      m.SessionTimeAPI.record(15 * 60);
    });
    expect(done()).toBe("true");

    // What sync does when a grown-up changes their mind on their phone.
    act(() => {
      mod.ChildSettingsAPI.set("l_mia", { sessionMinutes: 30 });
    });

    expect(done()).toBe("false");
    expect(left()).toBe("15");
  });

  it("gives the day back tomorrow", async () => {
    const mod = await gateFor((m) => {
      m.ChildSettingsAPI.set("l_mia", { sessionMinutes: 15 });
      m.SessionTimeAPI.record(15 * 60);
    });
    expect(done()).toBe("true");

    // The morning reading of a tally written yesterday.
    act(() => mod.SessionTimeAPI.reset());

    expect(done()).toBe("false");
  });
});

describe("a parent's twenty minutes, from the setting to the child's screen", () => {
  it("plays out end to end", async () => {
    const mod = await load();
    useClock();

    // 1. The grown-up sets it, on the Learners page.
    mod.ChildSettingsAPI.set("l_mia", { sessionMinutes: 20 });
    expect(recordDoc).toHaveBeenCalledWith(
      "childSettings",
      "l_mia",
      expect.objectContaining({ sessionMinutes: 20 }),
      { learnerId: "l_mia" },
    );

    // 2. The child plays. `App` opens the clock for exactly as long as a round is.
    const Round: React.FC<{ open: boolean }> = ({ open }) => {
      mod.useSessionClock(open);
      const gate = mod.useStudyGate();
      return gate.dayDone && gate.cap !== null ? (
        <DayDone cap={gate.cap} />
      ) : (
        <span>lesson</span>
      );
    };
    const { DayDoneScreen } = await import("../components/DayDoneScreen");
    const DayDone: React.FC<{ cap: number }> = ({ cap }) => <DayDoneScreen cap={cap} />;

    const view = render(<Round open />);
    play(mod, 19);
    expect(view.container.textContent).toContain("lesson");

    // 3. The twentieth minute lands, and the door closes under them.
    play(mod, 1);
    expect(screen.getByText(/That.s it for today/i)).toBeTruthy();

    // 4. The child is told the rule, in the number their grown-up picked.
    expect(screen.getByText(/played your 20 minutes today/i)).toBeTruthy();
  });
});

describe("the screen a child is shown when their time is up", () => {
  it("names the number the parent set, and says whose rule it is", async () => {
    const { DayDoneScreen } = await import("../components/DayDoneScreen");
    render(<DayDoneScreen cap={45} />);

    expect(screen.getByText(/played your 45 minutes today/i)).toBeTruthy();
    expect(screen.getByText(/grown-up set this/i)).toBeTruthy();
  });

  it("keeps what the child earned, and offers no way back into a lesson", async () => {
    const { DayDoneScreen } = await import("../components/DayDoneScreen");
    render(<DayDoneScreen cap={30} onGoHome={() => {}} />);

    expect(screen.getByText(/Everything you earned today is saved/i)).toBeTruthy();
    // A cap with a "five more minutes" button a child can reach is not a cap.
    const ways = screen.getAllByRole("button").map((b) => b.textContent ?? "");
    expect(ways).toEqual(["Back home"]);
  });
});

/**
 * The hours half of the rule: *when*, as against how long.
 *
 * `FIXED_NOW` above is 09:00Z, which is not 9am everywhere, so nothing here
 * leans on it — each test sets the wall clock it means with a local-time string.
 * The predicate reads `getHours()`, which is the point: a bedtime is what the
 * clock in the hall says, not what UTC says.
 */
describe("the hours a grown-up opens Koda for", () => {
  const at = (local: string) => new Date(local);

  it("is open all day and all night when nobody set a window", async () => {
    const { withinAllowedHours } = await load();

    expect(withinAllowedHours(null, at("2026-05-14T03:00:00"))).toBe(true);
    expect(withinAllowedHours(null, at("2026-05-14T23:59:00"))).toBe(true);
  });

  it("opens on the hour the parent named and shuts on the stroke of the other", async () => {
    const { withinAllowedHours } = await load();
    const school = { from: 7, to: 20 };

    // The minute before opening, and the first minute open.
    expect(withinAllowedHours(school, at("2026-05-14T06:59:00"))).toBe(false);
    expect(withinAllowedHours(school, at("2026-05-14T07:00:00"))).toBe(true);
    // The last minute open, and the stroke of eight: `to` is when it shuts.
    expect(withinAllowedHours(school, at("2026-05-14T19:59:00"))).toBe(true);
    expect(withinAllowedHours(school, at("2026-05-14T20:00:00"))).toBe(false);
  });

  it("shuts a child out at eleven at night, which is the whole reason it exists", async () => {
    const { withinAllowedHours } = await load();

    expect(withinAllowedHours({ from: 7, to: 20 }, at("2026-05-14T23:00:00"))).toBe(false);
    expect(withinAllowedHours({ from: 7, to: 20 }, at("2026-05-14T02:00:00"))).toBe(false);
  });

  it("carries a window over midnight for a household that meant it", async () => {
    const { withinAllowedHours } = await load();
    const evening = { from: 20, to: 7 };

    expect(withinAllowedHours(evening, at("2026-05-14T21:00:00"))).toBe(true);
    expect(withinAllowedHours(evening, at("2026-05-14T00:30:00"))).toBe(true);
    expect(withinAllowedHours(evening, at("2026-05-14T06:59:00"))).toBe(true);
    // And is shut in the middle of the day, which is what wrapping means.
    expect(withinAllowedHours(evening, at("2026-05-14T12:00:00"))).toBe(false);
  });

  it("says the hour the way a grown-up would", async () => {
    const { hourLabel } = await load();

    expect(hourLabel(0)).toBe("midnight");
    expect(hourLabel(12)).toBe("noon");
    expect(hourLabel(7)).toBe("7 AM");
    expect(hourLabel(20)).toBe("8 PM");
  });
});

describe("the gate, reading the hours against the wall clock", () => {
  /** The gate as the door sees it, at a named local time. */
  const gateAt = async (local: string, setup: (mod: Loaded) => void) => {
    const mod = await load();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(local));
    setup(mod);
    return mod.studyGateNow();
  };

  it("is open, with no cap spent and no window set", async () => {
    const gate = await gateAt("2026-05-14T23:00:00", () => {});

    expect(gate.outsideHours).toBe(false);
    expect(gate.closed).toBe(false);
  });

  it("closes at bedtime even though not a minute has been spent", async () => {
    const gate = await gateAt("2026-05-14T21:30:00", (m) => {
      m.ChildSettingsAPI.set("l_mia", { allowedHours: { from: 7, to: 20 } });
    });

    expect(gate.outsideHours).toBe(true);
    expect(gate.closed).toBe(true);
    // The other rule has not fired, and the child must be told which did.
    expect(gate.dayDone).toBe(false);
  });

  it("opens again in the morning with nothing else changing", async () => {
    const gate = await gateAt("2026-05-15T08:00:00", (m) => {
      m.ChildSettingsAPI.set("l_mia", { allowedHours: { from: 7, to: 20 } });
    });

    expect(gate.outsideHours).toBe(false);
    expect(gate.closed).toBe(false);
  });

  it("reports both reasons when both are true, and keeps them apart", async () => {
    const gate = await gateAt("2026-05-14T21:30:00", (m) => {
      m.ChildSettingsAPI.set("l_mia", {
        sessionMinutes: 15,
        allowedHours: { from: 7, to: 20 },
      });
      m.SessionTimeAPI.record(15 * 60);
    });

    expect(gate.dayDone).toBe(true);
    expect(gate.outsideHours).toBe(true);
    expect(gate.closed).toBe(true);
  });

  it("hands back the window, so the child's screen can name the opening hour", async () => {
    const gate = await gateAt("2026-05-14T21:30:00", (m) => {
      m.ChildSettingsAPI.set("l_mia", { allowedHours: { from: 7, to: 20 } });
    });

    expect(gate.hours).toEqual({ from: 7, to: 20 });
  });

  it("still closes on a spent cap inside the open hours", async () => {
    const gate = await gateAt("2026-05-14T10:00:00", (m) => {
      m.ChildSettingsAPI.set("l_mia", {
        sessionMinutes: 15,
        allowedHours: { from: 7, to: 20 },
      });
      m.SessionTimeAPI.record(15 * 60);
    });

    expect(gate.outsideHours).toBe(false);
    expect(gate.closed).toBe(true);
  });
});

describe("the screen a child is shown when Koda is asleep", () => {
  it("names the hour Koda wakes up rather than only refusing", async () => {
    const { KodaAsleepScreen } = await import("../components/KodaAsleepScreen");
    render(<KodaAsleepScreen opensAt={7} />);

    expect(screen.getByText(/Koda is asleep/i)).toBeTruthy();
    expect(screen.getByText(/wakes up at 7 AM/i)).toBeTruthy();
  });

  it("offers no way back into a lesson", async () => {
    const { KodaAsleepScreen } = await import("../components/KodaAsleepScreen");
    render(<KodaAsleepScreen opensAt={7} onGoHome={() => {}} />);

    const ways = screen.getAllByRole("button").map((b) => b.textContent ?? "");
    expect(ways).toEqual(["Back home"]);
  });
});

describe("the time-running-low alert", () => {
  const Alert: React.FC<{ hook: Loaded["useTimeAlert"] }> = ({ hook }) => {
    const left = hook();
    return left === null ? null : <p>{left} left</p>;
  };

  it("is due from 80% of the cap until the cap itself, and never without one", async () => {
    const { alertDue } = await load();
    expect(alertDue(23, 30)).toBe(false);
    expect(alertDue(24, 30)).toBe(true);
    expect(alertDue(29, 30)).toBe(true);
    expect(alertDue(30, 30)).toBe(false); // spent: the closed screen says so instead
    expect(alertDue(500, null)).toBe(false);
  });

  it("flashes once at 80%, goes after 4 seconds, and does not come back that day", async () => {
    useClock();
    const mod = await load();
    mod.ChildSettingsAPI.set("l_mia", { sessionMinutes: 10 });
    act(() => mod.SessionTimeAPI.record(7 * 60));
    const { unmount } = render(<Alert hook={mod.useTimeAlert} />);
    expect(screen.queryByText(/left/)).toBeNull();

    act(() => mod.SessionTimeAPI.record(60)); // 8 of 10 minutes
    expect(screen.getByText("2 left")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(mod.ALERT_MS);
    });
    expect(screen.queryByText(/left/)).toBeNull();

    // Another screen, or the app opened again: not again today.
    unmount();
    render(<Alert hook={mod.useTimeAlert} />);
    act(() => mod.SessionTimeAPI.record(60));
    expect(screen.queryByText(/left/)).toBeNull();
  });
});

describe("the Free plan's daily minutes", () => {
  it("gives a Free child the operator's minutes, and a paid child none", async () => {
    const { freePlanMinutes } = await load();
    planId = "free";
    expect(freePlanMinutes()).toBe(15);
    system = { "plan.freeMinutes": "10" };
    expect(freePlanMinutes()).toBe(10);
    system = { "plan.freeMinutes": "off" };
    expect(freePlanMinutes()).toBeNull();
    system = {};
    planId = "family";
    expect(freePlanMinutes()).toBeNull();
  });

  it("never limits an operator, who is testing rather than learning", async () => {
    const { freePlanMinutes } = await load();
    planId = "free";
    operator = true;
    expect(freePlanMinutes()).toBeNull();
  });

  it("holds the smaller of the grown-up's cap and the plan's, and says whose", async () => {
    const { effectiveCap } = await load();
    expect(effectiveCap(null, null)).toEqual({ cap: null, reason: null });
    expect(effectiveCap(20, null)).toEqual({ cap: 20, reason: "parent" });
    expect(effectiveCap(null, 15)).toEqual({ cap: 15, reason: "plan" });
    expect(effectiveCap(30, 15)).toEqual({ cap: 15, reason: "plan" });
    expect(effectiveCap(10, 15)).toEqual({ cap: 10, reason: "parent" });
    expect(effectiveCap(15, 15)).toEqual({ cap: 15, reason: "parent" });
  });

  it("closes a Free child's day after the free minutes, played across devices", async () => {
    const { studyGateNow, SessionTimeAPI } = await load();
    planId = "free";
    system = { "plan.freeMinutes": "10" };
    SessionTimeAPI.record(9 * 60);
    expect(studyGateNow()).toMatchObject({ cap: 10, capReason: "plan", dayDone: false, left: 1 });
    SessionTimeAPI.record(60);
    expect(studyGateNow()).toMatchObject({ capReason: "plan", dayDone: true, closed: true });
    // Paying opens it again at once: the same minutes, no Koda limit.
    planId = "family";
    expect(studyGateNow()).toMatchObject({ cap: null, dayDone: false, closed: false });
  });

  it("does not tell the grown-up the Free minutes were their limit", async () => {
    const { SessionTimeAPI, ChildSettingsAPI } = await load();
    const noted = () => Object.keys(localStorage).some((k) => k.startsWith("koda_daily_limit_noted_v1"));
    planId = "free";
    system = { "plan.freeMinutes": "5" };
    SessionTimeAPI.record(6 * 60);
    expect(noted()).toBe(false);
    // Their own, smaller limit is still theirs to hear about.
    system = { "plan.freeMinutes": "10" };
    ChildSettingsAPI.set("l_mia", { sessionMinutes: 5 });
    SessionTimeAPI.reset();
    SessionTimeAPI.record(6 * 60);
    expect(noted()).toBe(true);
  });

  it("tells the child it was free time, and shows grown-ups the plans", async () => {
    const { DayDoneScreen } = await import("../components/DayDoneScreen");
    const openPlans = vi.fn();
    render(<DayDoneScreen cap={15} reason="plan" onOpenPlans={openPlans} />);
    expect(screen.getByText("That's today's free time!")).toBeTruthy();
    expect(screen.getByTestId("free-plan-note").textContent).toContain("15 minutes a day");
    act(() => screen.getByText("See plans").click());
    expect(openPlans).toHaveBeenCalled();
  });

  it("keeps the grown-up's own screen free of any plan talk", async () => {
    const { DayDoneScreen } = await import("../components/DayDoneScreen");
    render(<DayDoneScreen cap={20} />);
    expect(screen.queryByTestId("free-plan-note")).toBeNull();
    expect(screen.queryByText("See plans")).toBeNull();
  });
});


it("uses the weekend window and cap only when enabled and respects the plan", async () => {
  const { ChildSettingsAPI, studyGateNow } = await load();
  const friday = new Date(2026, 7, 14, 10);
  const saturday = new Date(2026, 7, 15, 10);
  const sunday = new Date(2026, 7, 16, 10);
  ChildSettingsAPI.set("l_mia", {
    sessionMinutes: 20, allowedHours: { from: 16, to: 20 },
    weekend: { sessionMinutes: 45, allowedHours: { from: 9, to: 18 } },
  });
  expect(studyGateNow(friday)).toMatchObject({ cap: 20, outsideHours: true });
  expect(studyGateNow(saturday)).toMatchObject({ cap: 45, outsideHours: false });
  expect(studyGateNow(sunday)).toMatchObject({ cap: 45, outsideHours: false });
  planId = "free";
  expect(studyGateNow(sunday)).toMatchObject({ cap: 15, capReason: "plan" });
  planId = "family";
  ChildSettingsAPI.set("l_mia", { weekend: undefined });
  expect(studyGateNow(saturday)).toMatchObject({ cap: 20, outsideHours: true });
});


it("names the next opening across both weekend boundaries and overnight windows", async () => {
  const { ChildSettingsAPI, nextOpeningHour } = await load();
  const settings = ChildSettingsAPI.set("l_mia", {
    allowedHours: { from: 16, to: 20 },
    weekend: { sessionMinutes: 45, allowedHours: { from: 8, to: 20 } },
  });
  expect(nextOpeningHour(settings, new Date(2026, 7, 14, 15))).toBe(16);
  expect(nextOpeningHour(settings, new Date(2026, 7, 14, 20))).toBe(8);
  expect(nextOpeningHour(settings, new Date(2026, 7, 16, 21))).toBe(16);
  const overnight = ChildSettingsAPI.set("l_mia", {
    weekend: { sessionMinutes: 45, allowedHours: { from: 21, to: 6 } },
  });
  expect(nextOpeningHour(overnight, new Date(2026, 7, 14, 20))).toBe(0);
  expect(nextOpeningHour(overnight, new Date(2026, 7, 15, 12))).toBe(21);
});
