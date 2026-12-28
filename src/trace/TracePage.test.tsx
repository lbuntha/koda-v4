// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("./data/api", async (o) => ({ ...(await o<object>()), fetchShelf: async () => { throw new Error("offline"); } }));
import { TracePage } from "./TracePage";
import { KHA } from "./fixtures/items";
import { TraceProgress } from "./progress/store";
import { slantId } from "./writing/slant";

const letters = ["ក", "ខ"].map((title, i) => ({ item: { ...KHA, id: `k${i}`, title }, plan: undefined }));
vi.mock("./data/shelf", async (o) => ({
  ...(await o<object>()),
  useTraceShelf: () => ({ collections: [], checkedAt: 0, bundles: {}, ...shelf }),
}));
const shelf: { collections?: object[]; bundles?: object } = {};

beforeEach(() => {
  localStorage.clear();
  delete shelf.collections;
  delete shelf.bundles;
});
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

it("opens a leaning letter once it is written upright, and leads a closed one to the upright letter", () => {
  shelf.collections = [{ id: "km", title: "អក្សរ" }];
  shelf.bundles = { km: { id: "km", rev: 1, title: "អក្សរ", description: "", language: "km", items: letters } };
  TraceProgress.set("k0", { ...TraceProgress.get("k0"), status: "canDo", step: "memory" });
  render(<TracePage />);
  fireEvent.click(screen.getByRole("button", { name: /^អក្សរ · / }));
  fireEvent.click(screen.getByRole("tab", { name: "Slanted" }));
  expect(screen.getByRole("button", { name: "ក · Watch" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "ខ · Write it upright first" })).toBeTruthy();
  expect(TraceProgress.get(slantId("k0")).status).toBe("learning");
});
