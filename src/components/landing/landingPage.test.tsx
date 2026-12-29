import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

/**
 * The front door: a new visitor reads one promise, a parent starts in one tap,
 * and a child with a code has a door of their own.
 */

vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));

const openNow = vi.hoisted(() => ({ offer: null as null | { who: "new"; months: number; until: null } }));
vi.mock("../../lib/freeOffer", async (original) => ({
  ...(await original<typeof import("../../lib/freeOffer")>()),
  useOpenOffer: () => openNow.offer,
}));

const published = vi.hoisted(() => ({ ids: null as null | string[] }));
vi.mock("./curriculum", async (original) => ({
  ...(await original<typeof import("./curriculum")>()),
  publishedSkills: async () => published.ids,
}));

const { LandingPage } = await import("./LandingPage");

const open = () => {
  const doors = { onStart: vi.fn(), onSignIn: vi.fn(), onChildCode: vi.fn() };
  render(<LandingPage {...doors} />);
  return doors;
};

describe("LandingPage", () => {
  it("says what Koda is and what keeps a child safe", () => {
    open();
    expect(screen.getByRole("heading", { level: 1, name: "After school, ready for the world" })).toBeTruthy();
    expect(screen.getByText("Works offline")).toBeTruthy();
    expect(screen.getByText("No ads")).toBeTruthy();
    expect(screen.getByText("Example report")).toBeTruthy();
  });

  it("shows what each grade learns", () => {
    open();
    expect(screen.getByRole("heading", { name: "Social Studies" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Grade 6" }));
    expect(screen.queryByRole("heading", { name: "Social Studies" })).toBeNull();
    expect(screen.getByText("Multiplying and dividing fractions")).toBeTruthy();
  });

  it("names only the subjects children can open", async () => {
    published.ids = ["kindergarten-math"];
    open();
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Social Studies" })).toBeNull());
    expect(screen.getByRole("heading", { name: "Math" })).toBeTruthy();
    published.ids = null;
  });

  it("promises free time only while the owner's offer is on", () => {
    open();
    expect(screen.queryByText(/Free for/)).toBeNull();
    openNow.offer = { who: "new", months: 3, until: null };
    open();
    expect(screen.getAllByText("Free for 3 months")).toHaveLength(2);
    openNow.offer = null;
  });

  it("has one door for each person who arrives", () => {
    const { onStart, onSignIn, onChildCode } = open();
    const starts = screen.getAllByRole("button", { name: "Start free" });
    expect(starts).toHaveLength(2); // the first screen, and the end of the page
    starts.forEach((button) => fireEvent.click(button));
    expect(onStart).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "I have a child code" }));
    expect(onChildCode).toHaveBeenCalledTimes(1);
  });
});
