import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

import { ShopAPI } from "../../lib/shop";
import { ShopStudioPage } from "./ShopStudioPage";

beforeEach(() => {
  localStorage.clear();
  ShopAPI.reset();
});

describe("Shop Studio", () => {
  it("says what is on sale, then lists collections and items to manage", () => {
    ShopAPI.addCollection({ category: "achievement-critters", kind: "avatar", price: 150, names: { en: "Critters" } });
    render(<ShopStudioPage />);
    const page = screen.getByTestId("shop-studio");
    expect(within(page).getByRole("heading", { name: "Shop Studio" })).toBeTruthy();
    expect(within(page).getByText("Open")).toBeTruthy();
    expect(within(page).getByText("Collections on sale").parentElement?.textContent).toContain("1");
    expect(within(page).getByText("Pictures on sale").parentElement?.textContent).toContain("6");
    expect(within(page).getByText("Single items on sale").parentElement?.textContent).toContain("9");
    expect(screen.getByTestId("admin-collection-col-achievement-critters")).toBeTruthy();
  });

  it("turns buddy sharing off and on", () => {
    render(<ShopStudioPage />);
    fireEvent.click(screen.getByRole("switch", { name: "Buddy sharing" }));
    expect(ShopAPI.current().share.enabled).toBe(false);
    fireEvent.click(screen.getByRole("switch", { name: "Buddy sharing" }));
    expect(ShopAPI.current().share.enabled).toBe(true);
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
