import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getCourseUnits, getSkillLessons, isPracticeLesson } from "../curriculum";
import { UNIT_PICTURES } from "../curriculum/unitPictures";
import { PICTURES } from "../skills/kit/early/Picture";
import { setViewer, getViewer } from "../skills/viewer";
vi.mock("../skills/viewer", async (original) => { const real = await original<typeof import("../skills/viewer")>(); return { ...real, useAudienceViewer: real.useViewer }; });
import { LearnPage } from "./LearnPage";

const wideScreen = (wide: boolean) => vi.stubGlobal("matchMedia", (query: string) => ({ matches: wide, media: query, addEventListener() {}, removeEventListener() {} }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

setViewer({ showAllSkills: true });
const STAFF = getViewer();
const open = (skillId: string, completedLevels: Record<number, number> = {}) => {
  const onStartLesson = vi.fn();
  render(<LearnPage skillId={skillId} completedLevels={completedLevels} onBack={() => undefined} onStartLesson={onStartLesson} />);
  return onStartLesson;
};
const art = () => getSkillLessons("prek-art", STAFF);

describe("a skill's page", () => {
  it("opens with one button that names the first lesson, and no empty bar", () => {
    wideScreen(false);
    const start = open("prek-art");
    fireEvent.click(screen.getByRole("button", { name: "Start: Mix Two Colours" }));
    expect(start).toHaveBeenCalledWith(art()[0].levelNumber);
    expect(screen.queryByText(/lessons complete/)).toBeNull();
  });

  it("carries on from where the child is, in the unit they are in", () => {
    wideScreen(false);
    const taught = art().filter((lesson) => !isPracticeLesson(lesson));
    open("prek-art", Object.fromEntries(taught.slice(0, 6).map((lesson) => [lesson.levelNumber, 3])));
    expect(screen.getByRole("button", { name: /^Continue: / })).toBeTruthy();
    expect(screen.getByText("6 of 24 lessons complete")).toBeTruthy();
  });

  it("leads a finished grade on to the next one", () => {
    wideScreen(false);
    const done = getSkillLessons("kindergarten-english", STAFF).filter((lesson) => !isPracticeLesson(lesson));
    const start = open("kindergarten-english", Object.fromEntries(done.map((lesson) => [lesson.levelNumber, 2])));
    fireEvent.click(screen.getByRole("button", { name: "Next: English Builders · Grade 1" }));
    expect(start).toHaveBeenCalledWith(getSkillLessons("grade1-english", STAFF)[0].levelNumber);
  });

  it("folds and unfolds a unit on a phone, its own practice last", () => {
    wideScreen(false);
    open("prek-art");
    const colours = screen.getByRole("button", { name: /^Colours/ });
    expect(colours.getAttribute("aria-expanded")).toBe("true");
    const rows = within(document.getElementById(colours.getAttribute("aria-controls")!)!).getAllByRole("listitem");
    expect(rows).toHaveLength(6);
    expect(rows[5].textContent).toContain("Practice: Colours");
    fireEvent.click(colours);
    expect(colours.getAttribute("aria-expanded")).toBe("false");
  });

  it("shows the chosen unit's lessons beside the list where there is room", () => {
    wideScreen(true);
    open("prek-art");
    fireEvent.click(screen.getByRole("button", { name: /^Lines/ }));
    const panel = document.getElementById("unit-lessons")!;
    expect(within(panel).getByRole("heading", { name: "Lines" })).toBeTruthy();
    expect(within(panel).getByText("Wavy Lines")).toBeTruthy();
    expect(screen.getAllByText("Wavy Lines")).toHaveLength(1);
  });

  it("keeps practice that covers several units as one group at the end", () => {
    wideScreen(false);
    open("addition");
    expect(screen.getByRole("button", { name: /^Practice/ })).toBeTruthy();
  });
});

describe("a unit's name", () => {
  it("does not repeat the skill's own", () => {
    wideScreen(false);
    open("reverse-math");
    expect(screen.getByRole("button", { name: /^Undo One Step/ })).toBeTruthy();
    expect(screen.queryByText(/Reverse Math — /)).toBeNull();
  });
});

describe("unit pictures", () => {
  it("are all drawn, and all belong to a unit of the course", () => {
    const ids = new Set(getCourseUnits(STAFF).map((unit) => unit.id));
    for (const [id, name] of Object.entries(UNIT_PICTURES)) {
      expect(PICTURES.has(name), `${id}: ${name}`).toBe(true);
      expect(ids.has(id), id).toBe(true);
    }
  });
});
