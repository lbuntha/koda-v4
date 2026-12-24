import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CityMap } from "./CityMap";
import { DISTRICTS } from "./kodaStreet";
import { CITY_PLACES } from "./places";
import { PreferencesAPI } from "../../lib/preferences";

it("shows every place once, on its own street, with what to do there", () => {
  PreferencesAPI.update({ language: "en" });
  expect(Object.values(DISTRICTS).flat().sort()).toEqual(CITY_PLACES.map((p) => p.id).sort());
  const pick = vi.fn(), close = vi.fn();
  render(<CityMap learner="a" at="library" going="shop" onPick={pick} onClose={close} />);
  expect(screen.getAllByRole("menuitem")).toHaveLength(CITY_PLACES.length);
  const riverside = screen.getByRole("region", { name: "Riverside" });
  expect(within(riverside).getAllByRole("menuitem").map((b) => b.getAttribute("aria-label"))).toEqual(["Cafe, Opening soon", "Sports Center, Opening soon"]);
  expect(within(screen.getByRole("menuitem", { name: "Library" })).getByText("You are here")).toBeTruthy();
  expect(screen.getByText("Read books")).toBeTruthy();
  fireEvent.click(screen.getByRole("menuitem", { name: "Science Lab" }));
  expect(pick).toHaveBeenCalledWith("science");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(close).toHaveBeenCalled();
});
