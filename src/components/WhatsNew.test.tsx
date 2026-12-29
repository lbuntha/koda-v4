import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { WhatsNew } from "./WhatsNew";
import type { SkillCatalogEntry } from "../lib/skillCatalog";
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

it("tells only children of its age about a one-grade course, with the grade in its name", () => {
  const skill = (id: string, name: string, grade?: number) => [id, { id, name, grade, tagline: "", category: "science" } as unknown as SkillCatalogEntry] as const;
  const skills = new Map([skill("k", "World Explorers", 0), skill("any", "Addition")]);
  feed.items = [
    { kind: "skill", id: "k", title: "World Explorers", ages: [5, 6], publishedAt: Date.now() },
    { kind: "skill", id: "any", title: "Addition", ages: [5, 6], publishedAt: Date.now() - 1 },
  ];
  const show = (who: string, age: number) => render(<WhatsNew who={who} age={age} skills={skills} onOpenSkill={() => {}} />).container.textContent;
  expect(show("five", 5)).toContain("World Explorers · Kindergarten");
  const nine = show("nine", 9);
  expect(nine).not.toContain("World Explorers");
  expect(nine).toContain("Addition");
});
