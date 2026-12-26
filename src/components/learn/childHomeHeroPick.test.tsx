import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import placeholder from "../../assets/svg/home/home-hero.svg?raw";
import { replaceSharedArt } from "../../lib/sharedArtStore";

vi.mock("../../lib/sync", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/sync")>()),
  useSession: () => ({ learnerId: "mia" }),
}));

import { ChildHomeHero } from "./ChildHomeHero";
import { CoinLedger } from "../../lib/coinLedger";

beforeEach(async () => {
  localStorage.clear();
  await replaceSharedArt([{ id: "home-hero", category: "home", markup: placeholder.trim() }]);
});

const open = () => {
  fireEvent.click(screen.getByRole("button", { name: "Banner collection" }));
  return within(screen.getByRole("dialog", { name: "Banner collection" }));
};
const heroSrc = (c: HTMLElement) => c.querySelector(".child-home-hero img")?.getAttribute("src");

describe("picking a Home banner", () => {
  it("lets a child switch to any banner", () => {
    const { container } = render(<ChildHomeHero />);
    expect(heroSrc(container)).toContain("koda-home-hero.webp");

    const gallery = open();
    // The one showing is not a button; every other is.
    expect(gallery.queryByRole("button", { name: /Storybook Meadow/ })).toBeNull();
    expect(gallery.getByRole("button", { name: /Stargazing Camp/ })).toBeTruthy();
    fireEvent.click(gallery.getByRole("button", { name: "Fishing Pond: Tap to use" }));

    expect(heroSrc(container)).toContain("koda-home-fishing.webp");
    expect(CoinLedger.equipped("mia").banner?.id).toBe("theme:fishing");
    expect(open().getByText("Fishing Pond").closest("li")?.getAttribute("aria-current")).toBe("true");
  });

  it("keeps a pick made on another device", () => {
    act(() => CoinLedger.equip("mia", "banner", "theme:stargazing"));
    const { container } = render(<ChildHomeHero />);
    expect(heroSrc(container)).toContain("koda-home-stargazing.webp");
  });
});
