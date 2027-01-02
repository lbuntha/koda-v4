import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BookSummary, StudioJobs, StudioMeta, StudioPage, StudioQuery } from "../api";

/**
 * The first page is driven by the server: what is checked is what it asks for —
 * search, filters, sort, page, and the changes to many books — and that it
 * draws what comes back. The server's own tests check the answers.
 */

const api = vi.hoisted(() => ({
  fetchStudioBooks: vi.fn<(q: StudioQuery, signal?: AbortSignal) => Promise<StudioPage>>(),
  fetchStudioJobs: vi.fn(), deleteBook: vi.fn(), changeMany: vi.fn(),
}));
vi.mock("../api", () => api);
vi.mock("../../assets/svg", () => ({ SvgAsset: ({ fallback }: { fallback?: React.ReactNode }) => <>{fallback}</>, SvgMarkup: () => null }));

import { NotifyProvider } from "./desk";
import { StudioHome } from "./StudioHome";

const META: StudioMeta = { categories: ["Food", "Animals"], sorts: ["updated", "title"], statuses: [], pageSizeMin: 5, pageSizeMax: 100 };
const book = (i: number, over: Partial<BookSummary> = {}): BookSummary => ({
  id: `book-${i}`, rev: 0, title: `Book ${i}`, language: "en", band: "A", category: "Food", picture: "book",
  status: "draft", changed: false, reports: 0, sentences: 4, questions: 7, stops: [], silent: 3, lines: 9, ...over,
});
const pageOf = (books: BookSummary[], over: Partial<StudioPage> = {}): StudioPage => ({
  books, page: 1, pageSize: 24, total: books.length, pages: 1,
  stats: { all: 40, draft: 30, published: 10, changed: 2, reported: 1, silent: 12, bare: 0 },
  facets: { languages: [{ value: "en", count: 38 }, { value: "km", count: 2 }], bands: [{ value: "A", count: 30 }, { value: "B", count: 10 }], categories: [{ value: "Food", count: 40 }] },
  ...over,
});
const none = { count: 0, ready: 0, books: [] };
const JOBS: StudioJobs = {
  total: 40, live: 10, review: [{ band: "A", count: 3 }, { band: "B", count: 5 }],
  record: { bands: [{ band: "A", count: 2 }], books: 2, lines: 1234, live: 1 }, questions: { total: 99, short: 1 }, words: { need: 7, bands: [{ band: "A", count: 7 }] },
  waiting: { right: { count: 2, ready: 1, books: [{ id: "r1", title: "Ripe", picture: "book", language: "en", ready: true }, { id: "r2", title: "Not ripe", picture: "book", language: "en", ready: false }] }, work: none, changed: none },
};

const last = () => api.fetchStudioBooks.mock.calls.at(-1)![0];
const spies = { onOpen: vi.fn(), onNew: vi.fn(), onReview: vi.fn(async () => {}), onRecord: vi.fn(async () => {}), onQuestions: vi.fn(), onWords: vi.fn() };
const show = async () => {
  render(<NotifyProvider><StudioHome meta={META} {...spies} /></NotifyProvider>);
  await screen.findByRole("heading", { name: "Review" });
  // The list is asked for apart from the jobs, and may land after them.
  await waitFor(() => expect(api.fetchStudioBooks).toHaveBeenCalled());
  await act(async () => { await Promise.allSettled(api.fetchStudioBooks.mock.results.map((r) => r.value)); });
};
const click = (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole("button", { name })); });

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  api.fetchStudioJobs.mockResolvedValue(JOBS);
  api.deleteBook.mockResolvedValue(undefined);
  api.changeMany.mockImplementation(async (ids: string[]) => ids.map((id) => ({ id, ok: true })));
  api.fetchStudioBooks.mockResolvedValue(pageOf([book(1), book(2, { status: "published", changed: true }), book(3, { review: "work" }), book(4, { stops: ["counts"] })], { total: 40, pages: 2 }));
});

