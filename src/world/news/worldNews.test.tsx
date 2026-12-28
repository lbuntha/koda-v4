import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cachedItems, itemKey, showing, closedKeys, type NewItem } from "../../lib/whatsNew";
import { NEWS_AFTER_MS, NEWS_STAYS_MS, useWorldNews } from "./useWorldNews";

const gate = vi.hoisted(() => ({ closed: false }));
vi.mock("../../lib/sessionTime", async (orig) => ({ ...(await orig<typeof import("../../lib/sessionTime")>()), useStudyGate: () => gate }));

const book = (id: string, title: string, ago = 0): NewItem => ({ kind: "book", id, title, publishedAt: Date.now() - 1000 - ago });
let held = false;
const openers = { onOpenSkill: vi.fn(), onOpenBook: vi.fn(), onOpenRebus: vi.fn() };

function Place({ quiet = true }: { quiet?: boolean }) {
  const news = useWorldNews({ learner: "mia", openers, quiet });
  return <div data-testid="place" data-active={news.active} onClick={() => { held = news.holding(); }}>{news.chip}{news.view}</div>;
}
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  gate.closed = false;
  vi.clearAllMocks();
  localStorage.setItem("koda.whatsNew.items", JSON.stringify([book("fox", "The Fox"), book("sea", "The Sea", 5000)]));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

it("tells the newest thing once and opens it", async () => {
  const { unmount } = render(<Place />);
  expect(screen.queryByRole("dialog")).toBeNull();
  await wait(NEWS_AFTER_MS);
  expect(screen.getByRole("dialog", { name: "Look! A new book!" }).textContent).toContain("The Fox");
  fireEvent.click(screen.getByRole("button", { name: "Read it" }));
  expect(openers.onOpenBook).toHaveBeenCalledWith("fox");
  unmount();
  render(<Place />);
  await wait(NEWS_AFTER_MS);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByTestId("world-news").textContent).toContain("1 new");
  // Home's own card is not touched.
  expect(showing(cachedItems(), closedKeys("mia")).map(itemKey)).toEqual(["book:fox", "book:sea"]);
});

it("folds into the New button when left alone, and lists everything there", async () => {
  render(<Place />);
  await wait(NEWS_AFTER_MS);
  await wait(NEWS_STAYS_MS + 1000);
  expect(screen.queryByRole("dialog")).toBeNull();
  // Koda rests before another idea.
  fireEvent.click(screen.getByTestId("place"));
  expect(held).toBe(true);
  await wait(60_000);
  fireEvent.click(screen.getByTestId("place"));
  expect(held).toBe(false);
  fireEvent.click(screen.getByTestId("world-news"));
  fireEvent.click(screen.getByRole("button", { name: "Read the new book The Sea" }));
  expect(openers.onOpenBook).toHaveBeenCalledWith("sea");
});

it("waits while something else is open, and says nothing when time is up", async () => {
  const { rerender } = render(<Place quiet={false} />);
  await wait(NEWS_AFTER_MS + 5000);
  expect(screen.queryByRole("dialog")).toBeNull();
  rerender(<Place />);
  expect(screen.getByRole("dialog")).toBeTruthy();
  cleanup();
  localStorage.removeItem("koda.whatsNew.told.mia");
  gate.closed = true;
  render(<Place />);
  await wait(NEWS_AFTER_MS);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByTestId("world-news")).toBeNull();
});
