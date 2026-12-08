import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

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
});
