import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ShopAPI } from "../../../lib/shop";
import { StoreStudio } from "./StoreStudio";

beforeEach(() => {
  localStorage.clear();
  ShopAPI.reset();
  vi.restoreAllMocks();
});

it("publishes the look, the music, and a stand moved upstairs", async () => {
  const save = vi.spyOn(ShopAPI, "saveWardrobe").mockResolvedValue();
  render(<StoreStudio />);
  const publish = screen.getByRole("button", { name: "Publish" }) as HTMLButtonElement;
  expect(publish.disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Garden" }));
  fireEvent.click(screen.getByRole("button", { name: "Jazz" }));
  fireEvent.click(within(screen.getByTestId("store-stand-hat")).getByRole("button", { name: "First floor" }));
  fireEvent.click(publish);
  await waitFor(() => expect(save).toHaveBeenCalled());
  const store = save.mock.calls[0][2]!.store!;
  expect(store).toMatchObject({ look: "garden", music: "jazz" });
  expect(store.stands[0]).toMatchObject({ id: "hat", floor: 1 });
  expect(await screen.findByRole("status")).toBeTruthy();
});

it("will not publish a mall with every stand closed", () => {
  render(<StoreStudio />);
  for (const toggle of screen.getAllByRole("switch")) fireEvent.click(toggle);
  expect((screen.getByRole("button", { name: "Publish" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole("alert")).toBeTruthy();
});
