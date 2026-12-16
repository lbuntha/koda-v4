import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/sync/api";
import { newEntry, readiness, teachingLibrary } from "../../lib/teachingLibrary";
import { TeachingLibrary } from "./TeachingLibrary";

afterEach(() => { vi.restoreAllMocks(); });

const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("drafts one method, previews both languages and publishes it for two Tangram lessons", async () => {
  vi.spyOn(teachingLibrary, "list").mockResolvedValue([]);
  const save = vi.spyOn(teachingLibrary, "save").mockImplementation(async (entry, action) =>
    ({ ...entry, revision: entry.revision + 1, published: action === "publish", hasDraft: action !== "publish" }));
  render(<TeachingLibrary />);
  await screen.findByLabelText("Strategy name");
  fill("Strategy name", "Matching edges");
  fill("Skill", "tangram");
  fireEvent.click(screen.getByLabelText("Learn the Controls"));
  fireEvent.click(screen.getByLabelText("Two Small Triangles"));
  fill("Explanation", "Find the longest edge.");
  expect(button("Preview").disabled).toBe(true);
  fireEvent.click(button("Save draft"));
  await screen.findByText("Draft saved");
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ revision: 0 }), "draft");
  fireEvent.click(screen.getByRole("tab", { name: "ខ្មែរ" }));
  fill("Explanation", "រកជ្រុងវែង។");
  fireEvent.click(button("Preview"));
  expect(screen.getByText("រកជ្រុងវែង។")).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "English" }));
  expect(screen.getByText("Find the longest edge.")).toBeTruthy();
  fireEvent.click(button("Publish"));
  await screen.findByText("Published");
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({
    revision: 1, strategy: expect.objectContaining({ lessonRefs: ["tangram/learn-the-controls", "tangram/two-make-a-triangle"] }),
  }), "publish");
  fireEvent.click(button("New strategy"));
  expect((screen.getByLabelText("Strategy name") as HTMLInputElement).value).toBe("");
});

it("keeps a conflicting edit in the form", async () => {
  vi.spyOn(teachingLibrary, "list").mockResolvedValue([]);
  vi.spyOn(teachingLibrary, "save").mockRejectedValue(new ApiError(409, "stale_strategy", "Conflict"));
  render(<TeachingLibrary />);
  await screen.findByLabelText("Strategy name");
  fill("Strategy name", "Rotation");
  fireEvent.click(button("Save draft"));
  await screen.findByText(/Another editor/);
  expect((screen.getByLabelText("Strategy name") as HTMLInputElement).value).toBe("Rotation");
});

it("requires matching translations and corrective guidance before preview", () => {
  const { strategy } = newEntry();
  strategy.name = "Rotation";
  strategy.lessonRefs = ["tangram/learn-the-controls"];
  const available = new Set(strategy.lessonRefs);
  strategy.en.explanation = "Turn it";
  strategy.km.explanation = "បង្វិល";
  strategy.en.mistake = "Wrong orientation";
  expect(readiness(strategy, available)).toBe("needCorrection");
  strategy.en.correction = "Check the corner";
  expect(readiness(strategy, available)).toBe("needTranslation");
  expect(readiness(strategy, new Set())).toBe("needLesson");
});
