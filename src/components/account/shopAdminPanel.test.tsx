import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

import { ShopAdminPanel } from "./ShopAdminPanel";
import { CoinsAPI } from "../../lib/coins";
import { ShopAPI } from "../../lib/shop";

beforeEach(() => {
  localStorage.clear();
  CoinsAPI.reset();
  ShopAPI.reset();
});

const openItems = () => fireEvent.click(screen.getByRole("tab", { name: /Single items/ }));

describe("Admin → Shop", () => {
  it("prices, hides and renames a shipped item", () => {
    render(<ShopAdminPanel />);
    openItems();
    const row = screen.getByTestId("admin-shop-frame-rose");
    const price = within(row).getByLabelText("Price (coins)");
    fireEvent.change(price, { target: { value: "180" } });
    fireEvent.blur(price);
    expect(ShopAPI.item("frame-rose")?.price).toBe(180);

    fireEvent.click(within(screen.getByTestId("admin-shop-frame-rose")).getByRole("switch"));
    expect(ShopAPI.item("frame-rose")?.hidden).toBe(true);

    const km = within(screen.getByTestId("admin-shop-frame-rose")).getByLabelText("Name (Khmer)");
    fireEvent.change(km, { target: { value: "ស៊ុមក្រហម" } });
    fireEvent.blur(km);
    expect(ShopAPI.item("frame-rose")?.names?.km).toBe("ស៊ុមក្រហម");
    expect(within(screen.getByTestId("admin-shop-frame-rose")).queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("adds a frame of the owner's own, which can be deleted", () => {
    render(<ShopAdminPanel />);
    openItems();
    fireEvent.click(screen.getByTestId("admin-shop-new-item"));
    const add = screen.getByTestId("admin-shop-add");
    fireEvent.change(within(add).getByLabelText("Colour"), { target: { value: "indigo" } });
    fireEvent.change(within(add).getByLabelText("Name (English)"), { target: { value: "Night sky" } });
    fireEvent.click(screen.getByTestId("admin-shop-add-button"));
    expect(ShopAPI.item("frame-night-sky")).toMatchObject({ kind: "frame", value: "indigo", price: 250, custom: true });
    expect(screen.getByTestId("admin-shop-frame-night-sky")).toBeTruthy();
  });

  it("says where the freeze price is set", () => {
    render(<ShopAdminPanel />);
    openItems();
    expect(within(screen.getByTestId("admin-shop-streak-freeze")).getByText(/Scoring → Streak/)).toBeTruthy();
    expect(within(screen.getByTestId("admin-shop-streak-freeze")).queryByLabelText("Price (coins)")).toBeNull();
  });
});

describe("Admin → Shop collections", () => {
  it("opens a page to sell a picture category, previews it, then opens the new collection", () => {
    render(<ShopAdminPanel />);
    expect(screen.getByText(/No collections on sale yet/)).toBeTruthy();
    fireEvent.click(screen.getAllByTestId("admin-collection-new-button")[0]);
    const page = screen.getByTestId("admin-collection-new");
    expect(within(page).queryByTestId("admin-category-avatars")).toBeNull();
    expect((screen.getByTestId("admin-collection-create") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(page).getByLabelText("Search picture categories"), { target: { value: "critter" } });
    fireEvent.click(within(page).getByTestId("admin-category-achievement-critters"));
    fireEvent.change(within(page).getByLabelText("Collection name (English)"), { target: { value: "Little critters" } });
    expect(within(screen.getByTestId("admin-collection-preview")).getByText("Little critters")).toBeTruthy();
    fireEvent.click(screen.getByTestId("admin-collection-create"));
    const col = ShopAPI.current().collections[0];
    expect(col).toMatchObject({ category: "achievement-critters", kind: "avatar", price: 200, names: { en: "Little critters" } });
    const detail = screen.getByTestId(`admin-collection-page-${col.id}`);
    expect(within(detail).getAllByRole("button", { name: "Hide" }).length).toBeGreaterThan(0);
    fireEvent.click(within(detail).getAllByRole("button", { name: "Hide" })[0]);
    fireEvent.change(within(screen.getByTestId(`admin-collection-page-${col.id}`)).getByLabelText("Show"), { target: { value: "hidden" } });
    expect(within(screen.getByTestId(`admin-collection-page-${col.id}`)).getAllByRole("button", { name: "Show" })).toHaveLength(1);
    fireEvent.click(screen.getByTestId("admin-shop-back"));
    expect(screen.getByTestId(`admin-collection-${col.id}`)).toBeTruthy();
  });

  it("searches and sorts collections; arrows only in shop order", () => {
    ShopAPI.addCollection({ category: "achievement-critters", kind: "avatar", price: 300, names: { en: "Critters" } });
    ShopAPI.addCollection({ category: "badges", kind: "avatar", price: 100, names: { en: "Badges set" } });
    render(<ShopAdminPanel />);
    const names = () => screen.getAllByTestId(/^admin-collection-col-/).map((li) => li.getAttribute("data-testid"));
    expect(names()).toEqual(["admin-collection-col-achievement-critters", "admin-collection-col-badges"]);
    expect(screen.getAllByRole("button", { name: /^Move .* down$/ }).length).toBe(2);
    fireEvent.change(screen.getByLabelText("Sort by"), { target: { value: "priceLow" } });
    expect(names()).toEqual(["admin-collection-col-badges", "admin-collection-col-achievement-critters"]);
    expect(screen.queryAllByRole("button", { name: /^Move .* down$/ })).toHaveLength(0);
    fireEvent.change(screen.getByLabelText("Search collections"), { target: { value: "crit" } });
    expect(names()).toEqual(["admin-collection-col-achievement-critters"]);
    fireEvent.change(screen.getByLabelText("Search collections"), { target: { value: "zzz" } });
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });
});
