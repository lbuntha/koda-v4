import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BookRow, BookSummary } from "../api";
import type { Draft } from "./questions/shared";

/**
 * Someone's whole visit, driven by what is on screen: read a pile of books,
 * record, change questions and words, write a book. The server is a small one
 * kept here; what is checked is what ends up in it.
 */

const api = vi.hoisted(() => ({
  fetchStudioBooks: vi.fn(), fetchStudioJobs: vi.fn(), fetchStudioQuestions: vi.fn(), fetchStudioWords: vi.fn(), fetchStudioMeta: vi.fn(),
  fetchDraft: vi.fn(), fetchReports: vi.fn(), resolveReport: vi.fn(), saveDraft: vi.fn(), publishBook: vi.fn(), unpublishBook: vi.fn(), deleteBook: vi.fn(),
  reviewBook: vi.fn(), changeMany: vi.fn(), saveWord: vi.fn(), requestAiStory: vi.fn(), requestAiDraft: vi.fn(), requestAiMatch: vi.fn(), requestAiMeanings: vi.fn(), requestAiCorrection: vi.fn(), requestAiWordNotes: vi.fn(),
}));
vi.mock("../api", () => api);
vi.mock("../../lib/sync/useSession", () => ({ useSession: () => ({ userId: "author" }) }));
vi.mock("../bookStore", () => ({ BookStore: { refresh: vi.fn() }, useShelf: () => [] }));
vi.mock("../voice", () => ({ canSpeak: () => false, voiceStatus: () => "no-voice", bookSpeaks: () => false, sentenceSpeaks: () => false, say: vi.fn(async () => {}), playBookRecording: vi.fn(async () => true), stop: vi.fn() }));
vi.mock("../clips", async (original) => ({ ...(await original<typeof import("../clips")>()), clipSizes: vi.fn(async () => ({})), prefetchBook: vi.fn(async () => ({ ready: 0, total: 0 })), uploadClip: vi.fn() }));
vi.mock("../../assets/svg", () => ({ SvgAsset: ({ fallback }: { fallback?: React.ReactNode }) => <>{fallback}</>, SvgMarkup: () => null, useArtCategory: () => [], useArtLibrary: () => [] }));
vi.mock("../photos", async (orig) => ({ ...(await orig<typeof import("../photos")>()), photoUrl: vi.fn(async () => null) }));

import { uploadClip } from "../clips";
import { baseOf } from "../draft";
import { verifyPassage } from "../data/verifyPassage";
import { LibraryStudio } from "./LibraryStudio";
import { STORY, fakeMicrophone, marketDraft, rowOf } from "./testBook";
import { savesSettled } from "./useOpenBook";
import { linesOf } from "./voiceLines";

type Row = BookRow & { draft: Draft };
let db: Map<string, Row>;
let marks: Record<string, string>;
const put = (draft: Draft, over: Partial<BookRow> = {}) => db.set(draft.id, rowOf(draft, over));
const sum = (r: Row): BookSummary => {
  const lines = linesOf(r.draft);
  return { ...r, title: r.draft.title, picture: r.draft.picture, changed: false, reports: 0, sentences: r.draft.sentences.length, questions: r.draft.questions.length, lines: lines.length, silent: lines.filter((l) => !l.audio).length, category: r.draft.category };
};
const list = (books: BookSummary[]) => ({ books, page: 1, pageSize: 24, total: books.length, pages: 1, stats: { all: books.length }, facets: { languages: [], bands: [], categories: [] } });
const none = { count: 0, ready: 0, books: [] };

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  db = new Map();
  marks = {};
  put(marketDraft());
  put(marketDraft({ id: "farm", title: "The Farm" }), { status: "published", rev: 2 });
  api.fetchStudioMeta.mockResolvedValue({ categories: ["Food"], sorts: ["updated"], statuses: [], pageSizeMin: 5, pageSizeMax: 100 });
  api.fetchStudioBooks.mockImplementation(async () => list([...db.values()].map(sum)));
  api.fetchStudioJobs.mockImplementation(async () => ({ total: db.size, live: 1, review: [{ band: "A", count: db.size }], record: { bands: [{ band: "A", count: db.size }], books: db.size, lines: 9, live: 1 }, questions: { total: 9, short: 1 }, words: { need: 1, bands: [{ band: "A", count: 1 }] }, waiting: { right: none, work: none, changed: none } }));
  api.fetchReports.mockResolvedValue([]);
  api.fetchDraft.mockImplementation(async (id: string) => structuredClone(db.get(id)));
  api.saveDraft.mockImplementation(async (id: string, passage: object, confirmedSplit: boolean, _p: unknown, expected: number) => {
    const row = db.get(id);
    if ((row?.draftVersion ?? -1) !== expected) throw Object.assign(new Error("Changed elsewhere"), { code: "draft_conflict" });
    const next = { ...(row ?? rowOf({ ...passage, id } as Draft)), draft: { ...passage, id } as Draft, confirmedSplit, draftVersion: expected + 1 };
    db.set(id, next);
    return structuredClone(next);
  });
  api.publishBook.mockResolvedValue({ rev: 3 });
  api.reviewBook.mockImplementation(async (id: string, mark: string, version: number) => { expect(version).toBe(db.get(id)!.draftVersion); marks[id] = mark; });
  api.changeMany.mockImplementation(async (ids: string[]) => ids.map((id) => ({ id, ok: true })));
  api.saveWord.mockImplementation(async (_l: string, _w: string, _n: object, ids: string[]) => ids.map((id) => ({ id, ok: true })));
  api.fetchStudioWords.mockResolvedValue({ words: [], total: 0, counts: { need: 0, different: 0, done: 0, all: 0 }, page: 1, pages: 1 });
  let n = 0;
  vi.mocked(uploadClip).mockImplementation(async () => ({ id: String(n++).padStart(64, "a"), bytes: 1 }));
});
afterEach(async () => { cleanup(); await savesSettled(); });

