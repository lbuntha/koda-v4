import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KhmerPathEntry } from "./KhmerPathEntry";
import { ReadContent } from "./readContent";
import { KHMER_COURSE, type CourseInfo } from "./course";
import { PreferencesAPI } from "../lib/preferences";

// A learner registered for the course (as a skill is registered); tests that need otherwise change it.
const reg = vi.hoisted(() => ({ registered: true, only: null as string[] | null, age: null as number | null, register: vi.fn(async () => {}) }));
vi.mock("./courseRegistration", () => ({
  courseRegistrationId: (c: string) => `course:${c}`,
  useCourseRegistrations: () => ({ age: reg.age, showAll: false, isRegistered: (c: string) => reg.registered && (!reg.only || reg.only.includes(c)), register: reg.register, unregister: vi.fn() }),
}));


const EN: CourseInfo = { id: "en", language: "en", help: ["km"], tiles: "letters", classes: [], title: { en: "Letters and sounds" } };

beforeEach(() => {
  reg.registered = true;
  reg.only = null;
  reg.register.mockClear();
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

  it("shows a card per live course, registered first; one not registered yet registers on tap, then opens", async () => {
    ReadContent.replace([], undefined, "km", KHMER_COURSE);
    ReadContent.replace([], [{ id: "en-u1", order: 1, title: {}, tags: [], stops: ["en-s"] }], "en", EN);
    reg.only = ["en"];
    const onOpen = vi.fn();
    render(<KhmerPathEntry onOpen={onOpen} />);
    const cards = screen.getAllByRole("button");
    expect(cards[0].getAttribute("aria-label")).toMatch(/^Letters and sounds\./);
    fireEvent.click(cards[0]);
    await waitFor(() => expect(onOpen).toHaveBeenLastCalledWith("en"));
    expect(reg.register).not.toHaveBeenCalled();

    const khmer = cards[1];
    expect(khmer.textContent).toContain("Register");
    fireEvent.click(khmer);
    await waitFor(() => expect(onOpen).toHaveBeenLastCalledWith("km"));
    expect(reg.register).toHaveBeenCalledWith("km");
  });
});
