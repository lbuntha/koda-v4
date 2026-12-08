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
  it("lets a child switch to any banner they unlocked, but not a locked one", () => {
    const { container } = render(<ChildHomeHero level={5} showMascot={false} />);
    expect(heroSrc(container)).toContain("koda-home-exploring.webp");

    const gallery = open();
    expect(gallery.queryByRole("button", { name: /Stargazing Camp/ })).toBeNull();
    expect(gallery.queryByRole("button", { name: /Explorer Trail/ })).toBeNull();
    fireEvent.click(gallery.getByRole("button", { name: "Fishing Pond: Tap to use" }));

    expect(heroSrc(container)).toContain("koda-home-fishing.webp");
    expect(CoinLedger.equipped("mia").banner?.id).toBe("theme:fishing");
    expect(open().getByText("Fishing Pond").closest("li")?.getAttribute("aria-current")).toBe("true");
  });

  it("forgets a pick the child's level no longer reaches", () => {
    act(() => CoinLedger.equip("mia", "banner", "theme:stargazing"));
    const { container } = render(<ChildHomeHero level={3} showMascot={false} />);
    expect(heroSrc(container)).toContain("koda-home-fishing.webp");
  });
});
