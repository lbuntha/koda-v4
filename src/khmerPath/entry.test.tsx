import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KhmerPathEntry } from "./KhmerPathEntry";
import { ReadContent } from "./readContent";
import { KHMER_COURSE, type CourseInfo } from "./course";
import { LastCourse } from "./lastCourse";
import { PreferencesAPI } from "../lib/preferences";

const EN: CourseInfo = { id: "en", language: "en", help: ["km"], tiles: "letters", classes: [], title: { en: "Letters and sounds" } };

beforeEach(() => {
  localStorage.clear();
  PreferencesAPI.update({ language: "en" });
  ReadContent.replace([], undefined, "km");
  ReadContent.replace([], undefined, "en");
});

describe("the Learn card", () => {
  it("is Learn Khmer while Khmer is the only course", () => {
    ReadContent.replace([], undefined, "km", KHMER_COURSE);
    const onOpen = vi.fn();
    render(<KhmerPathEntry onOpen={onOpen} />);
    expect(screen.getByText("Learn Khmer")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Learn Khmer/ }));
    expect(onOpen).toHaveBeenCalledWith("km");
  });

  it("offers a choice once a second course is live, and plays the last one", () => {
    ReadContent.replace([], undefined, "km", KHMER_COURSE);
    ReadContent.replace([], [{ id: "en-u1", order: 1, title: {}, tags: [], stops: ["en-s"] }], "en", EN);
    LastCourse.set("en");
    const onOpen = vi.fn();
    render(<KhmerPathEntry onOpen={onOpen} />);
    expect(screen.getByText("Learn")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Learn\. / }));
    expect(onOpen).toHaveBeenLastCalledWith("en");
    fireEvent.click(screen.getByRole("button", { name: "Learn Khmer" }));
    expect(onOpen).toHaveBeenLastCalledWith("km");
  });
});
