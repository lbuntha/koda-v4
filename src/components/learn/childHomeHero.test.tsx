import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import placeholder from "../../assets/svg/home/home-hero.svg?raw";
import { replaceSharedArt } from "../../lib/sharedArtStore";
import { ChildHomeHero } from "./ChildHomeHero";

const shared = { id: "home-hero", category: "home" };

describe("Child Home banner", () => {
  it("uses one WebP even after the seeded SVG arrives, and honors artwork edited in Art", async () => {
    const { container } = render(<ChildHomeHero />);
    const hero = container.querySelector(".child-home-hero")!;
    expect(container.querySelector("img")?.getAttribute("src")).toContain("koda-home-hero.webp");

    await act(() => replaceSharedArt([{ ...shared, markup: placeholder.trim() }]));
    expect(container.querySelectorAll("img")).toHaveLength(1);

    const markup = '<svg viewBox="0 0 30 10"><rect width="30" height="10" fill="#6b46c1"/></svg>';
    await act(() => replaceSharedArt([{ ...shared, markup }]));
    expect(container.querySelector("img")).toBeNull();
    expect(hero.querySelector("svg")?.getAttribute("preserveAspectRatio")).toBe("xMidYMid slice");

    await act(() => replaceSharedArt([]));
    expect(hero.querySelector("img, svg")).toBeNull();
  });

  it("starts with Storybook Meadow, and locks nothing", async () => {
    await replaceSharedArt([{ ...shared, markup: placeholder.trim() }]);
    const { container } = render(<ChildHomeHero />);
    expect(container.querySelector("img")?.getAttribute("src")).toContain("koda-home-hero.webp");
    expect(container.querySelectorAll("img")).toHaveLength(1);

    const bannerPicker = screen.getByRole("button", { name: "Banner collection" });
    expect(bannerPicker.textContent).toBe("");
    fireEvent.click(bannerPicker);
    const gallery = within(screen.getByRole("dialog", { name: "Banner collection" }));
    expect(gallery.getByText("Storybook Meadow").closest("li")?.getAttribute("aria-current")).toBe("true");
    expect(gallery.queryByText(/Level|Unlock/)).toBeNull();
  });
});
