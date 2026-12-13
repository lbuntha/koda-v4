import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KodaHomePage } from "./KodaHomePage";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

const open = (props: Partial<Parameters<typeof KodaHomePage>[0]> = {}) => {
  const onBack = vi.fn();
  const onShop = vi.fn();
  render(<KodaHomePage learner="mia" onBack={onBack} onShop={onShop} {...props} />);
  return { onBack, onShop };
};

describe("Koda's Home", () => {
  it("thinks where to go first, then goes out of the front door to Koda City", async () => {
    const onOutside = vi.fn();
    open({ onOutside });
    fireEvent.click(screen.getByRole("button", { name: "Go outside" }));
    expect(screen.getByRole("dialog", { name: "Where do you want to go?" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "My Home" })).toBeNull();
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("menuitem", { name: "Shop" }));
    await vi.waitFor(() => expect(onOutside).toHaveBeenCalledWith("shop"));
  });

  it("can just go for a walk, or stay in", async () => {
    const onOutside = vi.fn();
    open({ onOutside });
    fireEvent.click(screen.getByRole("button", { name: "Go outside" }));
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("dialog", { name: "Where do you want to go?" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Go outside" }));
    fireEvent.click(screen.getByRole("button", { name: "Just walk around" }));
    await vi.waitFor(() => expect(onOutside).toHaveBeenCalledWith(undefined));
  });

  it("keeps every spot in one menu, also without 3D", () => {
    open();
    expect(screen.queryByRole("menuitem", { name: "Wardrobe" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    for (const name of ["Wardrobe", "Mirror", "Shelf", "Desk", "Play mat"]) expect(screen.getByRole("menuitem", { name })).toBeTruthy();
  });

  it("opens a spot's panel, closes it, then Back leaves the home", () => {
    const { onBack } = open();
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Wardrobe" }));
    expect(screen.getByRole("heading", { name: "Dress Koda" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByRole("heading", { name: "Dress Koda" })).toBeNull();
    expect(onBack).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalled();
  });

  it("has Today's plan in the room's menu; before Home makes it, it points there", () => {
    const onPlanStep = vi.fn();
    const onOpenPlan = vi.fn();
    open({ onPlanStep, onOpenPlan });
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Today's plan" }));
    expect(screen.getByRole("heading", { name: "Today's plan" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open Home" }));
    expect(onOpenPlan).toHaveBeenCalled();
  });

  it("leaves Today's plan out of the menu when the page cannot start it", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    expect(screen.queryByRole("menuitem", { name: "Today's plan" })).toBeNull();
  });

  it("can open straight on a spot, and the wardrobe can send the child to the Market", () => {
    const { onShop } = open({ startSpot: "wardrobe" });
    fireEvent.click(screen.getByRole("button", { name: "Go to the Market" }));
    expect(onShop).toHaveBeenCalled();
  });
});
