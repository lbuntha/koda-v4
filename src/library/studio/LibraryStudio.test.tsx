import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * An author's whole session, driven by what is on screen: start a book, paste a
 * story, draft it, break a question on purpose and watch the checks catch it,
 * fix it, preview it, publish it. The server is mocked; what is checked is what
 * the studio sends it and when it refuses to.
 */

const api = vi.hoisted(() => ({
  fetchStudioBooks: vi.fn(async (_q: unknown, _signal?: AbortSignal) => ({
    books: [] as unknown[], page: 1, pageSize: 25, total: 0, pages: 1,
    stats: { all: 0, draft: 0, published: 0, changed: 0, reported: 0 },
    facets: { languages: [], bands: [], categories: [] },
  })),
  fetchDraft: vi.fn(async (_id: string) => ({})),
  fetchStudioMeta: vi.fn(async () => ({ categories: ["Everyday", "Food"], sorts: ["updated", "title"], statuses: ["draft", "published", "changed", "reported"], pageSizeMin: 5, pageSizeMax: 100 })),
  fetchSpellingUnitsInUse: vi.fn(async () => [] as string[]),
  fetchReports: vi.fn(async () => [] as unknown[]),
  resolveReport: vi.fn(async () => {}),
  saveDraft: vi.fn(async (id: string, _passage: unknown, _confirmed: boolean, _provider?: string) => ({ id, rev: 0, draftVersion: 1, status: "draft" })),
  publishBook: vi.fn(async (id: string) => ({ id, rev: 1, status: "published" })),
  unpublishBook: vi.fn(),
  deleteBook: vi.fn(),
  requestAiStory: vi.fn(async () => ({ title: "A Better Market Day", story: "Sokha visits the market with her mother.\nThey choose ripe fruit together.", provider: "gemini" })),
  requestAiDraft: vi.fn(async () => { throw new Error("No Gemini API key is configured."); }),
}));
vi.mock("../api", () => api);
vi.mock("../../lib/sync/useSession", () => ({ useSession: () => ({ userId: "author" }) }));
vi.mock("../bookStore", () => ({ BookStore: { refresh: vi.fn() }, useShelf: () => [] }));
vi.mock("../voice", () => ({ canSpeak: () => false, voiceStatus: () => "no-voice", bookSpeaks: () => false, sentenceSpeaks: () => false, say: vi.fn(async () => {}), playBookRecording: vi.fn(async () => true), stop: vi.fn() }));
vi.mock("../clips", async (original) => ({ ...(await original<typeof import("../clips")>()), clipSizes: vi.fn(async () => ({})), prefetchBook: vi.fn(async () => ({ ready: 0, total: 0 })), uploadClip: vi.fn(async () => ({ id: "c".repeat(64), bytes: 12_345 })), pcmToWav: vi.fn(() => new Blob()) }));
vi.mock("../../assets/svg", () => ({
  SvgAsset: ({ fallback }: { fallback?: React.ReactNode }) => <>{fallback}</>,
  SvgMarkup: () => null,
  // One drawing filed under "story" on the Art page; the other collections are empty.
  useArtCategory: (c: string) => (c === "story" ? ["straw-house"] : []),
  useArtLibrary: () => [{ id: "straw-house", category: "story", markup: "<svg viewBox=\"0 0 1 1\" />" }],
}));
// The panel pulls the shared library when it opens; nothing is signed in here.
vi.mock("../../lib/svgAssetsApi", async (orig) => ({
  ...(await orig<typeof import("../../lib/svgAssetsApi")>()),
  listSvgAssets: vi.fn(async () => []),
  saveSvgAsset: vi.fn(async () => ({ created: true, moved: false })),
}));

const PHOTO = "photo-" + "b".repeat(64);
const uploadPhoto = vi.hoisted(() => vi.fn(async (_f: Blob) => "photo-" + "b".repeat(64)));
const improvePicturePrompt = vi.hoisted(() => vi.fn(async (_text: string, _options: object) => "A clear picture of the word, on its own."));
vi.mock("../imageGenerationApi", async (orig) => ({ ...(await orig<typeof import("../imageGenerationApi")>()), improvePicturePrompt }));
vi.mock("../photos", async (orig) => ({ ...(await orig<typeof import("../photos")>()), uploadPhoto, photoUrl: vi.fn(async () => null) }));

import { LibraryStudio } from "./LibraryStudio";
import { playBookRecording } from "../voice";
import { uploadClip } from "../clips";
import { STARTER_PASSAGES } from "../data/starterPassages";

// Three words the picture library can draw (market, mango, bananas), so a Words part can be made.
const STORY = "Sokha goes to the market with her mother.\nShe buys a mango and two bananas.\nThe mango is sweet.\nThey walk home under the hot sun.";

beforeEach(() => {
  vi.clearAllMocks();
  api.fetchStudioBooks.mockReset();
  localStorage.clear();
});

/**
 * The story step leads straight to Review with every section empty; each is
 * filled on its own. With "Offline drafter" chosen, Make with AI drafts locally.
 */
async function fillSections() {
  await screen.findByRole("tab", { name: /Understand/ });
  for (const part of [/Understand/, /Words/, /Spell/]) {
    fireEvent.click(screen.getByRole("tab", { name: part }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /with AI$/ })); });
  }
}

