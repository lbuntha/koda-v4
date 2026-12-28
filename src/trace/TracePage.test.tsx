// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("./data/api", async (o) => ({ ...(await o<object>()), fetchShelf: async () => { throw new Error("offline"); } }));
import { TracePage } from "./TracePage";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it("has letters and numbers to write with nothing published and no network", async () => {
  render(<TracePage />);
  for (const name of [/^Lines and curves · /, /^Numbers · /, /^Capital letters · /, /^Small letters · /]) expect(screen.getByRole("button", { name })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /^Capital letters · / }));
  expect(screen.getByRole("heading", { name: "Capital letters" })).toBeTruthy();
  // Easy to hard: L first, not A.
  expect(screen.getAllByRole("listitem")).toHaveLength(26);
  expect(screen.getAllByRole("listitem")[0].textContent).toContain("L");
});

it("shows pictures for one age until the child asks for more", () => {
  render(<TracePage />);
  const before = screen.getAllByRole("button").length;
  fireEvent.click(screen.getByRole("button", { name: "More pictures" }));
  expect(screen.getAllByRole("button").length).toBeGreaterThan(before);
});
