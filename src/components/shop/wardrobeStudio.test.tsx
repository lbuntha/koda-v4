import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ShopAPI } from "../../lib/shop";
import { ShopStudioPage } from "./ShopStudioPage";

const put = vi.hoisted(() => vi.fn());
vi.mock("../../lib/sync/api", async original => ({ ...await original<object>(), request: put }));
vi.mock("../../lib/sync/session", async original => ({
  ...await original<object>(),
  withFreshToken: (send: (token: string) => Promise<unknown>) => send("operator"),
}));

it("publishes the selected pieces only after confirmation, and withdraws them together", async () => {
  localStorage.clear();
  ShopAPI.reset();
  render(<ShopStudioPage />);
  fireEvent.click(screen.getByRole("tab", { name: "Wardrobe" }));
  fireEvent.change(screen.getByLabelText("Set name"), { target: { value: "Library" } });
  fireEvent.click(screen.getByText("Save draft"));
  await screen.findByText("Draft saved");
  const pieces = () => ShopAPI.current().items.filter(p => p.id.startsWith("wear-"));
  expect(pieces().map(p => p.hidden)).toEqual([true, true, true, true, true]);
  expect(put).toHaveBeenCalledWith("/defaults/shop", expect.objectContaining({ method: "PUT", token: "operator" }));
  put.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(screen.getByText("Release"));
  await screen.findByText(/Save unconfirmed/);
  expect(pieces().every(p => p.hidden)).toBe(true);
  fireEvent.click(screen.getByText("Release"));
  fireEvent.click(await screen.findByText("Withdraw"));
  await screen.findByText("Release");
  expect(pieces().every(p => p.hidden)).toBe(true);
});

it("supports a single accessory without requiring clothes or a purchase", async () => {
  localStorage.clear();
  ShopAPI.reset();
  render(<ShopStudioPage />);
  fireEvent.click(screen.getByRole("tab", { name: "Wardrobe" }));
  fireEvent.change(screen.getByLabelText("Set name"), { target: { value: "Reader" } });
  for (const name of ["Hats", "Tops", "Pants", "Shoes"]) {
    fireEvent.click(screen.getByRole("checkbox", { name }));
  }
  fireEvent.click(screen.getByText("Save draft"));
  await screen.findByText("Draft saved");
  expect(ShopAPI.current().items.filter(p => p.id.startsWith("wear-")).map(p => p.kind)).toEqual(["glasses"]);
});

it("uses category defaults for new pieces and preserves published coins until explicitly edited", async () => {
  localStorage.clear();
  ShopAPI.reset();
  render(<ShopStudioPage />);
  const open = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
  const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  open("Settings");
  change("Coins for Hats", "150");
  fireEvent.click(screen.getByText("Save defaults"));
  await screen.findByText("Coin amounts saved");
  open("Wardrobe");
  change("Set name", "City");
  expect(screen.getByText("Total · 380 coins")).toBeTruthy();
  change("Coins for Pants", "0");
  expect((screen.getByText("Save draft").closest("button") as HTMLButtonElement).disabled).toBe(true);
  change("Coins for Pants", "25");
  fireEvent.click(screen.getByText("Save draft"));
  await screen.findByText("Draft saved");
  fireEvent.click(screen.getByText("Release"));
  await screen.findByText("Withdraw");
  const item = (kind: string) => ShopAPI.current().items.find(p => p.kind === kind);
  expect(item("hat")?.price).toBe(150);
  expect(item("pants")?.price).toBe(25);
  open("Settings");
  change("Coins for Hats", "200");
  fireEvent.click(screen.getByText("Save defaults"));
  await screen.findByText("Coin amounts saved");
  open("Wardrobe");
  expect(item("hat")?.price).toBe(150);
  const id = item("hat")?.id;
  fireEvent.click(screen.getByText("Edit coins"));
  change("Coins for City · Cap", "175");
  put.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(screen.getByText("Save coins"));
  await screen.findByText(/Save unconfirmed/);
  expect(item("hat")?.price).toBe(150);
  fireEvent.click(screen.getByText("Save coins"));
  await screen.findByText("Coin amounts saved");
  expect(item("hat")).toMatchObject({ id, price: 175 });
  expect(item("hat")?.hidden).toBeFalsy();
  expect(item("pants")?.price).toBe(25);
});

it("saves the selected designs with their own thumbnails and coins", async () => {
  localStorage.clear();
  ShopAPI.reset();
  render(<ShopStudioPage />);
  fireEvent.click(screen.getByRole("tab", { name: "Wardrobe" }));
  expect(screen.getByRole("button", { name: "Sneakers" }).getAttribute("aria-pressed")).toBe("true");
  for (const name of ["Beanie", "Cargo pants", "Sandals", "Boots"]) {
    const choice = screen.getByRole("button", { name });
    expect(choice.querySelector("svg")).toBeTruthy();
    fireEvent.click(choice);
    expect(choice.getAttribute("aria-pressed")).toBe("true");
  }
  fireEvent.change(screen.getByLabelText("Set name"), { target: { value: "Trail" } });
  fireEvent.change(screen.getByLabelText("Coins for Shoes"), { target: { value: "95" } });
  fireEvent.change(screen.getByLabelText("Coins for Hats"), { target: { value: "125" } });
  fireEvent.click(screen.getByText("Save draft"));
  await screen.findByText("Draft saved");
  const pieces = ShopAPI.current().items.filter(p => p.id.startsWith("wear-"));
  expect(pieces.find(p => p.kind === "shoes")).toMatchObject({ style: "boots", price: 95 });
  expect(screen.getByText(/Trail · Boots/).querySelector('[data-style="boots"]')).toBeTruthy();
  expect(pieces.find(p => p.kind === "hat")).toMatchObject({ style: "beanie", price: 125 });
  expect(pieces.find(p => p.kind === "pants")).toMatchObject({ style: "cargo", price: 40 });
  expect(screen.getByText(/Trail · Beanie/).querySelector('[data-style="beanie"]')).toBeTruthy();
  expect(screen.getByText(/Trail · Cargo pants/).querySelector('[data-style="cargo"]')).toBeTruthy();
  fireEvent.click(screen.getByText("Try on"));
  expect(screen.queryByRole("button", { name: "Cap" })).toBeNull();
});