const click = (name: string | RegExp, within_ = screen as Pick<typeof screen, "getByRole">) => act(async () => { fireEvent.click(within_.getByRole("button", { name })); });
const job = async (name: string) => within(await screen.findByRole("region", { name }));
const startJob = async (name: string) => { render(<LibraryStudio />); const j = await job(name); await click(/Grade 1/, j); };
const openBook = async (title = "Market Day") => { render(<LibraryStudio />); { const it = await screen.findByRole("button", { name: new RegExp(title) }); await act(async () => { fireEvent.click(it); }); } await screen.findByRole("tab", { name: "Book" }); };
const tab = (name: string | RegExp) => fireEvent.click(screen.getByRole("tab", { name }));
const saved = async (id = "market") => { await waitFor(() => expect(screen.getByText("Saved", { selector: "span[role=status]" })).toBeTruthy(), { timeout: 3000 }); return db.get(id)!.draft; };

describe("Review", () => {
  it("reads one book after another and publishes the good ones together", async () => {
    await startJob("Review");
    expect(await screen.findByText("0 of 2 read")).toBeTruthy();
    await screen.findByRole("heading", { name: "Market Day" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("Page 1 of 2")).toBeTruthy();
    expect(screen.getByText(/Sokha goes to the market/)).toBeTruthy();
    await act(async () => { fireEvent.keyDown(document.body, { key: "Enter" }); });
    await screen.findByRole("heading", { name: "The Farm" });
    expect(screen.getByText("1 of 2 read")).toBeTruthy();
    await click("Needs work");
    expect(marks).toEqual({ market: "right", farm: "work" });
    expect(await screen.findByRole("heading", { name: "1 ready, 1 to fix" })).toBeTruthy();
    expect(api.changeMany).not.toHaveBeenCalled();
    await click("Publish 1 book");
    expect(api.changeMany).toHaveBeenCalledWith(["market"], { do: "publish" });
    expect(await screen.findByRole("heading", { name: "Record" })).toBeTruthy();
  });

  it("does not take typing in a question for a key, and comes back to the same book after an edit", async () => {
    await startJob("Review");
    await screen.findByRole("heading", { name: "Market Day" });
    await act(async () => { fireEvent.click(screen.getAllByRole("button", { name: /Understand.*No voice/s })[0]); });
    fireEvent.keyDown(screen.getByRole("textbox", { name: /Question/ }), { key: "f" });
    expect(marks).toEqual({});
    await click("Edit this book");
    await screen.findByRole("tab", { name: "Book" });
    await click("Back to reading");
    expect(await screen.findByRole("heading", { name: "Market Day" })).toBeTruthy();
  });
});

describe("Record", () => {
  it("keeps each take, opens the next line by itself, and goes on while a take is being saved", async () => {
    const putBack = fakeMicrophone();
    try {
      await startJob("Record");
      // The live book comes first.
      await screen.findByRole("heading", { name: "The Farm" });
      let finish!: (x: { id: string; bytes: number }) => void;
      vi.mocked(uploadClip).mockImplementationOnce(() => new Promise((r) => { finish = r; }));
      await click("Record this line");
      await click("Stop and keep");
      expect(screen.getByText("Page 1, line 2")).toBeTruthy();
      await click("Record this line");
      await click("Stop and keep");
      await act(async () => finish({ id: "b".repeat(64), bytes: 1 }));
      const farm = await saved("farm");
      expect(farm.sentences.map((s) => s.audio?.[0] ?? "")).toEqual(["b", "a", "", ""]);
      expect(screen.getByText(/2 of 11 recorded/)).toBeTruthy();

      // Every line, questions too; then the next book.
      for (let i = 0; i < 9; i++) { await click("Record this line"); await click("Stop and keep"); }
      expect(await screen.findByText("All 11 lines recorded")).toBeTruthy();
      await click("Next book");
      await screen.findByRole("heading", { name: "Market Day" });
      expect(db.get("farm")!.draft.questions.every((q) => q.audio)).toBe(true);
    } finally {
      putBack();
    }
  });

  it("says when a take was lost, and lets it be read again", async () => {
    const putBack = fakeMicrophone();
    try {
      await startJob("Record");
      await screen.findByRole("heading", { name: "The Farm" });
      vi.mocked(uploadClip).mockRejectedValueOnce(new Error("No internet"));
      await click("Record this line");
      await click("Stop and keep");
      await click("Read it again");
      expect(screen.getByRole("alert").textContent).toMatch(/not saved.*No internet/);
      await click("Record this line");
      await click("Stop and keep");
      expect((await saved("farm")).sentences[0].audio).toBeTruthy();
      expect(screen.queryByRole("alert")).toBeNull();
    } finally {
      putBack();
    }
  });
});

describe("one book", () => {
  it("changes a sentence where it stands, saves by itself, and can undo it", async () => {
    await openBook();
    fireEvent.click(screen.getByRole("button", { name: /Next page/ }));
    await click(/^Sokha goes to the market/);
    fireEvent.change(screen.getByRole("textbox", { name: "Sentence text" }), { target: { value: "Sokha and her mother go to the market." } });
    await click("Done");
    await waitFor(() => expect(db.get("market")!.draft.sentences[0]).toMatchObject({ id: "s1", text: "Sokha and her mother go to the market." }), { timeout: 3000 });
    await click("Undo");
    await waitFor(() => expect(db.get("market")!.draft.sentences[0].text).toMatch(/^Sokha goes/), { timeout: 3000 });
  });

  it("names a broken question, takes you to it, and publishes once it is fixed", async () => {
    const d = marketDraft();
    put({ ...d, questions: d.questions.map((q) => (q.id === "q1" ? { ...q, evidence: "s99" } as typeof q : q)) });
    await openBook();
    expect(screen.getByRole("button", { name: "Publish" })).toHaveProperty("disabled", true);
    await click("Take me there");
    expect(screen.getByRole("region", { name: "Understand" })).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: /sentence|evidence|answer/i }), { target: { value: "s4" } });
    await waitFor(() => expect(screen.getByText("Nothing is broken")).toBeTruthy());
    await click("Publish");
    expect(api.publishBook).toHaveBeenCalledWith("market", db.get("market")!.draftVersion);
    expect(await screen.findByText("Live")).toBeTruthy();
  });

  it("says why the server refused to publish", async () => {
    api.publishBook.mockRejectedValue(new Error("Rule 3 failed"));
    await openBook();
    await click("Publish");
    expect(await screen.findByText(/Rule 3 failed/)).toBeTruthy();
  });

  it("writes only the missing questions, without AI when none is chosen", async () => {
    put({ ...marketDraft(), questions: [] });
    await openBook();
    tab("Questions");
    expect(screen.getAllByText(/2 more Understand/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByRole("combobox", { name: "AI" }), { target: { value: "offline" } });
    await click("Write the missing ones with AI");
    expect(await screen.findByText("Nothing is broken")).toBeTruthy();
    expect((await saved()).questions).toHaveLength(7);
    expect(api.requestAiDraft).not.toHaveBeenCalled();
  });

  it("adds a question, puts it back on Cancel, deletes one and undoes that", async () => {
    await openBook();
    tab("Book");
    fireEvent.click(screen.getByText("How many questions"));
    fireEvent.change(screen.getByRole("spinbutton", { name: "Understand" }), { target: { value: "3" } });
    tab("Questions");
    await click("Add a question");
    await click(/^Understand/, within(screen.getByRole("dialog")));
    fireEvent.change(screen.getByRole("textbox", { name: /Question/ }), { target: { value: "Who is hungry?" } });
    await click("Done");
    expect(screen.getByText("Who is hungry?")).toBeTruthy();
    await click(/Who is hungry/);
    await click("Delete");
    expect(screen.queryByText("Who is hungry?")).toBeNull();
    await click("Undo");
    expect(screen.getByText("Who is hungry?")).toBeTruthy();
  });

  it("will not let Khmer publish until a person confirms the splits, and asks again when one changes", async () => {
    put(baseOf({ id: "market", title: "នៅផ្សារ", language: "km", band: "A", category: "", questionCounts: { understand: 0, words: 0, spell: 0 }, text: "សុខា ទៅ ផ្សារ ជាមួយ ម្តាយ។" }));
    await openBook("នៅផ្សារ");
    const publish = () => screen.getByRole("button", { name: "Publish" }) as HTMLButtonElement;
    expect(publish().disabled).toBe(true);
    await click("Take me there");
    fireEvent.click(screen.getByRole("checkbox", { name: /checked every word split/ }));
    expect(publish().disabled).toBe(false);
    await click("Edit s1 word 1");
    await click("Join with the next word");
    expect(publish().disabled).toBe(true);
    await saved();
    expect(db.get("market")).toMatchObject({ confirmedSplit: false, draft: { sentences: [{ words: expect.arrayContaining(["សុខាទៅ"]) }] } });
  });

  it("writes a word's meaning into the other ticked books, and only there", async () => {
    put({ ...marketDraft(), wordNotes: { mango: {} } });
    const at = { band: "A", live: false, sentence: "A mango falls." };
    let arrive!: (x: unknown) => void;
    api.fetchStudioWords.mockImplementation(() => new Promise((r) => { arrive = r; }));
    const others = { words: [{ word: "mango", language: "en", books: [{ id: "market", title: "Market Day", ...at }, { id: "x", title: "X", ...at }, { id: "y", title: "Y", ...at, meaning: "a colour" }] }], total: 1, counts: {}, page: 1, pages: 1 };
    await openBook();
    tab("Words");
    await click(/^mango/);
    fireEvent.change(screen.getByRole("textbox", { name: /What it means/ }), { target: { value: "a sweet fruit" } });
    // The other books arrive while the meaning is being written.
    await act(async () => arrive(others));
    await screen.findByText("Y · Grade 1");
    // Y says something of its own, so it is left alone until someone ticks it.
    expect(screen.getAllByRole("checkbox", { checked: true }).length).toBe(2);
    await click("Save");
    expect(api.saveWord).toHaveBeenCalledWith("en", "mango", { meaning: "a sweet fruit" }, ["x"]);
    expect((await saved()).wordNotes).toEqual({ mango: { meaning: "a sweet fruit" } });
  });

  it("sets a page's words on the page itself, and reads the book as a child does", async () => {
    await openBook();
    fireEvent.click(screen.getByRole("button", { name: /Next page/ }));
    await click("Huge");
    expect((await saved()).sentences[0]).toMatchObject({ textSize: "huge" });
    await click("Read as a child");
    expect(document.querySelector("[data-preview]")).toBeTruthy();
    // The same book in the room a phone gives it, without the author's tools in the way.
    await act(async () => { fireEvent.click(screen.getByRole("tab", { name: "Phone" })); });
    expect(document.querySelector<HTMLElement>("[data-preview]")!.parentElement!.style.width).toBe("390px");
    await click("Back to the book");
    expect(screen.getByRole("tab", { name: "Book" })).toBeTruthy();
  });
});