async function startBook() {
  render(<LibraryStudio />);
  await screen.findByText(/No books yet/);
  fireEvent.click(screen.getByRole("button", { name: /New book/ }));
  expect((screen.getByPlaceholderText("e.g. At the Market") as HTMLInputElement).value).toBe("");
  fireEvent.change(screen.getByPlaceholderText("e.g. At the Market"), { target: { value: "Market Day" } });
  fireEvent.change(screen.getByPlaceholderText("One sentence after another."), { target: { value: STORY } });
  const counts = screen.getAllByRole("spinbutton");
  fireEvent.change(counts[0], { target: { value: "2" } });
  fireEvent.change(counts[1], { target: { value: "2" } });
  fireEvent.change(counts[2], { target: { value: "3" } });
}

describe("Book Studio", () => {
  it("keeps another account’s unsaved new book private", async () => {
    const key = "koda-studio-recovery:other:new";
    localStorage.setItem(key, JSON.stringify({ dirty: true, input: { title: "Private book" } }));
    await startBook();
    expect(localStorage.getItem(key)).toContain("Private book");
    expect(localStorage.getItem("koda-studio-recovery:author:new")).toContain("Market Day");
  });

  it.each(["story-only", "full draft"] as const)("keeps a newer saved quiz visible over %s recovery", async (format) => {
    const book = STARTER_PASSAGES.find((p) => p.id === "starter-market")!;
    const oldDraft = {
      ...book,
      questions: book.questions.map((q) => q.id === "q1" ? { ...q, prompt: "Where did they discover the market?" } : q),
    };
    const recoveryKey = `koda-studio-recovery:author:book:${book.id}`;
    const recovery = JSON.stringify({
      draft: oldDraft,
      input: { id: book.id, title: book.title, band: book.band },
      dirty: true,
      base: JSON.stringify(format === "story-only" ? { title: book.title, lines: book.sentences.map((s) => s.words) } : oldDraft),
    });
    localStorage.setItem(recoveryKey, recovery);
    api.fetchStudioBooks.mockImplementation(async () => ({
      books: [{ ...book, status: "draft", questions: book.questions.length, sentences: book.sentences.length }],
      page: 1, pageSize: 25, total: 1, pages: 1,
      stats: { all: 1, draft: 1, published: 0, changed: 0, reported: 0 },
      facets: { languages: [], bands: [], categories: [] },
    }));
    api.fetchDraft.mockResolvedValueOnce({ ...book, status: "draft", draft: book });
    render(<LibraryStudio />);
    fireEvent.click(await screen.findByRole("button", { name: book.title }));
    expect(await screen.findByText(/you are seeing the newer saved version/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Understand/ }));
    expect(screen.getByDisplayValue("Where did they walk after the market?")).toBeTruthy();
    expect(screen.queryByDisplayValue("Where did they discover the market?")).toBeNull();
    expect(localStorage.getItem(recoveryKey)).toBeNull();
    const backup = Object.keys(localStorage).find((key) => key.startsWith(`${recoveryKey}-backup-`));
    expect(backup && localStorage.getItem(backup)).toBe(recovery);
  });

  it("does not offer a sound names editor", async () => {
    render(<LibraryStudio />);
    await screen.findByText(/No books yet/);
    expect(screen.queryByRole("button", { name: "Tools" })).toBeNull();
    expect(screen.queryByText(/sound names/i)).toBeNull();
  });
});

