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
  fireEvent.click(screen.getByText("Koda wardrobe"));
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
  fireEvent.click(screen.getByText("Koda wardrobe"));
  fireEvent.change(screen.getByLabelText("Set name"), { target: { value: "Reader" } });
  for (const name of ["Hats", "Tops", "Pants", "Shoes"]) {
    fireEvent.click(screen.getByRole("checkbox", { name }));
  }
  fireEvent.click(screen.getByText("Save draft"));
  await screen.findByText("Draft saved");
  expect(ShopAPI.current().items.filter(p => p.id.startsWith("wear-")).map(p => p.kind)).toEqual(["glasses"]);
});
