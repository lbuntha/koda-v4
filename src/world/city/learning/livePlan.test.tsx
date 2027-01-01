import { PreferencesAPI } from "../../../lib/preferences";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getLessonByLevel } from "../../../curriculum";
import { worldStepTarget } from "../../stepTarget";
import { BookStore } from "../../../library/bookStore";
import { localDayOf, setActiveLearner } from "../../../lib/learning/learningLog";
import { ChildSettingsAPI } from "../../../lib/childSettings";
import { stepKey, type TodayPlan } from "../../../lib/todayPlan";
import { TraceShelf } from "../../../trace/data/shelf";
import { PlanPanel, WorldPlanProvider } from "../../panels/PlanPanel";
import { fakeLauncher } from "./launcherHarness";

vi.mock("../../../lib/skillRegistrationApi", async load => ({
  ...await load<typeof import("../../../lib/skillRegistrationApi")>(),
  useSkillRegistrations: () => ({ registrations: [{ skillId: "market-day" }] }),
}));

const gate = vi.hoisted(() => ({ closed: false, left: 30 }));
vi.mock("../../../lib/sessionTime", async load => ({
  ...await load<typeof import("../../../lib/sessionTime")>(),
  useStudyGate: () => gate,
  studyGateNow: () => gate,
}));

const learner = "city-plan-test";
const key = "koda_today_plan_v1__" + learner;
const review = { kind: "review", ref: "market-day/meet-the-notes" } as const;
const book = BookStore.shelf()[0];
const read = { kind: "read", bookId: book.id, title: book.title } as const;

beforeEach(() => {
  localStorage.clear();
  setActiveLearner({ id: learner });
  vi.spyOn(BookStore, "ready").mockReturnValue(true);
  vi.spyOn(TraceShelf, "ready").mockReturnValue(true);
  gate.closed = false;
});

afterEach(() => {
  cleanup();
  PreferencesAPI.update({ language: null });
  setActiveLearner(null);
  localStorage.removeItem(key);
});

function open(steps: TodayPlan["steps"], journey?: import("./PlanActivity").PlanJourney,
  extra: { back?: TodayPlan["steps"][number]; finished?: TodayPlan["steps"] } = {}) {
  const plan: TodayPlan = {
    day: localDayOf(new Date()), createdAt: new Date().toISOString(),
    reviewOn: ChildSettingsAPI.for(learner).reviewEnabled, steps,
  };
  const at = new Date().toISOString();
  const done = Object.fromEntries((extra.finished ?? []).map((step) => [stepKey(step), at]));
  localStorage.setItem(key, JSON.stringify(extra.finished ? { ...plan, done } : plan));
  const onStep = fakeLauncher();
  const onClose = vi.fn();
  const onOpenHome = vi.fn();
  render(
    <WorldPlanProvider completedLevels={{}}>
      <PlanPanel journey={journey} onStep={onStep} onClose={onClose} onOpenHome={onOpenHome} back={extra.back} venue={extra.back ? "school" : undefined} />
    </WorldPlanProvider>,
  );
  return { plan, onStep, onClose, onOpenHome };
}

const start = () => screen.getByRole("button", { name: "Start here" });