describe("Questions", () => {
  it("changes a question of any book where it stands", async () => {
    const d = marketDraft();
    api.fetchStudioQuestions.mockImplementation(async () => ({ books: [{ id: "market", title: d.title, picture: "book", language: "en", band: "A", count: 7, short: {}, questions: [{ question: db.get("market")!.draft.questions[0], page: 1, from: "" }] }], total: 1, questions: 1, page: 1, pages: 1 }));
    render(<LibraryStudio />);
    await click("Open questions", await job("Questions"));
    const q = d.questions[0];
    if (q.kind !== "comprehension") throw new Error("expected Understand first");
    { const it = await screen.findByText(q.prompt); await act(async () => { fireEvent.click(it); }); }
    fireEvent.change(await screen.findByRole("textbox", { name: /Question/ }), { target: { value: "Where do they go?" } });
    await click("Done");
    await waitFor(() => expect(db.get("market")!.draft.questions[0]).toMatchObject({ prompt: "Where do they go?" }), { timeout: 3000 });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search questions" }), { target: { value: "go" } });
    await waitFor(() => expect(api.fetchStudioQuestions.mock.calls.at(-1)![0]).toMatchObject({ q: "go", show: "all" }));
  });
});

describe("Words", () => {
  const entry = (word: string, books: Array<[string, string?]>) => ({ word, language: "en", books: books.map(([id, meaning]) => ({ id, title: id, band: "A", live: id === "b", meaning, sentence: `A ${word} here.` })) });
  it("saves a meaning, moves to the next word, and can undo", async () => {
    api.fetchStudioWords.mockResolvedValue({ words: [entry("mango", [["a"], ["b"]]), entry("rice", [["a"]])], total: 2, counts: { need: 2, different: 0, done: 5, all: 7 }, page: 1, pages: 1 });
    await startJob("Words");
    { const it = await screen.findByRole("button", { name: /^mango/ }); await act(async () => { fireEvent.click(it); }); }
    await click("Save, next word");
    expect(screen.getByRole("alert").textContent).toBe("Write the meaning first.");
    fireEvent.change(screen.getByRole("textbox", { name: /What it means/ }), { target: { value: "a fruit" } });
    await click("Save, next word");
    expect(api.saveWord).toHaveBeenCalledWith("en", "mango", { meaning: "a fruit" }, ["a", "b"]);
    expect(screen.getByRole("region", { name: "rice" })).toBeTruthy();
    expect(screen.queryByText("mango")).toBeNull();
    expect(screen.getByText(/6 of 7 words/)).toBeTruthy();
    expect(screen.getByText(/Saved in 2 books.*1 is live/)).toBeTruthy();
    await click("Undo");
    expect(api.saveWord).toHaveBeenLastCalledWith("en", "mango", { meaning: "" }, ["a", "b"]);
  });

  it("only offers what AI wrote: nothing is saved until someone saves it", async () => {
    api.fetchStudioWords.mockResolvedValue({ words: [entry("mango", [["a"]])], total: 1, counts: { need: 1, different: 0, done: 0, all: 1 }, page: 1, pages: 1 });
    api.requestAiMeanings.mockResolvedValue([{ word: "mango", meaning: "a sweet fruit" }]);
    await startJob("Words");
    { const it = await screen.findByRole("button", { name: "Draft 1 meaning with AI" }); await act(async () => { fireEvent.click(it); }); }
    expect(screen.getByText("Draft by AI, not read yet")).toBeTruthy();
    expect(api.saveWord).not.toHaveBeenCalled();
    await click(/^mango/);
    expect(screen.getByRole("textbox", { name: /What it means/ })).toHaveProperty("value", "a sweet fruit");
  });
});

