import { CoinLedger } from "../../../lib/coinLedger";
import { installCoinEarner } from "../../../lib/coinEarner";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../../../lib/preferences";
import { CHILD_SETTINGS_DEFAULTS } from "../../../lib/childSettings";
import { LearningLog, setActiveLearner } from "../../../lib/learning/learningLog";
import { KodaCityPage } from "../KodaCityPage";
import { hasLesson, initialProgram, words } from "./program";
import { schedule } from "./useCityProgram";
import { growingPlaces, maxStage } from "../../../lib/cityGrowth";

vi.mock("../../../skills/kit/world3d/supportsWebGL", () => ({ supportsWebGL: () => false }));
const learner = "city-pilot";
function open() {
  return render(<KodaCityPage learner={learner} onBack={vi.fn()} onOpen={vi.fn()} />);
}
beforeEach(() => {
  localStorage.clear();
  setActiveLearner({ id: learner });
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2026,11,21,17,15) });
  PreferencesAPI.update({ language: "en" });
});
afterEach(() => {
  cleanup();
  LearningLog.clear();
  setActiveLearner(null);
  vi.useRealTimers();
});

it("ships a different lesson each day including the day and night events", () => {
  const visits = initialProgram.visits;
  for (let i = 0; i < 7; i++) {
    const active = visits.filter(v => schedule(v, new Date(2026,11,21+i,[17,17,17,17,17,18,11][i]),CHILD_SETTINGS_DEFAULTS).active);
    expect(active.map(v => v.id)).toEqual([visits[i].id]);
    expect(hasLesson(active[0],"en")).toBe(true);
    expect(hasLesson(active[0],"km")).toBe(true);
    expect(words(active[0].name,"th")).toBe("");
  }
  for (const id of growingPlaces) expect(initialProgram.growth[id].stages).toHaveLength(maxStage(id)+1);
});

it.each(["en", "km"])("opens free pages and records just one finished lesson in %s", language => {
  PreferencesAPI.update({ language });
  const earn = vi.spyOn(CoinLedger, "earn");
  installCoinEarner();
  open();
  const v = initialProgram.visits[0];
  fireEvent.click(screen.getByRole("button",{name:language === "en" ? "My City" : "ទីក្រុងរបស់ខ្ញុំ"}));
  expect(screen.getByText(new RegExp(initialProgram.growth.library.need[language]))).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:language === "en" ? "Visitors book" : "សៀវភៅភ្ញៀវ"}));
  expect(screen.queryByText(v.name[language === "en" ? "km" : "en"])).toBeNull();
  expect(LearningLog.all()).toHaveLength(0);
  expect(earn).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:language === "en" ? "Visit" : "ទៅជួប"}));
  fireEvent.click(screen.getByRole("button",{name:/Start|ចាប់ផ្ដើម/}));
  for (const q of v.questions) {
    expect(screen.getByText(q.prompt[language])).toBeTruthy();
    fireEvent.click(screen.getByText(q.choices[q.answer][language]));
  }
  const completions = LearningLog.all().filter(e => e.type === "lesson_completed");
  expect(completions).toHaveLength(1);
  expect(completions[0]).toMatchObject({ questionsAnswered:2, stars:3, skillId:"city-visit" });
  expect(earn.mock.calls.filter(([,payment]) => payment.why === "round")).toHaveLength(1);
  earn.mockRestore();
  cleanup();
  open();
  expect(screen.queryByText(/Sophea|សុភា/)).toBeNull();
});

it("refuses a stale tap at closing time and on a learner change", () => {
  open();
  fireEvent.click(screen.getByText(/Sophea/));
  const start = screen.getByText(/Start/);
  vi.setSystemTime(new Date(2026,11,21,18,0));
  fireEvent.click(start);
  expect(LearningLog.all()).toHaveLength(0);
  cleanup();
  vi.setSystemTime(new Date(2026,11,21,17,30));
  open();
  fireEvent.click(screen.getByText(/Sophea/));
  setActiveLearner({ id:"sibling" });
  fireEvent.click(screen.getByText(/Start/));
  expect(LearningLog.deviceEvents()).toHaveLength(0);
});

it("reveals overnight work once and keeps the next preview private", () => {
  localStorage.setItem("koda_city_growth_v1__"+learner,JSON.stringify({library:["2026-12-20","2026-12-21"]}));
  open();
  fireEvent.click(screen.getByText(/While you slept/));
  expect(screen.getByText(/Coming tomorrow · Mango tree/)).toBeTruthy();
  cleanup();
  open();
  expect(screen.queryByText(/While you slept/)).toBeNull();
  expect(LearningLog.all()).toHaveLength(0);
});

it("responds to a school hours change while the City is open and shows tomorrow in the evening", async () => {
  const { cacheSystemSetting } = await import("../../../lib/sync/system");
  const { act } = await import("@testing-library/react");
  open();
  expect(screen.getByText(/Sophea/)).toBeTruthy();
  act(() => cacheSystemSetting("world.school.end","18:00"));
  expect(screen.queryByText(/Sophea/)).toBeNull();
  act(() => cacheSystemSetting("world.school.end","17:00"));
  expect(screen.getByText(/Sophea/)).toBeTruthy();
  cleanup();
  vi.setSystemTime(new Date(2026,11,21,18,30));
  open();
  expect(screen.getByText(/Tomorrow · Mekong boat builder/)).toBeTruthy();
});

it("My City shows every growing thing with its picture and % grown", () => {
  open();
  fireEvent.click(screen.getByRole("button",{name:"My City"}));
  expect(screen.getByText("Your city is 0% grown")).toBeTruthy();
  expect(screen.getAllByRole("img",{name:/0% grown, stage 0 of/})).toHaveLength(growingPlaces.length);
  expect(screen.getByText("Tap a picture to walk there.")).toBeTruthy();
});

it("a stage with an owner picture shows that picture on the card", () => {
  open();
  fireEvent.click(screen.getByRole("button",{name:"My City"}));
  expect(document.querySelectorAll(".koda-bob").length).toBe(growingPlaces.length);
});
