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

describe("Admin → Shop", () => {
  it("prices, hides and renames a shipped item", () => {
    render(<ShopAdminPanel />);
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
    const add = screen.getByTestId("admin-shop-add");
    fireEvent.change(within(add).getByLabelText("Colour"), { target: { value: "indigo" } });
    fireEvent.change(within(add).getByLabelText("Name (English)"), { target: { value: "Night sky" } });
    fireEvent.click(screen.getByTestId("admin-shop-add-button"));
    expect(ShopAPI.item("frame-night-sky")).toMatchObject({ kind: "frame", value: "indigo", price: 250, custom: true });
    expect(screen.getByTestId("admin-shop-frame-night-sky")).toBeTruthy();
  });

  it("says where the freeze price is set", () => {
    render(<ShopAdminPanel />);
    expect(within(screen.getByTestId("admin-shop-streak-freeze")).getByText(/Scoring → Streak/)).toBeTruthy();
    expect(within(screen.getByTestId("admin-shop-streak-freeze")).queryByLabelText("Price (coins)")).toBeNull();
  });
});

describe("Admin → Shop collections", () => {
  it("sells a whole Art category, with each picture listed", () => {
    render(<ShopAdminPanel />);
    const add = screen.getByTestId("admin-collection-add");
    const select = within(add).getByLabelText("Art category") as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).not.toContain("avatars");
    fireEvent.change(select, { target: { value: "achievement-critters" } });
    fireEvent.change(within(add).getByLabelText("Collection name (English)"), { target: { value: "Little critters" } });
    fireEvent.click(screen.getByTestId("admin-collection-add-button"));
    const col = ShopAPI.current().collections[0];
    expect(col).toMatchObject({ category: "achievement-critters", kind: "avatar", price: 200, names: { en: "Little critters" } });
    const card = screen.getByTestId(`admin-collection-${col.id}`);
    expect(within(card).queryAllByRole("button", { name: "Hide" })).toHaveLength(0);
    fireEvent.click(within(card).getByRole("button", { name: /^Edit pictures \(\d+\)$/ }));
    expect(within(card).getAllByRole("button", { name: "Hide" }).length).toBeGreaterThan(0);
  });
});
