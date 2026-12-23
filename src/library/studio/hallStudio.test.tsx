import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("../../lib/sync/api", async (real) => ({ ...(await real<object>()), request }));
vi.mock("../bookStore", () => ({ useShelf: () => ["Animals", "Science"].map((category, i) => ({ id: `b${i}`, title: `Book ${i}`, picture: "book", language: "en", category })) }));

import { cacheSystemSetting } from "../../lib/sync/system";
import { HallStudio } from "./HallStudio";

beforeEach(() => {
  localStorage.clear();
  cacheSystemSetting("world.library", "");
  request.mockReset().mockResolvedValue({});
});
const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const publish = () => screen.getByRole("button", { name: "Publish" }) as HTMLButtonElement;

it("sets the library out and publishes it", async () => {
  render(<HallStudio />);
  expect(publish().disabled).toBe(true);
  tap("Sea");
  fireEvent.click(within(screen.getByTestId("hall-place-tree")).getByRole("switch"));
  fireEvent.click(within(screen.getByTestId("hall-place-sofa")).getByRole("button", { name: "Second floor" }));
  fireEvent.click(within(screen.getByTestId("hall-shelf-Science")).getByRole("button", { name: "Second floor" }));
  tap("Move Science earlier");
  fireEvent.click(within(screen.getByTestId("hall-shelf-Animals")).getByRole("switch"));
  fireEvent.change(screen.getByRole("slider"), { target: { value: "4" } });
  fireEvent.click(publish());
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Published"));
  const [path, options] = request.mock.lastCall!;
  expect([path, options.method]).toEqual(["/system/settings/world.library", "PATCH"]);
  const saved = JSON.parse(options.body.value);
  expect(saved).toMatchObject({ look: "sea", readers: 4, places: [{ id: "table", floor: 0 }, { id: "tree", hidden: true }, { id: "window", floor: 1 }, { id: "sofa", floor: 2 }, {}, {}] });
  expect(saved.shelves.map((s: { category: string; floor: number; hidden?: boolean }) => [s.category, s.floor, !!s.hidden])).toEqual([["Science", 2, false], ["Animals", 0, true]]);
});

it("will not publish a library with nowhere to sit, and says when saving failed", async () => {
  render(<HallStudio />);
  const places = screen.getAllByTestId(/^hall-place-/).map((p) => within(p).getByRole("switch"));
  places.forEach((p) => fireEvent.click(p));
  expect(publish().disabled).toBe(true);
  fireEvent.click(places[0]);
  request.mockRejectedValue(new Error("offline"));
  fireEvent.click(publish());
  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Not saved"));
});
