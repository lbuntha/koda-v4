import { describe, expect, it } from "vitest";
import { arrangeTiles, parseDiscovery } from "./discovery";

const tiles = [
  { id: "subject:math", label: "Math", tone: "indigo" },
  { id: "books", label: "Reading", tone: "cyan" },
  { id: "trace", label: "Writing", tone: "pink" },
  { id: "game:word", label: "Word Guess", tone: "pink" },
];
const ids = (list: { id: string }[]) => list.map((tile) => tile.id);

describe("the Discovery page an owner arranged", () => {
  it("drops retired language tiles while keeping the saved order of other tiles", () => {
    const saved = JSON.stringify({ items: [{ id: "trace" }, { id: "course:km" }, { id: "books" }] });
    expect(ids(parseDiscovery(saved).items)).toEqual(["trace", "books"]);
  });

  it("keeps the app's order when nothing is saved", () => {
    expect(ids(arrangeTiles(tiles, { items: [] }, "en"))).toEqual(ids(tiles));
  });

  it("puts placed tiles first, then anything new in the app's order", () => {
    const layout = { items: [{ id: "game:word" }, { id: "books" }] };
    expect(ids(arrangeTiles(tiles, layout, "en"))).toEqual(["game:word", "books", "subject:math", "trace"]);
  });

  it("skips a tile that is gone and drops a hidden one, unless the admin list asks", () => {
    const layout = { items: [{ id: "subject:art" }, { id: "books", hidden: true }] };
    expect(ids(arrangeTiles(tiles, layout, "en"))).toEqual(["subject:math", "trace", "game:word"]);
    expect(ids(arrangeTiles(tiles, layout, "en", { keepHidden: true }))).toContain("books");
  });

  it("renames per language, and re-pictures and re-colours", () => {
    const layout = { items: [{ id: "books", labels: { km: "សៀវភៅ" }, picture: "photo-abc.webp", tone: "emerald" as const }] };
    const [km] = arrangeTiles(tiles, layout, "km");
    expect([km.label, km.customPicture, km.tone]).toEqual(["សៀវភៅ", "photo-abc.webp", "emerald"]);
    expect(arrangeTiles(tiles, layout, "en")[0].label).toBe("Reading");
  });

  it("reads only well-formed items from storage", () => {
    const stored = JSON.stringify({
      items: [{ id: "books" }, { id: "books" }, { id: "nope" }, { id: "trace", tone: "amber", picture: "<svg>", labels: { en: "  " } }],
    });
    expect(parseDiscovery(stored)).toEqual({ items: [{ id: "books" }, { id: "trace" }] });
    expect(parseDiscovery("not json")).toEqual({ items: [] });
  });
});