describe("live world plan", () => {
  it("walks from the live plan and requires confirmation before launching the original lesson", () => {
    const onArrival = vi.fn();
    const { onStep } = open([review, read], {
      revision: 0, onArrival,
      travel: { seconds: () => 5, walk: (request, report) => report({ ...request, status: "arrived" }) },
    });
    fireEvent.click(screen.getByRole("button", { name: "Walk to Koda School" }));
    expect(onArrival).toHaveBeenCalledWith(expect.objectContaining({ step: review }), "school");
    expect(onStep).not.toHaveBeenCalled();
    fireEvent.click(start());
    expect(onStep.mock.calls).toEqual([[review]]);
  });

  it("at the door says where Koda is and offers Start, Later, another task and Go home (SC3-02)", () => {
    let arrive = () => {};
    const { onStep, onClose, onOpenHome } = open([review, read], {
      revision: 0, onArrival: vi.fn(),
      travel: { seconds: () => 5, walk: (request, report) => { arrive = () => report({ ...request, status: "arrived" }); } },
    });
    fireEvent.click(screen.getByRole("button", { name: "Walk to Koda School" }));
    // Still walking: no Go home yet, Start here is always there.
    expect(screen.queryByRole("button", { name: "Go home" })).toBeNull();
    expect(start()).toBeTruthy();
    act(() => arrive());
    expect(screen.getByText("You're at Koda School.")).toBeTruthy();
    for (const name of ["Start here", "Later", "Choose another", "Go home"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("button", { name: "Go home" }));
    expect(onOpenHome).toHaveBeenCalledOnce();
    // Arriving and going home start nothing and close nothing else.
    expect(onStep).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps a chosen book when walking is blocked", () => {
    const walk = vi.fn();
    const { onStep } = open([review, read], {
      revision: 0, onArrival: vi.fn(), travel: { seconds: () => null, walk },
    });
    fireEvent.click(screen.getByRole("button", { name: "Choose another" }));
    fireEvent.click(screen.getByText(read.title));
    expect(onStep).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /Walk to/ })).toBeNull();
    fireEvent.click(start());
    expect(walk).not.toHaveBeenCalled();
    expect(onStep.mock.calls).toEqual([[read]]);
  });

  it("rechecks remote completion between departure and confirmation", () => {
    const { plan, onStep } = open([review, read], {
      revision: 0, onArrival: vi.fn(),
      travel: { seconds: () => 5, walk: (request, report) => {
        localStorage.setItem(key, JSON.stringify({ ...plan, done: { [stepKey(review)]: new Date().toISOString() } }));
        report({ ...request, status: "arrived" });
      } },
    });
    fireEvent.click(screen.getByRole("button", { name: "Walk to Koda School" }));
    fireEvent.click(start());
    expect(onStep).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: read.title })).toBeTruthy();
  });

  it("uses the registered lesson and blocks duplicate taps", () => {
    const { onStep, onClose } = open([review, read]);
    expect(screen.getByText("Koda School")).toBeTruthy();
    const button = start();
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onStep.mock.calls).toEqual([[review]]);
    expect(onClose).toHaveBeenCalledTimes(1);
    const target = worldStepTarget(onStep.mock.calls[0][0]);
    expect(target?.kind === "lesson" && getLessonByLevel(target.levelNumber)?.ref).toBe(review.ref);
  });

  it("refreshes a remote tick before launching and offers the exact remaining book", () => {
    const { plan, onStep } = open([review, read]);
    localStorage.setItem(key, JSON.stringify({ ...plan, done: { [stepKey(review)]: new Date().toISOString() } }));
    fireEvent.click(start());
    expect(onStep).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: read.title })).toBeTruthy();
    fireEvent.click(start());
    expect(onStep.mock.calls).toEqual([[read]]);
    expect(worldStepTarget(onStep.mock.calls[0][0])).toEqual({ kind: "books", bookId: book.id });
  });

  it("rejects a replaced plan even if the lesson is unchanged", () => {
    const { plan, onStep } = open([review]);
    localStorage.setItem(key, JSON.stringify({ ...plan, createdAt: new Date(Date.now() + 1000).toISOString() }));
    fireEvent.click(start());
    expect(onStep).not.toHaveBeenCalled();
  });

  it("checks the shelf again if the book disappears before a tap", () => {
    const { onStep } = open([read, review]);
    vi.spyOn(BookStore, "shelf").mockReturnValue([]);
    fireEvent.click(start());
    expect(onStep).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: read.title })).toBeNull();
  });

  it("rechecks the study gate before launching", () => {
    const { onStep } = open([read]);
    gate.closed = true;
    fireEvent.click(start());
    expect(onStep).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Start here" })).toBeNull();
  });

  it("keeps unavailable lessons out of the launcher while allowing another choice", () => {
    const { onStep } = open([{ kind: "review", ref: "gone/lesson" }, read]);
    expect(screen.queryByRole("button", { name: "Start here" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Choose another" }));
    fireEvent.click(screen.getByText(read.title));
    expect(onStep.mock.calls).toEqual([[read]]);
  });

  describe("back at the door after studying (SC3-03)", () => {
    it("keeps unfinished work: says so and offers to carry on, or go home", () => {
      const { onStep, onOpenHome } = open([review, read], undefined, { back: review });
      expect(screen.getByText("Not finished yet. You can carry on.")).toBeTruthy();
      expect(start()).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Go home" }));
      expect(onOpenHome).toHaveBeenCalledOnce();
      expect(onStep).not.toHaveBeenCalled();
    });

    it("says well done once for a finished step, never again on the next return", () => {
      open([review, read], undefined, { back: review, finished: [review] });
      expect(screen.getByText("Well done! That one counts.")).toBeTruthy();
      cleanup();
  PreferencesAPI.update({ language: null });
      open([review, read], undefined, { back: review, finished: [review] });
      expect(screen.queryByText("Well done! That one counts.")).toBeNull();
    });

    it("asks how it went, once, then Next step shows the next card (SC9-02)", () => {
      open([review, read], undefined, { back: review, finished: [review] });
      expect(screen.getByRole("heading", { name: "How did it go?" })).toBeTruthy();
      expect(screen.getByRole("region", { name: "Next" })).toBeTruthy();
      expect(screen.getByRole("region", { name: "Next" }).textContent).not.toContain("All done");
      fireEvent.click(screen.getByRole("button", { name: "Next step" }));
      expect(screen.queryByRole("heading", { name: "How did it go?" })).toBeNull();
      cleanup();
      open([review, read], undefined, { back: review, finished: [review] });
      expect(screen.queryByRole("heading", { name: "How did it go?" })).toBeNull();
    });

    it("Done for now closes the card", () => {
      const { onClose } = open([review, read], undefined, { back: review, finished: [review] });
      fireEvent.click(screen.getByRole("button", { name: "Done for now" }));
      expect(onClose).toHaveBeenCalledOnce();
    });

    it("offers a break when today's plan is all done", () => {
      const { onStep } = open([review, read], undefined, { back: read, finished: [review, read] });
      expect(screen.getByText("All done for today. Time for a break!")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Go home" })).toBeTruthy();
      expect(onStep).not.toHaveBeenCalled();
    });

    it("shows nothing extra on an ordinary visit", () => {
      open([review, read], undefined, {});
      expect(screen.queryByText(/Well done|Not finished yet|All done for today/)).toBeNull();
      expect(screen.queryByRole("button", { name: "Go home" })).toBeNull();
    });
  });
});

it.each(["en", "km"])("SC5 preserves the selected school task across rotation in %s", language => {
  PreferencesAPI.update({ language });
  const km = language === "km";
  let arrive = () => {};
  let seconds = 8;
  vi.useFakeTimers();
  try {
    const onArrival = vi.fn();
    const { onStep } = open([review, read], {
      revision: 0, onArrival,
      travel: {
        seconds: () => seconds,
        walk(request, report) {
          arrive = () => report({ ...request, status: "arrived" });
        },
      },
    });
    const checkLabels = () => {
      for (const button of screen.getAllByRole("button")) {
        expect(button.getAttribute("aria-label") || button.textContent?.trim()).toBeTruthy();
      }
      expect(document.body.textContent).not.toContain("world.city.");
    };
    checkLabels();
    fireEvent.click(screen.getByRole("button", { name: km ? /ដើរទៅ/ : /Walk to/ }));
    seconds = 4;
    fireEvent(window, new Event("resize"));
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByText(km ? "នៅសល់ប្រហែល 4 វិនាទី" : "About 4 sec left")).toBeTruthy();
    checkLabels();
    act(arrive);
    expect(onArrival).toHaveBeenCalledWith(expect.objectContaining({ step: review }), "school");
    expect(onStep).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: km ? "ត្រឡប់ទៅផ្ទះ" : "Go home" })).toBeTruthy();
    checkLabels();
    fireEvent.click(screen.getByRole("button", { name: km ? "ចាប់ផ្ដើមនៅទីនេះ" : "Start here" }));
    expect(onStep.mock.calls).toEqual([[review]]);
  } finally {
    vi.useRealTimers();
  }
});
