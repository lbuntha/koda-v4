import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** A book's pages and pictures, seen and changed together. */

vi.mock("../api", async (original) => ({ ...(await original<typeof import("../api")>()), saveDraft: vi.fn(async (id: string, passage: object) => ({ id, rev: 0, draftVersion: 2, status: "draft", draft: { ...passage, id } })) }));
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

import { PagesStep } from "./PagesStep";
import { Host, marketDraft, rowOf } from "./testBook";
import type { OpenBook } from "./useOpenBook";

let held: OpenBook;
const open = () => render(<Host row={rowOf(marketDraft())} onBook={(b) => { held = b; }}>{(b) => <PagesStep draft={b.draft} onEdit={b.edit} />}</Host>);

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe("pages and pictures", () => {
  it("uploads a photo for a page and places it on the left", async () => {
    open();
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

    const saved = held.draft;
    expect(saved.sentences[2]).toMatchObject({ picture: PHOTO, pictureAt: "left" });
  });

  it("seeds the drawing prompt with the page's own text", async () => {
    open();

    // A page's "Make with AI" opens with a finished instruction, not a bare line
    // the model has to guess a subject out of.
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
    open();
    fireEvent.click(screen.getByRole("button", { name: /^Cover/ }));
    const cover = screen.getByRole("dialog", { name: "Picture for the cover" });
    fireEvent.click(within(cover).getByRole("tab", { name: "Upload" }));
    const input = cover.querySelector("input[type=file]")!;
    await act(async () => { fireEvent.change(input, { target: { files: [new File(["x"], "big.jpg", { type: "image/jpeg" })] } }); });
    expect(screen.getByRole("alert").textContent).toMatch(/at most 3 MB/);
  });

  it("lets an author choose each page's picture, or none, and change the cover", async () => {
    open();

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
    const saved = held.draft;
    expect(saved.picture).toBe("banana");
    expect(saved.sentences.map((x) => x.picture)).toEqual(["straw-house", undefined, null, undefined]);
  });

  it("lets an author start a new page and join it back", async () => {
    open();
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
    const saved = held.draft;
    expect(saved.sentences.every((x) => x.pageBreak === undefined)).toBe(true);
  });

});
