import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { FirstMeeting } from "./FirstMeeting";
import { saveCompanion } from "../../lib/companionProfile";

vi.mock("../../lib/companionProfile", () => ({ saveCompanion: vi.fn() }));
vi.mock("../../lib/useKodaAvatar", () => ({ useKodaAvatar: () => "bear" }));
vi.mock("../KodaVoiceAvatar", () => ({ KodaVoiceAvatar: ({ state }: { state: string }) => <span>{state}</span> }));
vi.mock("../KodaFace", () => ({ KodaFace: () => null }));
vi.mock("../../lib/todayPlan", async (original) => ({
  ...await original<typeof import("../../lib/todayPlan")>(),
  storedPlanFor: () => ({ steps: [{ kind: "new", ref: "counting/count-in-a-row" }] }),
}));

const props = {
  learner: "mia", name: "Mia", room: true, canStudy: true,
  onSavePicture: vi.fn(), onStart: vi.fn(), lessonTitle: () => "Count in a row",
};
const press = (name: string) => fireEvent.click(screen.getByText(name));

beforeEach(() => vi.clearAllMocks());

it("greets the learner, previews a companion and starts the plan's Counting lesson", () => {
  render(<FirstMeeting {...props} />);
  expect(screen.getByText("Hi, Mia!")).toBeTruthy();
  expect(screen.getByText("waving")).toBeTruthy();
  press("Meet Koda");
  press("Fox");
  press("Show me around");
  expect(screen.getByText(/play mat/)).toBeTruthy();
  expect(screen.getByText(/Count in a row/)).toBeTruthy();
  expect(saveCompanion).not.toHaveBeenCalled();
  press("Start lesson");
  expect(saveCompanion).toHaveBeenCalledWith("mia", "fox", "completed");
  expect(props.onStart).toHaveBeenCalledWith({ kind: "new", ref: "counting/count-in-a-row" });
});

it("skips without starting a lesson or changing a child’s picture", () => {
  render(<FirstMeeting {...props} name={undefined} />);
  expect(screen.getByText("Hello!")).toBeTruthy();
  press("Skip intro");
  expect(saveCompanion).toHaveBeenCalledWith("mia", "bear", "skipped");
  expect(props.onSavePicture).not.toHaveBeenCalled();
  expect(props.onStart).not.toHaveBeenCalled();
});

it("respects study hours and gives plain Home instructions on non-3D devices", () => {
  render(<FirstMeeting {...props} room={false} canStudy={false} />);
  press("Meet Koda");
  press("Show me around");
  expect(screen.queryByText(/play mat/)).toBeNull();
  expect(screen.queryByText("Start lesson")).toBeNull();
  press("Go to Home");
  expect(props.onStart).not.toHaveBeenCalled();
});
