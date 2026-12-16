import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KodaCityPage } from "./KodaCityPage";

beforeEach(() => localStorage.clear());

const open = () => {
  const onBack = vi.fn();
  const onOpen = vi.fn();
  render(<KodaCityPage onBack={onBack} onOpen={onOpen} />);
  return { onBack, onOpen };
};
/** Open the Places menu and pick a place. */
const pick = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name: "Places" }));
  fireEvent.click(screen.getByRole("menuitem", { name: new RegExp(`^${name.replace(/[&]/g, "\\$&")}`) }));
};

describe("Koda City", () => {
  it("keeps the places behind one button, and lists every place there, also without 3D", () => {
    open();
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Places" }));
    for (const name of ["My Home", "Koda School", "Shop", "Library", "Friends", "City Hall", "AI & Robotics"]) expect(screen.getByRole("menuitem", { name: new RegExp(`^${name}`) })).toBeTruthy();
  });

  it("stops at a place and lets the child decide to go in", async () => {
    const { onOpen } = open();
    pick("Shop");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    fireEvent.click(await screen.findByRole("button", { name: "Go in" }));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith({ kind: "shop" }));
    pick("Koda School");
    fireEvent.click(await screen.findByRole("button", { name: "Go in" }));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith({ kind: "learn" }));
  });

  it("says a place is opening soon instead of leaving the city", async () => {
    const { onOpen } = open();
    pick("AI & Robotics");
    expect(await screen.findByRole("heading", { name: "AI & Robotics opens soon!" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Go in" })).toBeNull();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("does not go in until the child says so", async () => {
    const { onOpen } = open();
    pick("Library");
    await screen.findByRole("button", { name: "Go in" });
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Go in" })).toBeNull());
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("shows the place the child chose at home, ready to go in", async () => {
    render(<KodaCityPage to="library" onBack={vi.fn()} onOpen={vi.fn()} />);
    expect(await screen.findByRole("heading", { name: "Go into Library?" })).toBeTruthy();
  });

  it("opens the daily plan inside City Hall and returns to the city", async () => {
    const onOpen = vi.fn();
    const onBack = vi.fn();
    render(<KodaCityPage onBack={onBack} onOpen={onOpen} onPlanStep={vi.fn()} />);
    pick("City Hall");
    fireEvent.click(await screen.findByRole("button", { name: "Go in" }));
    expect(await screen.findByRole("heading", { name: /today.s plan/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByRole("heading", { name: /today.s plan/i })).toBeNull();
    expect(onBack).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("goes back", () => {
    const { onBack } = open();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalled();
  });
});