describe("the Book Studio's first page", () => {
  it("opens each job at the grade that was pressed", async () => {
    await show();
    const job = (name: string) => within(screen.getByRole("region", { name }));
    await act(async () => { fireEvent.click(job("Review").getByRole("button", { name: /Grade 2/ })); });
    expect(spies.onReview).toHaveBeenCalledWith("B");
    expect(job("Record").getByText(/1,234 lines without a voice/)).toBeTruthy();
    await act(async () => { fireEvent.click(job("Record").getByRole("button", { name: /Grade 1/ })); });
    expect(spies.onRecord).toHaveBeenCalledWith("A");
    fireEvent.click(job("Questions").getByRole("button", { name: "Add the missing" }));
    expect(spies.onQuestions).toHaveBeenCalledWith(true);
    fireEvent.click(job("Words").getByRole("button", { name: /Grade 1/ }));
    expect(spies.onWords).toHaveBeenCalledWith("A");
  });

  it("publishes only the books that are ready, and can take them back", async () => {
    await show();
    await click("Publish 1 book");
    expect(api.changeMany).toHaveBeenCalledWith(["r1"], { do: "publish" });
    expect(await screen.findByText(/1 book now live for children/)).toBeTruthy();
    await click("Undo");
    expect(api.changeMany).toHaveBeenLastCalledWith(["r1"], { do: "unpublish" });
  });

  it("says where each book stands", async () => {
    await show();
    const cards = within(screen.getByRole("region", { name: "All books" })).getAllByRole("listitem");
    expect(cards.map((c) => /To read|Edits not published|Needs work|Something to fix/.exec(c.textContent!)?.[0])).toEqual(["To read", "Edits not published", "Needs work", "Something to fix"]);
  });

  it("searches once the typing stops, and filters, sorts and pages on the server", async () => {
    await show();
    const before = api.fetchStudioBooks.mock.calls.length;
    const box = screen.getByRole("searchbox", { name: /Search/ });
    fireEvent.change(box, { target: { value: "man" } });
    fireEvent.change(box, { target: { value: "mango" } });
    await waitFor(() => expect(last()).toMatchObject({ q: "mango", page: 1 }));
    expect(api.fetchStudioBooks.mock.calls.length).toBe(before + 1);
    // A filter no book fits is not offered.
    expect(screen.queryByRole("button", { name: /Pictures missing/ })).toBeNull();
    await click(/^Voice missing/);
    fireEvent.click(screen.getByRole("tab", { name: /Grade 2/ }));
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "km" } });
    await waitFor(() => expect(last()).toMatchObject({ q: "mango", status: "silent", band: "B", language: "km" }));
    expect(screen.getAllByText("3 of 9 lines to record").length).toBe(4);
  });

  it("remembers the view on this device, but not the search", async () => {
    localStorage.setItem("koda_library_studio_view_v1", JSON.stringify({ tab: "changed", sort: "title" }));
    await show();
    expect(last()).toMatchObject({ status: "changed", sort: "title", q: "" });
  });

  it("changes ticked books together, across pages", async () => {
    await show();
    fireEvent.click(screen.getByRole("checkbox", { name: /Book 1/ }));
    api.fetchStudioBooks.mockImplementation(async (q) => pageOf([book(q.page === 2 ? 9 : 8)], { total: 40, pages: 2 }));
    await click("Select all 40");
    expect(screen.getByText("2 selected")).toBeTruthy();
    await click("Shelf and ages");
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByRole("combobox"), { target: { value: "Animals" } });
    await act(async () => { fireEvent.click(dialog.getByRole("button", { name: "Save" })); });
    expect(api.changeMany).toHaveBeenCalledWith(["book-8", "book-9"], { do: "shelf", category: "Animals", ages: undefined });
  });

  it("names a book that could not go out, and offers no undo over a live one", async () => {
    await show();
    fireEvent.click(screen.getByRole("checkbox", { name: /Book 2/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Book 4/ }));
    api.changeMany.mockResolvedValue([{ id: "book-2", ok: true }, { id: "book-4", ok: false, code: "not_publishable", reason: "Needs 2 more." }]);
    await click("Publish");
    expect(await screen.findByText(/1 book now live.*1 left as it was\. Book 4: Needs 2 more\./)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("deletes only after asking", async () => {
    await show();
    fireEvent.click(screen.getByRole("checkbox", { name: /Book 1/ }));
    await click("Delete");
    expect(api.deleteBook).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getAllByRole("button", { name: "Delete" }).at(-1)!); });
    expect(api.deleteBook.mock.calls).toEqual([["book-1"]]);
  });

  it("tells an empty search from an empty studio, and a list that failed", async () => {
    api.fetchStudioBooks.mockResolvedValue(pageOf([]));
    await show();
    expect(await screen.findByText("No books yet")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: /Search/ }), { target: { value: "zzz" } });
    expect(await screen.findByText("No books match")).toBeTruthy();
    api.fetchStudioBooks.mockRejectedValueOnce(new Error("No internet"));
    await click("Clear filters");
    expect(await screen.findByText("No internet")).toBeTruthy();
    await click("Try again");
    await waitFor(() => expect(screen.queryByText("No internet")).toBeNull());
  });
});
