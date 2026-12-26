import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

/**
 * The front door: a new visitor reads one promise, a parent starts in one tap,
 * and a child with a code has a door of their own.
 */

vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));

const { LandingPage } = await import("./LandingPage");

const open = () => {
  const doors = { onStart: vi.fn(), onSignIn: vi.fn(), onChildCode: vi.fn() };
  render(<LandingPage {...doors} />);
  return doors;
};

describe("LandingPage", () => {
  it("says what Koda is and answers the parent worries", () => {
    open();
    expect(screen.getByRole("heading", { level: 1, name: "Help your child read, write and count" })).toBeTruthy();
    expect(screen.getByText("My child speaks English, not Khmer.")).toBeTruthy();
    expect(screen.getByText("I don't know what my child studied.")).toBeTruthy();
    expect(screen.getByText(/No AI gives answers here/)).toBeTruthy();
    expect(screen.getByText(/we never sell it/)).toBeTruthy();
    expect(screen.getByText("Example report")).toBeTruthy();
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
