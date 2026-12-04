import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { WhatsNew } from "./WhatsNew";
import type { NewItem } from "../lib/whatsNew";

const feed = vi.hoisted(() => ({ items: [] as NewItem[] }));
vi.mock("../lib/whatsNew", async (original) => ({ ...(await original<typeof import("../lib/whatsNew")>()), useWhatsNew: () => feed.items }));
vi.mock("../library/photos", async (original) => ({
  ...(await original<typeof import("../library/photos")>()),
  knownPhotoUrl: (key: string) => `blob:${key}`,
  photoUrl: async (key: string) => `blob:${key}`,
}));

it("shows the cover of each new book, including books in the compact rows", () => {
  const now = Date.now();
  feed.items = [
    { kind: "book", id: "lead", title: "The Library Book with Two Endings", picture: "photo-" + "a".repeat(64), publishedAt: now },
    { kind: "book", id: "row", title: "The Footprints Behind the Curtain", picture: "photo-" + "b".repeat(64), publishedAt: now - 1 },
    { kind: "book", id: "fallback", title: "A Book Without a Cover", publishedAt: now - 2 },
  ];
  const onOpenBook = vi.fn();
  const { container } = render(<WhatsNew who="cover-review" age={8} skills={new Map()} onOpenSkill={() => {}} onOpenBook={onOpenBook} />);
  const rows = within(screen.getByRole("list"));
  const illustrated = rows.getByRole("button", { name: /The Footprints Behind the Curtain/ });
  expect(container.querySelector(`img[src="blob:${feed.items[0].picture}"]`)).toBeTruthy();
  expect(illustrated.querySelector("img")?.getAttribute("src")).toBe(`blob:${feed.items[1].picture}`);
  const fallback = rows.getByRole("button", { name: /A Book Without a Cover/ });
  expect(fallback.querySelector("img")).toBeNull();
  expect(fallback.querySelector("svg.lucide-book-open")).toBeTruthy();
  fireEvent.click(illustrated);
  expect(onOpenBook).toHaveBeenCalledWith("row");
});
