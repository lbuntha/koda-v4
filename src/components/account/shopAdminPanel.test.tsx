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

const openItems = () => fireEvent.click(screen.getByRole("tab", { name: /Single Items/ }));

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
