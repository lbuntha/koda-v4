import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { StudioCollection } from "../data/api";

const api = vi.hoisted(() => ({
  fetchStudioCollections: vi.fn<() => Promise<StudioCollection[]>>(),
  saveStudioCollection: vi.fn(async (c: StudioCollection) => ({ ...c, changed: c.publishedRev !== null })),
  deleteStudioCollection: vi.fn(async () => undefined),
  checkStudioCollection: vi.fn(async () => []),
  publishStudioCollection: vi.fn(async () => ({ publishedRev: 1, publishedAt: new Date(Date.now() + 1000).toISOString(), changed: false })),
  unpublishStudioCollection: vi.fn(),
  fetchItemStats: vi.fn(async () => ({})),
  fetchReports: vi.fn(async () => []),
  fetchReviewQueue: vi.fn(async () => []),
  saveStudioItem: vi.fn(async () => ({})),
  deleteStudioItem: vi.fn(async () => undefined),
  fetchStudioItems: vi.fn(async () => ({ items: [], ids: [] })),
}));
vi.mock("../data/api", () => api);

import { GOLDEN_ITEMS } from "../fixtures/items";
import { looksRight } from "./autoTest";
import { TraceDrafts, newDraft, strokesPrint } from "./drafts";
import { SetPage } from "./SetPage";
import { StudioHome } from "./StudioHome";

const make = (id: string, right: boolean) => {
  const d = newDraft({ ...structuredClone(GOLDEN_ITEMS.find((i) => i.kind === "letter")!), id, title: id });
  const strokes = strokesPrint(d.item);
  const tested = { ...d, tests: Object.fromEntries(d.plan.steps.map((s) => [s.id, { score: 95, accepted: true, strokes, auto: true as const }])) };
  return right ? looksRight(tested) : tested;
};
const set = (over: Partial<StudioCollection>): StudioCollection => ({
  id: "c1", title: "Vowels", description: "", language: "km", itemIds: ["aa", "bb", "cc"], order: 1, cover: null, ages: [6, 7],
  rev: 1, publishedRev: null, publishedAt: null, updatedAt: "2027-01-01T00:00:00Z", changed: false, ...over,
});

beforeEach(() => {
  localStorage.clear();
  TraceDrafts.resetForTests();
  vi.clearAllMocks();
  TraceDrafts.saveAll([make("aa", true), make("bb", false), make("cc", true)]);
  api.fetchStudioCollections.mockResolvedValue([set({}), set({ id: "c2", title: "Signs", itemIds: [] })]);
});

const open = async () => {
  const onOpenItem = vi.fn();
  render(<SetPage id="c1" onBack={vi.fn()} onOpenItem={onOpenItem} />);
  await screen.findByRole("heading", { name: "Vowels" });
  return onOpenItem;
};

it("leads from looking at the last letter to publishing the set", async () => {
  await open();
  fireEvent.click(screen.getByRole("button", { name: "Look at 1 letter" }));
  fireEvent.click(screen.getByRole("button", { name: /looks right/i }));
  expect(screen.getByRole("heading", { name: "All 3 are ready" })).toBeTruthy();
  const publish = screen.getAllByRole("button").find((b) => /publish|review/i.test(b.textContent ?? ""))!;
  await act(async () => { fireEvent.click(publish); });
  expect(api.checkStudioCollection).toHaveBeenCalledWith("c1");
  await waitFor(() => expect(api.publishStudioCollection).toHaveBeenCalledWith("c1"));
  expect(await screen.findByText(/^Live\. Children/)).toBeTruthy();
});

it("ticked letters move to another set, and are written there before they leave here", async () => {
  await open();
  fireEvent.click(screen.getByRole("checkbox", { name: "Select bb" }));
  fireEvent.click(screen.getByRole("button", { name: "Move to a set" }));
  await act(async () => { fireEvent.click(within(screen.getByRole("dialog")).getByText("Signs")); });
  const saves = api.saveStudioCollection.mock.calls.map(([c]) => [c.id, c.itemIds]);
  expect(saves).toEqual([["c2", ["bb"]], ["c1", ["aa", "cc"]]]);
});

it("removing can be undone, and the letter is never deleted", async () => {
  await open();
  fireEvent.click(screen.getByRole("checkbox", { name: "Select aa" }));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Remove from set" })); });
  expect(screen.queryByRole("checkbox", { name: "Select aa" })).toBeNull();
  expect(TraceDrafts.get("aa")).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Undo" })); });
  expect(api.saveStudioCollection.mock.calls.at(-1)![0].itemIds).toEqual(["aa", "bb", "cc"]);
  expect(api.deleteStudioItem).not.toHaveBeenCalled();
});

it("the first page lists what waits, and finds a set by a letter in it", async () => {
  const onStep = vi.fn();
  render(<StudioHome tab="all" onTab={vi.fn()} kinds={["letter"]} onOpen={vi.fn()} onStep={onStep} onOpenItem={vi.fn()} onNewItem={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Look at 1 letter" }));
  expect(onStep).toHaveBeenCalledWith(expect.objectContaining({ id: "c1" }), { do: "look", count: 1 });
  expect(screen.getByRole("button", { name: "Add the first ones" })).toBeTruthy();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "bb" } });
  expect(screen.getByText("Has bb")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Signs/ })).toBeNull();
});