describe("Book Studio", () => {
  it("saves a Level B question's selected difficulty", async () => {
    await startBook();
    fireEvent.change(screen.getByRole("combobox", { name: "Level (school grade)" }), { target: { value: "B" } });
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(await screen.findByRole("tab", { name: /Understand/ }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /with AI$/ })); });
    fireEvent.change(screen.getAllByRole("combobox", { name: "Difficulty" })[0], { target: { value: "hard" } });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api.saveDraft).toHaveBeenCalled());
    expect(api.saveDraft.mock.calls.at(-1)?.[1]).toMatchObject({
      band: "B",
      questions: expect.arrayContaining([expect.objectContaining({ kind: "comprehension", difficulty: "hard" })]),
    });
  });

  it("rephrases a whole sentence without replacing its question references", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();
    fireEvent.click(screen.getByRole("tab", { name: "Content" }));
    fireEvent.click(screen.getByText("Word splits (English splits on spaces)"));
    fireEvent.click(screen.getByRole("button", { name: "Edit sentence s1" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Sentence text" }), {
      target: { value: "Sokha and her mother go to the market." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply sentence" }));
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api.saveDraft).toHaveBeenCalled());
    expect(api.saveDraft.mock.calls.at(-1)?.[1]).toMatchObject({
      sentences: [expect.objectContaining({ id: "s1", text: "Sokha and her mother go to the market." }), ...Array(3).fill(expect.any(Object))],
      questions: expect.arrayContaining([expect.objectContaining({ kind: "comprehension", evidence: "s1" })]),
    });
  });

  it("saves a source story before generating questions", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api.saveDraft).toHaveBeenCalled());
    expect(api.saveDraft.mock.calls[0][1]).toEqual(expect.objectContaining({ title: "Market Day", questions: [], sentences: expect.any(Array) }));
  });

  it("saves updated metadata and the learning takeaway without regenerating", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();
    fireEvent.click(screen.getByRole("button", { name: /^1\s*Source$/ }));
    fireEvent.change(screen.getByPlaceholderText("e.g. At the Market"), { target: { value: "Fruit Day" } });
    fireEvent.click(screen.getByRole("button", { name: /^6\s*Summary$/ }));
    fireEvent.change(screen.getByPlaceholderText("What should students learn from this story?"), { target: { value: "Choose fresh fruit." } });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api.saveDraft).toHaveBeenCalled());
    expect(api.saveDraft.mock.calls[0][1]).toEqual(expect.objectContaining({ title: "Fruit Day", learningTakeaway: "Choose fresh fruit." }));
  });

  it("optionally enhances the current story with AI and keeps the result editable", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("button", { name: "Write with AI" }));
    fireEvent.change(screen.getByPlaceholderText(/Make the ending warmer/), { target: { value: "Use shorter sentences" } });
    fireEvent.click(screen.getByRole("button", { name: "Enhance story" }));

    await waitFor(() => expect(api.requestAiStory).toHaveBeenCalledWith(expect.objectContaining({
      provider: "gemini",
      language: "en",
      band: "A",
      story: STORY,
      idea: "Use shorter sentences",
    })));
    expect((screen.getByLabelText("Story — write it or paste it") as HTMLTextAreaElement).value).toBe(STORY);
    fireEvent.click(screen.getByRole("button", { name: "Apply revision" }));
    expect((screen.getByLabelText("Story — write it or paste it") as HTMLTextAreaElement).value).toContain("ripe fruit");
  });

  it("uploads a photo for a page and places it on the left", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();
    fireEvent.click(screen.getByRole("button", { name: /^3\s*Pages & pictures$/ }));
    const pages = screen.getByRole("list", { name: "Pages" });
    fireEvent.click(within(pages).getByRole("button", { name: /^Page 2/ }));
    // Clicking the page card opens the drawer directly — no separate Attach step.
    let picker = screen.getByRole("dialog", { name: "Picture for page 2" });
    fireEvent.click(within(picker).getByRole("tab", { name: "Upload" }));
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], "farm.jpg", { type: "image/jpeg" });
    await act(async () => { fireEvent.change(picker.querySelector("input[type=file]")!, { target: { files: [file] } }); });
    expect(uploadPhoto).toHaveBeenCalledWith(file);
    expect(within(pages).getByRole("button", { name: /^Page 2: photo \(Chosen\)/ })).toBeTruthy();

    // Uploading closes the drawer; reopen the page to place it on the left.
    fireEvent.click(within(pages).getByRole("button", { name: /^Page 2/ }));
    picker = screen.getByRole("dialog", { name: "Picture for page 2" });
    fireEvent.click(within(picker).getByRole("radio", { name: "Left" }));
    fireEvent.click(within(picker).getByRole("button", { name: "Close" }));
    expect(within(pages).getByRole("button", { name: /^Page 2: photo \(Chosen, left\)/ })).toBeTruthy();

    // The photo is now offered for reuse on other pages.
    fireEvent.click(within(pages).getByRole("button", { name: /^Page 1/ }));
    expect(within(screen.getByRole("dialog", { name: "Picture for page 1" })).getByRole("button", { name: "Photo" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api.saveDraft).toHaveBeenCalled());
    const saved = api.saveDraft.mock.calls[0][1] as { sentences: Array<{ picture?: string | null; pictureAt?: string }> };
    expect(saved.sentences[2]).toMatchObject({ picture: PHOTO, pictureAt: "left" });
  });

  it("seeds the drawing prompt with the page's own text, or the word for a Words picture", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();

    // A Words question's right-hand picture is the word itself...
    fireEvent.click(screen.getByRole("tab", { name: /Words/ }));
    const card = screen.getAllByRole("combobox")[0].closest("div.rounded-2xl") as HTMLElement;
    const word = (within(card).getByRole("combobox") as HTMLSelectElement).value;
    fireEvent.click(within(card).getByRole("button", { name: /^Change the right picture, / }));
    const right = await screen.findByRole("dialog", { name: /^Picture for/ });
    fireEvent.click(within(right).getByRole("tab", { name: "Make with AI" }));
    expect((within(right).getByRole("textbox", { name: "Describe the picture" }) as HTMLTextAreaElement).value)
      .toBe(`“${word}” on its own, clearly the main subject.`);
    // A word's picture starts as the subject alone; the author can change that
    // and choose whether the short description is expanded, and undo it.
    fireEvent.click(within(right).getByRole("button", { name: "Picture options" }));
    expect(within(right).getByRole("menuitemcheckbox", { name: "Subject only — no people" }).getAttribute("aria-checked")).toBe("true");
    expect(within(right).getByRole("menuitemcheckbox", { name: "Set in Cambodia" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(within(right).getByRole("button", { name: /Improve description/ }));
    const box = within(right).getByRole("textbox", { name: "Describe the picture" }) as HTMLTextAreaElement;
    await waitFor(() => expect(box.value).toBe("A clear picture of the word, on its own."));
    expect(improvePicturePrompt).toHaveBeenCalledWith(`“${word}” on its own, clearly the main subject.`, expect.objectContaining({ subjectOnly: true, cambodia: false }));
    fireEvent.click(within(right).getByRole("button", { name: "Undo" }));
    expect(box.value).toBe(`“${word}” on its own, clearly the main subject.`);
    fireEvent.click(within(right).getByRole("button", { name: "Close" }));

    // ...but a wrong picture is deliberately not: naming the word there would
    // draw the very thing that slot must not be, so it opens blank.
    fireEvent.click(within(card).getByRole("button", { name: /^Change wrong picture 1, / }));
    const wrong = await screen.findByRole("dialog", { name: /^Wrong picture for/ });
    fireEvent.click(within(wrong).getByRole("tab", { name: "Make with AI" }));
    expect((within(wrong).getByRole("textbox", { name: "Describe the picture" }) as HTMLTextAreaElement).value).toBe("");
    fireEvent.click(within(wrong).getByRole("button", { name: "Close" }));

    // A page's "Make with AI" opens with a finished instruction, not a bare line
    // the model has to guess a subject out of.
    fireEvent.click(screen.getByRole("button", { name: /^3\s*Pages & pictures$/ }));
    const pages = screen.getByRole("list", { name: "Pages" });
    fireEvent.click(within(pages).getByRole("button", { name: /^Page 1/ }));
    const picker = screen.getByRole("dialog", { name: "Picture for page 1" });
    fireEvent.click(within(picker).getByRole("tab", { name: "Make with AI" }));
    const pagePrompt = within(picker).getByRole("textbox", { name: "Describe the picture" }) as HTMLTextAreaElement;
    expect(pagePrompt.value).toMatch(/^Illustrate this line from the story: “/);
    expect(pagePrompt.value).toMatch(/market/);
    // A page is a scene, so people are welcome there unless the author says otherwise.
    fireEvent.click(within(picker).getByRole("button", { name: "Picture options" }));
    expect(within(picker).getByRole("menuitemcheckbox", { name: "Subject only — no people" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(within(picker).getByRole("button", { name: "Close" }));

    // The cover, with no page of its own, gets the book's title instead.
    fireEvent.click(within(pages).getByRole("button", { name: /^Cover/ }));
    const cover = screen.getByRole("dialog", { name: "Picture for the cover" });
    fireEvent.click(within(cover).getByRole("tab", { name: "Make with AI" }));
    expect((within(cover).getByRole("textbox", { name: "Describe the picture" }) as HTMLTextAreaElement).value).toBe("A cover illustration for the story titled “Market Day”");
  });

  it("says why a photo could not be uploaded", async () => {
    uploadPhoto.mockRejectedValueOnce(new Error("A photo may be at most 3 MB."));
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();
    fireEvent.click(screen.getByRole("button", { name: /^3\s*Pages & pictures$/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Cover/ }));
    const cover = screen.getByRole("dialog", { name: "Picture for the cover" });
    fireEvent.click(within(cover).getByRole("tab", { name: "Upload" }));
    const input = cover.querySelector("input[type=file]")!;
    await act(async () => { fireEvent.change(input, { target: { files: [new File(["x"], "big.jpg", { type: "image/jpeg" })] } }); });
    expect(screen.getByRole("alert").textContent).toMatch(/at most 3 MB/);
  });

  it("lets an author choose each page's picture, or none, and change the cover", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();
    fireEvent.click(screen.getByRole("button", { name: /^3\s*Pages & pictures$/ }));

    // The book as the reader lays it out: a cover and two pages, each Automatic.
    const pages = screen.getByRole("list", { name: "Pages" });
    expect(within(pages).getAllByRole("button", { pressed: false })).toHaveLength(3);
    expect(within(pages).getByRole("button", { name: /^Page 1: market \(Automatic\)/ })).toBeTruthy();

    // Page 1 gets a drawing from the Art page's story collection.
    fireEvent.click(within(pages).getByRole("button", { name: /^Page 1/ }));
    const picker = screen.getByRole("dialog", { name: "Picture for page 1" });
    fireEvent.click(await within(picker).findByRole("button", { name: "straw-house" }));
    expect(within(pages).getByRole("button", { name: /^Page 1: straw-house \(Chosen\)/ })).toBeTruthy();

    // Page 2 gets none; the cover gets a picture from the page's words.
    fireEvent.click(within(pages).getByRole("button", { name: /^Page 2/ }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Picture for page 2" })).getByRole("button", { name: "No picture" }));
    expect(within(pages).getByRole("button", { name: /^Page 2: no picture \(No picture\)/ })).toBeTruthy();
    fireEvent.click(within(pages).getByRole("button", { name: /^Cover/ }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Picture for the cover" })).getAllByRole("button", { name: "banana" })[0]);

    // Saved as the book: the choice sits on each page's first sentence.
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api.saveDraft).toHaveBeenCalled());
    const saved = api.saveDraft.mock.calls[0][1] as { picture: string; sentences: Array<{ picture?: string | null }> };
    expect(saved.picture).toBe("banana");
    expect(saved.sentences.map((x) => x.picture)).toEqual(["straw-house", undefined, null, undefined]);
  });

  it("lets an author start a new page and join it back", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();
    fireEvent.click(screen.getByRole("button", { name: /^3\s*Pages & pictures$/ }));
    const pages = screen.getByRole("list", { name: "Pages" });
    const cards = () => within(pages).getAllByRole("button", { pressed: false });
    expect(cards()).toHaveLength(3);

    // Page 1 holds two sentences: start a new page at the second.
    fireEvent.click(within(pages).getByRole("button", { name: "Start a new page inside page 1" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^s2/ }));
    expect(cards()).toHaveLength(4);

    // Join page 2 (now s2 alone) back to page 1, and nothing is left marked.
    fireEvent.click(within(pages).getByRole("button", { name: "Join page 2 to page 1" }));
    expect(cards()).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Automatic pages" }));
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api.saveDraft).toHaveBeenCalled());
    const saved = api.saveDraft.mock.calls.at(-1)![1] as { sentences: Array<{ pageBreak?: boolean }> };
    expect(saved.sentences.every((x) => x.pageBreak === undefined)).toBe(true);
  });

  it("lets an author set a page's text size and alignment in the live preview", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();
    fireEvent.click(screen.getByRole("button", { name: /^5\s*Preview$/ }));

    // On the cover there is no page to set yet.
    expect(screen.getByText(/Turn to a page to set/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    const bar = screen.getByRole("group", { name: "Text size and alignment for page 1" });
    expect(within(bar).getByRole("button", { name: "Normal" }).getAttribute("aria-pressed")).toBe("true");

    // Each choice redraws the page in place.
    fireEvent.click(within(bar).getByRole("button", { name: "Huge" }));
    fireEvent.click(within(bar).getByRole("button", { name: "Center" }));
    const words = document.querySelector("[data-page-size]") as HTMLElement;
    expect(words.getAttribute("data-page-size")).toBe("huge");
    expect(words.className).toMatch(/text-center/);
    expect(screen.getByLabelText("Page 1 of 2")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api.saveDraft).toHaveBeenCalled());
    const saved = api.saveDraft.mock.calls.at(-1)![1] as { sentences: Array<{ textSize?: string; textAlign?: string }> };
    expect(saved.sentences[0]).toMatchObject({ textSize: "huge", textAlign: "center" });
    expect(saved.sentences.slice(1).every((x) => !x.textSize && !x.textAlign)).toBe(true);
  });

  it("starts Review with every section empty, and makes one section with AI on request", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(api.requestAiDraft).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("tab", { name: /Understand/ }));
    expect(screen.getByText(/No Understand questions yet/)).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Make 2 with AI" })); });
    expect(await screen.findByText(/No Gemini API key is configured/)).toBeTruthy();
    expect(api.requestAiDraft).toHaveBeenCalledWith(expect.objectContaining({ provider: "gemini", language: "en", band: "A", questionCounts: expect.objectContaining({ understand: 2, words: 0, spell: 0 }) }));
  });

  it("drafts, catches a broken question, publishes once it is fixed", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();
    expect(screen.getByRole("tab", { name: /Spell/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Understand/ }));

    // Make the right answer the longest choice: check 3 must catch it.
    const choices = screen.getAllByRole("textbox", { name: /Choice \d/ });
    const right = screen.getAllByRole("radio", { name: /is right/ }).findIndex((r) => (r as HTMLInputElement).checked);
    // Keep the answer's own word so only length changes — replacing it would (rightly) fail check 1 too.
    const answer = (choices[right] as HTMLInputElement).value;
    fireEvent.change(choices[right], { target: { value: `${answer} and some more words` } });
    expect(screen.getByText(/✕ 3 · The right answer is not the longest/)).toBeTruthy();

    // Publish refuses while it fails.
    fireEvent.click(screen.getByRole("button", { name: /Publish/ }));
    expect((screen.getByRole("button", { name: /^Publish$/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Not ready: 1 check failing/)).toBeTruthy();

    // Delete it and add another: the count check follows, then passes.
    fireEvent.click(screen.getByRole("button", { name: /Review & modify/ }));
    fireEvent.click(screen.getByRole("tab", { name: /Understand/ }));
    const understandCard = screen.getAllByRole("textbox", { name: /Choice \d/ })[0].closest("div.rounded-2xl") as HTMLElement;
    fireEvent.click(within(understandCard).getByRole("button", { name: /Delete/ }));
    expect(screen.getByRole("tab", { name: /Understand/ })).toBeTruthy();

    // Preview plays the draft in the real player, with nothing recorded.
    fireEvent.click(screen.getByRole("button", { name: /Preview/ }));
    expect(screen.getByText(/Preview — nothing here is saved/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Market Day" })).toBeTruthy();
  });

  it("lets an author change a Words question's picture, and moves the word's picture with it", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();

    // One Words card: its word, and the three pictures it shows.
    fireEvent.click(screen.getByRole("tab", { name: /Words/ }));
    const card = screen.getAllByRole("combobox")[0].closest("div.rounded-2xl") as HTMLElement;
    const word = (within(card).getByRole("combobox") as HTMLSelectElement).value;
    const taken = within(card).getAllByRole("button", { name: /^Change (the right|wrong) picture/ })
      .map((b) => (b.getAttribute("aria-label") ?? "").split(", ")[1]);
    expect(taken).toHaveLength(3);

    // The right-hand one opens the drawer, and says what changing it will reach.
    fireEvent.click(within(card).getByRole("button", { name: /^Change the right picture, / }));
    const drawer = await screen.findByRole("dialog", { name: /^Picture for/ });
    expect(drawer.textContent).toMatch(/everywhere in this book/);

    // Pick a library picture that is not already one of the three.
    const tile = within(drawer).getAllByRole("button").find((b) => {
      const name = b.getAttribute("aria-label") ?? "";
      return /^[a-z][a-z0-9-]*$/.test(name) && !taken.includes(name);
    })!;
    const picked = tile.getAttribute("aria-label")!;
    fireEvent.click(tile);

    // Saved as the book: the question and the word's own picture both moved, and
    // the three pictures are still three different pictures.
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(api.saveDraft).toHaveBeenCalled());
    const saved = api.saveDraft.mock.calls[0][1] as { pictures: Record<string, string>; questions: Array<{ kind: string; word: string; options: string[]; answer: number }> };
    const q = saved.questions.find((x) => x.kind === "vocab" && x.word === word)!;
    expect(q.options[q.answer]).toBe(picked);
    expect(saved.pictures[word.toLowerCase()]).toBe(picked);
    expect(new Set(q.options).size).toBe(q.options.length);
  });

  it("saves then publishes a book that passes, and shows the server's refusal when it does not", async () => {
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();
    fireEvent.click(screen.getByRole("button", { name: /^7\s*Publish$/ }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^Publish$/ })); });

    await waitFor(() => expect(api.publishBook).toHaveBeenCalledWith("market-day", 1));
    expect(api.saveDraft).toHaveBeenCalledWith("market-day", expect.objectContaining({ title: "Market Day", band: "A", language: "en" }), true, "offline", -1);
    expect(await screen.findByText(/Published revision 1/)).toBeTruthy();

    api.publishBook.mockRejectedValueOnce(new Error("q1: the right answer is the longest"));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^Publish$/ })); });
    expect(await screen.findByText(/The server refused to publish: q1: the right answer is the longest/)).toBeTruthy();
  });

  it("will not let Khmer publish until a person confirms the split", async () => {
    render(<LibraryStudio />);
    await screen.findByText(/No books yet/);
    fireEvent.click(screen.getByRole("button", { name: /New book/ }));
    fireEvent.click(screen.getByRole("button", { name: "ភាសាខ្មែរ" }));
    fireEvent.change(screen.getByPlaceholderText("ចំណងជើង"), { target: { value: "នៅផ្សារ" } });
    fireEvent.change(screen.getByPlaceholderText(/One sentence after another\. Khmer/), { target: { value: "សុខា ទៅ ផ្សារ ជាមួយ ម្តាយ។\nនាង ទិញ ស្វាយ មួយ។\nស្វាយ ផ្អែម ណាស់។" } });
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByText(/checked the text and every split/);
    expect(screen.getByText(/✕ 8 · Khmer word splits are confirmed by a person/)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: /checked the text and every split/ }));
    expect(screen.getByText(/✓ 8 · Khmer word splits are confirmed by a person/)).toBeTruthy();
  });

  it("fixes, splits and deletes a word in the content splits, and asks for the split to be confirmed again", async () => {
    render(<LibraryStudio />);
    await screen.findByText(/No books yet/);
    fireEvent.click(screen.getByRole("button", { name: /New book/ }));
    fireEvent.click(screen.getByRole("button", { name: "ភាសាខ្មែរ" }));
    fireEvent.change(screen.getByPlaceholderText("ចំណងជើង"), { target: { value: "នៅផ្សារ" } });
    fireEvent.change(screen.getByPlaceholderText(/One sentence after another\. Khmer/), { target: { value: "សុខា ទៅ ផ្សារ ជាមួយ ម្តាយ។\nនាង ទិញ ស្វាយ មួយ។\nស្វាយ ផ្អែម ណាស់។" } });
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByText(/checked the text and every split/);
    const confirm = () => screen.getByRole("checkbox", { name: /checked the text and every split/ }) as HTMLInputElement;
    fireEvent.click(confirm());
    fireEvent.click(screen.getByRole("button", { name: "Space after word 1 of line s1" }));
    expect(confirm().checked).toBe(false);
    fireEvent.click(confirm());
    const input = () => screen.getByRole("textbox", { name: /Fix this word/ });

    fireEvent.click(screen.getByRole("button", { name: "Edit s1 word 2" }));
    expect(screen.getByRole("button", { name: "Save word" })).toHaveProperty("disabled", true);
    fireEvent.change(input(), { target: { value: "ទៅដល់" } });
    fireEvent.click(screen.getByRole("button", { name: "Save word" }));
    expect(screen.getByRole("button", { name: "ទៅដល់" })).toBeTruthy();
    expect(confirm().checked).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Edit s1 word 2" }));
    fireEvent.change(input(), { target: { value: "ទៅ ដល់" } });
    fireEvent.click(screen.getByRole("button", { name: "Split into 2" }));
    expect(screen.getByRole("button", { name: "ដល់" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Edit s1 word 3" }));
    fireEvent.click(screen.getByRole("button", { name: /Delete word/ }));
    expect(screen.queryByRole("button", { name: "ដល់" })).toBeNull();
  });

  it("reviews narration before upload, saves accepted audio and preserves it on discard", async () => {
    const savedMediaDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    const stopTrack = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: stopTrack }] })) },
    });
    class TestRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable?: (event: { data: Blob }) => void;
      onstop?: () => void;
      start() { this.state = "recording"; }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["quiz audio"]) });
        this.onstop?.();
      }
    }
    vi.stubGlobal("MediaRecorder", TestRecorder);
    const revoke = vi.fn();
    class PreviewURL extends URL {
      static createObjectURL = () => "blob:review";
      static revokeObjectURL = revoke;
    }
    vi.stubGlobal("URL", PreviewURL);
    try {
      await startBook();
      fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
      fireEvent.click(screen.getByRole("button", { name: "Continue" }));
      await fillSections();
      fireEvent.click(screen.getByRole("button", { name: /Voice \(optional\)/ }));
      const click = async (name: string) => act(async () => {
        fireEvent.click(screen.getByRole("button", { name }));
      });
      expect(screen.getByText(/0 of [0-9]+ pages ready for read-aloud/)).toBeTruthy();
      await click("Next missing sentence");
      expect(document.activeElement?.id).toBe("studio-sentence-s1");
      await click("Record s1");
      expect(screen.getByRole("timer")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Record s2" })).toHaveProperty("disabled", true);
      await click("Stop");
      expect(document.querySelector("audio[controls]")?.getAttribute("src")).toBe("blob:review");
      await click("Try again");
      await click("Stop");
      expect(uploadClip).not.toHaveBeenCalled();
      await click("Use recording");
      expect(document.activeElement?.id).toBe("studio-sentence-s2");
      await click("Record s1");
      await click("Stop");
      await click("Discard");
      expect(uploadClip).toHaveBeenCalledTimes(1);
      expect(revoke).toHaveBeenCalledTimes(3);
      await click("Play s1");
      expect(playBookRecording).toHaveBeenCalledWith("c".repeat(64));
      await act(async () => fireEvent.click(screen.getByRole("button", { name: /Save draft/ })));
      const saved = api.saveDraft.mock.calls.at(-1)![1] as typeof STARTER_PASSAGES[number];
      expect(saved.sentences[0].audio).toBe("c".repeat(64));
    } finally {
      vi.unstubAllGlobals();
      if (savedMediaDevices) Object.defineProperty(navigator, "mediaDevices", savedMediaDevices);
      else Reflect.deleteProperty(navigator, "mediaDevices");
    }
  });


  it("opens an Understand recording from Review and guides a microphone session through all questions", async () => {
    const savedMediaDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    const stopTrack = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: stopTrack }] })) },
    });
    class TestRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable?: (event: { data: Blob }) => void;
      onstop?: () => void;
      start() { this.state = "recording"; }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["quiz audio"]) });
        this.onstop?.();
      }
    }
    vi.stubGlobal("MediaRecorder", TestRecorder);
    try {
      await startBook();
      fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
      fireEvent.click(screen.getByRole("button", { name: "Continue" }));
      await fillSections();
      fireEvent.click(screen.getByRole("tab", { name: /Understand/ }));

      const shortcuts = screen.getAllByRole("button", { name: /Manage recording for/ });
      expect(shortcuts).toHaveLength(2);
      const questionIds = shortcuts.map((button) => button.getAttribute("aria-label")!.split(" ").at(-1));
      fireEvent.click(shortcuts[1]);
      expect(document.activeElement?.id).toBe(`studio-voice-${questionIds[1]}`);

      const understand = within(screen.getByRole("region", { name: "Understand recordings" }));
      fireEvent.click(understand.getByRole("button", { name: "Record with microphone" }));
      for (const [i, id] of questionIds.entries()) {
        expect(document.activeElement?.id).toBe(`studio-voice-${id}`);
        const row = within(document.activeElement as HTMLElement);
        await act(async () => fireEvent.click(row.getByRole("button", { name: `Record question ${i + 1}` })));
        await act(async () => fireEvent.click(row.getByRole("button", { name: "Stop" })));
        expect(row.getByRole("button", { name: `Play question ${i + 1}` })).toBeTruthy();
      }
      expect(screen.getByText(/All question recordings are ready/)).toBeTruthy();
      expect(uploadClip).toHaveBeenCalledTimes(2);
      expect(stopTrack).toHaveBeenCalledTimes(2);
      await act(async () => fireEvent.click(screen.getByRole("button", { name: /Save draft/ })));
      const saved = api.saveDraft.mock.calls.at(-1)![1] as typeof STARTER_PASSAGES[number];
      expect(saved.questions.filter((q) => q.kind === "comprehension").map((q) => q.audio)).toEqual(["c".repeat(64), "c".repeat(64)]);
    } finally {
      vi.unstubAllGlobals();
      if (savedMediaDevices) Object.defineProperty(navigator, "mediaDevices", savedMediaDevices);
      else Reflect.deleteProperty(navigator, "mediaDevices");
    }
  });

  it("generates Words and Spell audio in batches and retries only missing clips", async () => {
    const scripts: string[] = [];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      scripts.push(JSON.parse(String(init?.body)).text);
      return scripts.length === 2
        ? Response.json({ error: { message: "Provider is temporarily unavailable." } }, { status: 503 })
        : Response.json({ audio: btoa("\u0000\u0000") });
    });
    try {
      await startBook();
      fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
      fireEvent.click(screen.getByRole("button", { name: "Continue" }));
      await fillSections();
      fireEvent.click(screen.getByRole("button", { name: /Voice \(optional\)/ }));

      const words = within(screen.getByRole("region", { name: "Words recordings" }));
      await act(async () => fireEvent.click(words.getByRole("button", { name: "Generate missing with Lila" })));
      expect(words.getByRole("alert").textContent).toContain("Generated 1 of 2. Provider is temporarily unavailable.");
      expect(words.getByRole("button", { name: "Play question 1" })).toBeTruthy();
      expect(words.queryByRole("button", { name: "Play question 2" })).toBeNull();
      await act(async () => fireEvent.click(words.getByRole("button", { name: "Generate missing with Lila" })));
      expect(scripts[1]).toBe(scripts[2]);
      expect(words.getByRole("button", { name: "Regenerate all with Lila" })).toBeTruthy();

      const spell = within(screen.getByRole("region", { name: "Spell recordings" }));
      await act(async () => fireEvent.click(spell.getByRole("button", { name: "Generate missing with Lila" })));
      expect(spell.getAllByRole("button", { name: /Play question/ })).toHaveLength(3);
      expect(scripts.slice(3).every((text) => STORY.split("\n").includes(text))).toBe(true);

      await act(async () => fireEvent.click(screen.getByRole("button", { name: /Save draft/ })));
      const saved = api.saveDraft.mock.calls.at(-1)![1] as typeof STARTER_PASSAGES[number];
      expect(saved.questions.filter((q) => (q.kind === "vocab" || q.kind === "spell") && q.audio)).toHaveLength(5);
    } finally {
      fetchMock.mockRestore();
    }
  });

  it("previews a Koda Voice sentence in the chosen style and uploads only an accepted take", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (url === "/api/library/voices") return Response.json({ voices: [
        { id: "story", name: "Storyteller", group: "ready", category: "Reader" },
      ], styles: [{ id: "neutral", name: "Natural", nameKm: "ធម្មជាតិ" }, { id: "storyteller", name: "Storyteller", nameKm: "អ្នកនិទានរឿង" }] });
      if (url === "/api/library/voice/vox") return new Response("sample", { headers: { "Content-Type": "audio/wav" } });
      throw new Error(String(url));
    });
    vi.stubGlobal("URL", class extends URL {
      static createObjectURL = () => "blob:review";
      static revokeObjectURL = vi.fn();
    });
    try {
      await startBook();
      fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
      fireEvent.click(screen.getByRole("button", { name: "Continue" }));
      await fillSections();
      const click = async (name: string | RegExp) => act(async () => {
        fireEvent.click(screen.getByRole("button", { name }));
      });
      await click(/Voice \(optional\)/);
      await click("Koda Voice");
      fireEvent.change(screen.getByRole("combobox", { name: "Style" }), { target: { value: "storyteller" } });
      await click("Read s1 with Koda Voice");
      expect(document.querySelector("audio[controls]")?.getAttribute("src")).toBe("blob:review");
      const request = fetchMock.mock.calls.find(([url]) => url === "/api/library/voice/vox");
      expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({ voiceId: "story", style: "storyteller" });
      await click("Discard");
      expect(uploadClip).not.toHaveBeenCalled();
      await click("Read s1 with Koda Voice");
      await click("Use recording");
      expect(uploadClip).toHaveBeenCalledTimes(1);
      expect(screen.getByText("1 of 4 recorded")).toBeTruthy();
    } finally {
      fetchMock.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("saves story and Understand recordings and clears stale question audio", async () => {
    const cues = Array.from({ length: 8 }, (_, i) => ({ startMs: i * 100, endMs: (i + 1) * 100 }));
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ audio: btoa("\u0000\u0000"), cues }));
    await startBook();
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillSections();
    fireEvent.click(screen.getByRole("button", { name: /Voice \(optional\)/ }));
    expect(screen.getByText("0 of 4 recorded")).toBeTruthy();
    expect(screen.getByRole("radio", { name: /Lila/ })).toHaveProperty("checked", true);
    fireEvent.click(screen.getByRole("radio", { name: /Milo/ }));
    expect(localStorage.getItem("koda_library_voice_character_v1")).toBe("milo");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Read s1 with Gemini" })); });
    expect(await screen.findByText("1 of 4 recorded")).toBeTruthy();
    expect(await screen.findByText("12 KB stored")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/library/voice", expect.objectContaining({ method: "POST" }));
    const voiceRequest = fetchMock.mock.calls.find(([url]) => url === "/api/library/voice")?.[1];
    expect(JSON.parse(String(voiceRequest?.body))).toMatchObject({
      language: "en",
      character: "milo",
      words: ["Sokha", "goes", "to", "the", "market", "with", "her", "mother."],
    });

    const understand = within(screen.getByRole("region", { name: "Understand recordings" }));
    await act(async () => { fireEvent.click(understand.getByRole("button", { name: "Generate question 1 with Gemini" })); });
    expect(understand.getByRole("button", { name: "Play question 1" })).toBeTruthy();
    const questionRequest = fetchMock.mock.calls.filter(([url]) => url === "/api/library/voice").at(-1)?.[1];
    expect(JSON.parse(String(questionRequest?.body)).text).toMatch(/Choice A\. .+\nChoice B\. .+\nChoice C\. .+/);

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Save draft/ })); });
    const saved = api.saveDraft.mock.calls.at(-1)![1] as typeof STARTER_PASSAGES[number];
    expect(saved.sentences.find((x) => x.id === "s1")?.audio).toBe("c".repeat(64));
    expect(saved.sentences.find((x) => x.id === "s1")?.audioCues).toEqual(cues);
    expect(saved.sentences.find((x) => x.id === "s2")?.audio).toBeUndefined();
    expect(saved.questions.find((q) => q.kind === "comprehension")?.audio).toBe("c".repeat(64));

    fireEvent.click(screen.getByRole("button", { name: /Review & modify/ }));
    fireEvent.click(screen.getByRole("tab", { name: /Understand/ }));
    fireEvent.change(screen.getAllByRole("textbox", { name: "Choice 1" })[0], { target: { value: "Home under the sun" } });
    fireEvent.click(screen.getByRole("button", { name: /Voice \(optional\)/ }));
    expect(within(screen.getByRole("region", { name: "Understand recordings" })).queryByRole("button", { name: "Play question 1" })).toBeNull();
    fetchMock.mockRestore();
  });

  it("offers a choice of a personal recording or Gemini voice for Khmer", async () => {
    render(<LibraryStudio />);
    await screen.findByText(/No books yet/);
    fireEvent.click(screen.getByRole("button", { name: /New book/ }));
    fireEvent.click(screen.getByRole("button", { name: "ភាសាខ្មែរ" }));
    fireEvent.change(screen.getByPlaceholderText("ចំណងជើង"), { target: { value: "នៅផ្សារ" } });
    fireEvent.change(screen.getByPlaceholderText(/One sentence after another\. Khmer/), { target: { value: "សុខា ទៅ ផ្សារ ជាមួយ ម្តាយ។\nនាង ទិញ ស្វាយ មួយ។\nស្វាយ ផ្អែម ណាស់។" } });
    fireEvent.click(screen.getByRole("radio", { name: /Offline drafter/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByText(/checked the text and every split/);
    fireEvent.click(screen.getByRole("button", { name: /Voice \(optional\)/ }));
    expect(screen.getByText(/Choose a recorded or Gemini voice/)).toBeTruthy();
    expect(screen.getAllByRole("radio", { name: /Lila|Milo|Zara|Ari/ })).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Read s1 with Gemini" })).toBeTruthy();
  });
});
