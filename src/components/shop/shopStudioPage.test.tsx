import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

import { ShopAPI } from "../../lib/shop";
import { ShopStudioPage } from "./ShopStudioPage";

beforeEach(() => {
  localStorage.clear();
  ShopAPI.reset();
});

const openSettings = () => fireEvent.click(screen.getByRole("tab", { name: "Settings" }));

describe("Shop Studio", () => {
  it("opens on Picture Collections and keeps shop controls in Settings", () => {
    render(<ShopStudioPage />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map(tab => tab.textContent)).toEqual(["Picture Collections", "Wardrobe", "3D mall", "Room furniture", expect.stringMatching(/^Single Items/), "Settings"]);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByText("Danger Zone")).toBeNull();
    expect(screen.queryByTestId("admin-rewards")).toBeNull();
    openSettings();
    expect(screen.queryByTestId("admin-collection-new-button")).toBeNull();
    fireEvent.click(screen.getByRole("switch", { name: "Shop is open" }));
    expect(ShopAPI.current().enabled).toBe(false);
  });

  it("counts and reorders single items without moving wardrobe pieces", () => {
    const [freeze, frame, ...rest] = ShopAPI.current().items;
    const hat = { id: "wear-blue-hat", kind: "hat" as const, value: "#123456", price: 30 };
    ShopAPI.update({ items: [freeze, hat, frame, ...rest] });
    render(<ShopStudioPage />);
    const tab = screen.getByRole("tab", { name: /Single Items/ });
    expect(tab.textContent).toContain("13");
    expect(screen.getByText("Single items on sale").parentElement?.textContent).toContain("13");
    fireEvent.click(tab);
    expect(screen.queryByTestId("admin-shop-wear-blue-hat")).toBeNull();
    const row = screen.getByTestId("admin-shop-streak-freeze");
    fireEvent.click(within(row).getByRole("button", { name: "Down" }));
    expect(ShopAPI.current().items.slice(0, 3).map(item => item.id)).toEqual([frame.id, hat.id, freeze.id]);
  });

  it("keeps custom collections until the shared reset dialog is confirmed", () => {
    ShopAPI.addCollection({ category: "achievement-critters", kind: "avatar", price: 150, names: { en: "Critters" } });
    render(<ShopStudioPage />);
    openSettings();
    const dangerZone = screen.getByText("Danger Zone");
    expect(dangerZone.closest("details")?.open).toBe(false);
    fireEvent.click(dangerZone);
    const reset = screen.getByRole("button", { name: "Reset shop to defaults" });
    const warning = /removes all collections and custom items/;
    fireEvent.click(reset);
    expect(screen.getByText(warning)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText(warning)).toBeNull();
    expect(ShopAPI.current().collections).toHaveLength(1);

    fireEvent.click(reset);
    fireEvent.click(screen.getByRole("button", { name: "Reset shop" }));
    expect(screen.queryByText(warning)).toBeNull();
    expect(ShopAPI.current().collections).toHaveLength(0);
    expect(ShopAPI.isEdited()).toBe(false);
  });

  it("says what is on sale, then lists collections and items to manage", () => {
    ShopAPI.addCollection({ category: "achievement-critters", kind: "avatar", price: 150, names: { en: "Critters" } });
    render(<ShopStudioPage />);
    const page = screen.getByTestId("shop-studio");
    expect(within(page).getByRole("heading", { name: "Shop Studio" })).toBeTruthy();
    expect(within(page).getByText("Open")).toBeTruthy();
    expect(within(page).getByText("Collections on sale").parentElement?.textContent).toContain("1");
    expect(within(page).getByText("Pictures on sale").parentElement?.textContent).toContain("6");
    expect(within(page).getByText("Single items on sale").parentElement?.textContent).toContain("13");
    expect(screen.getByTestId("admin-collection-col-achievement-critters")).toBeTruthy();
  });

  it("turns buddy sharing off and on", () => {
    render(<ShopStudioPage />);
    openSettings();
    fireEvent.click(screen.getByRole("switch", { name: "Buddy sharing" }));
    expect(ShopAPI.current().share.enabled).toBe(false);
    fireEvent.click(screen.getByRole("switch", { name: "Buddy sharing" }));
    expect(ShopAPI.current().share.enabled).toBe(true);
  });

  it("parent rewards: on per plan, goals' numbers, add and remove Koda's rewards", () => {
    render(<ShopStudioPage />);
    openSettings();
    const card = screen.getByTestId("admin-rewards");
    fireEvent.click(within(card).getByRole("switch", { name: "Parent rewards on the Free plan" }));
    expect(ShopAPI.current().rewards.free).toBe(false);
    expect(ShopAPI.current().rewards.paid).toBe(true);
    const percent = within(screen.getByTestId("admin-goal-plan")).getByRole("spinbutton", { name: "Percent of the plan" });
    fireEvent.change(percent, { target: { value: "80" } });
    fireEvent.blur(percent);
    expect(ShopAPI.current().rewards.goals.plan.percent).toBe(80);
    fireEvent.click(within(screen.getByTestId("admin-goal-days")).getByRole("switch", { name: "Days in a row" }));
    expect(ShopAPI.current().rewards.goals.days.on).toBe(false);
    fireEvent.click(within(card).getByRole("button", { name: "Remove Ice cream" }));
    expect(ShopAPI.current().rewards.list.map((r) => r.id)).toEqual(["cartoon", "story", "movie"]);
    fireEvent.click(within(card).getByRole("button", { name: "Add reward" }));
    expect(ShopAPI.current().rewards.list).toHaveLength(4);
    expect(ShopAPI.current().rewards.list[3].name.en).toBe("New reward");
  });

  it("gives a collection a surprise gift of 50 coins, changes it, and takes it off", () => {
    ShopAPI.addCollection({ category: "achievement-critters", kind: "avatar", price: 150, names: { en: "Critters" } });
    render(<ShopStudioPage />);
    fireEvent.click(within(screen.getByTestId("admin-collection-col-achievement-critters")).getAllByRole("button")[0]);
    const col = () => ShopAPI.current().collections[0];
    fireEvent.click(screen.getByRole("switch", { name: "Surprise gift" }));
    expect(col().gift).toEqual({ coins: 50 });
    const coins = screen.getByLabelText("Coins for finishing the set");
    fireEvent.change(coins, { target: { value: "80" } });
    fireEvent.blur(coins);
    expect(col().gift).toEqual({ coins: 80 });
    fireEvent.click(screen.getByRole("switch", { name: "Surprise gift" }));
    expect(col().gift).toBeUndefined();
  });
});
