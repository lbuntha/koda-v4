import { readInterests } from "../../lib/interests";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { FirstMeeting } from "./FirstMeeting";
import { saveCompanion } from "../../lib/companionProfile";

vi.mock("../../lib/companionProfile", () => ({ saveCompanion: vi.fn() }));
vi.mock("../../lib/useKodaAvatar", () => ({ useKodaAvatar: () => "bear" }));
vi.mock("../KodaVoiceAvatar", () => ({ KodaVoiceAvatar: ({ state }: { state: string }) => <span>{state}</span> }));
vi.mock("./CityStage", () => ({ CityStage: () => null }));
vi.mock("../../utils/audio", () => ({ playSound: vi.fn(), isVoiceEnabled: () => false }));
vi.mock("../KodaStanding", () => ({ KodaStanding: () => null }));
const start = vi.fn(async () => undefined);
vi.mock("../learn/useStarterSkills", () => ({ useStarterSkills: () => ({ picks: [{ id: "counting" }], start }) }));

const learning = { grade: 1 };
vi.mock("../../lib/learningGrade", () => ({ useLearningGrade: () => learning.grade }));
const register = vi.fn(async (_skill: string) => undefined);
vi.mock("../../lib/skillRegistrationApi", async (original) => ({
  ...await original<typeof import("../../lib/skillRegistrationApi")>(),
  registerSkillForCurrentUser: (skill: string) => register(skill),
}));
vi.mock("../learn/PlacementCheck", () => ({
  PlacementCheck: ({ skillId, onStart }: { skillId: string; onStart(level: number): void }) => (
    <button onClick={() => onStart(42)}>check {skillId}</button>
  ),
}));

const props = { learner: "mia", name: "Mia", canStudy: true, onStartLesson: vi.fn() };
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  learning.grade = 1;
});

it("greets the child, lets them pick a buddy, and opens the first lesson", () => {
  render(<FirstMeeting {...props} />);
  expect(screen.getByText("Hi, Mia!")).toBeTruthy();
  expect(screen.getByText("waving")).toBeTruthy();
  press("Let's go!");
  expect(screen.getByRole("heading", { name: "Who comes with you?" })).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Fox"));
  expect(saveCompanion).not.toHaveBeenCalled();
  press("Let's go!");
  press("Animals");
  press("Done");
  expect(readInterests("mia")).toEqual(["animals"]);
  expect(saveCompanion).toHaveBeenCalledWith("mia", "fox", "completed");
  expect(start).toHaveBeenCalledWith({ id: "counting" });
});

it("skips without starting a lesson", () => {
  render(<FirstMeeting {...props} name={undefined} />);
  expect(screen.getByText("Hello!")).toBeTruthy();
  press("Skip");
  expect(saveCompanion).toHaveBeenCalledWith("mia", "bear", "skipped");
  expect(start).not.toHaveBeenCalled();
});

it("starts no lesson outside study hours", () => {
  render(<FirstMeeting {...props} canStudy={false} />);
  press("Let's go!");
  press("Let's go!");
  press("Maybe later");
  expect(readInterests("mia")).toBeNull();
  expect(saveCompanion).toHaveBeenCalledWith("mia", "bear", "completed");
  expect(start).not.toHaveBeenCalled();
});

it("asks an older child a few questions, then opens the lesson it found", async () => {
  learning.grade = 2;
  render(<FirstMeeting {...props} />);
  press("Let's go!");
  press("Let's go!");
  expect(saveCompanion).not.toHaveBeenCalled();
  press("Maybe later");
  press("check addition");
  expect(saveCompanion).toHaveBeenCalledWith("mia", "bear", "completed");
  expect(register).toHaveBeenCalledWith("addition");
  await vi.waitFor(() => expect(props.onStartLesson).toHaveBeenCalledWith(42));
});