describe("a new book", () => {
  it("keeps what was typed on this device, for this account only", async () => {
    localStorage.setItem("koda-studio-recovery:other:new", JSON.stringify({ dirty: true, input: { title: "Private", text: "Private." } }));
    render(<LibraryStudio />);
    await screen.findByRole("heading", { name: "Review" });
    await click(/New book/);
    expect(screen.queryByText(/last time/)).toBeNull();
    await click(/Paste a story/);
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Market Day" } });
    await click("Close");
    await click(/New book/);
    await click(/Paste a story/);
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveProperty("value", "Market Day");
    expect(localStorage.getItem("koda-studio-recovery:other:new")).toContain("Private");
    fireEvent.change(screen.getByRole("textbox", { name: "The story" }), { target: { value: STORY } });
    db.set("market-day", rowOf(marketDraft({ id: "market-day" })));
    await click("Make the book");
    await screen.findByRole("tab", { name: "Book" });
    // The address was taken, so the new one has its own and the other book is untouched.
    const made = [...db.keys()].find((k) => k.startsWith("market-day-"))!;
    expect(db.get(made)!.draft).toMatchObject({ title: "Market Day", questions: [], sentences: expect.any(Array) });
    expect(localStorage.getItem("koda-studio-recovery:author:new")).toBeNull();
  });

  it("starts empty and grows page by page", async () => {
    render(<LibraryStudio />);
    await screen.findByRole("heading", { name: "Review" });
    await click(/New book/);
    await click(/empty book/);
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "My Cat" } });
    await click("Make the book");
    await screen.findByText(/no story yet/);
    await click("Add a page");
    fireEvent.change(screen.getByRole("textbox", { name: "Sentence text" }), { target: { value: "My cat sleeps." } });
    await click("Add", within(screen.getByRole("dialog")));
    expect(screen.getByText("Page 1 of 1")).toBeTruthy();
    await waitFor(() => expect(db.get("my-cat")!.draft.sentences).toMatchObject([{ id: "s1", text: "My cat sleeps." }]), { timeout: 3000 });
  });
});

it("the small book of these tests passes every check", () => {
  expect(verifyPassage({ ...marketDraft(), rev: 1 }, { confirmedSplit: true }).publishable).toBe(true);
});
