import { beforeEach, describe, expect, it, vi } from "vitest";

const recorded: unknown[][] = [];
vi.mock("../../lib/sync/engine", () => ({ SyncEngine: { recordDoc: (...a: unknown[]) => void recorded.push(a) } }));

import { storageKeyFor } from "../../lib/sync/kinds";
import { DEFAULT_HOME_LAYOUT } from "./homeFurniture";
import { loadHomeLayout, ownedPieces, saveHomeLayout, storedPieces } from "./homeLayout";

const own = vi.hoisted(() => ({ pieces: [] as string[] }));
vi.mock("../../lib/shop", () => ({ ownedFurniture: () => own.pieces }));

beforeEach(() => {
  localStorage.clear();
  recorded.length = 0;
  own.pieces = [];
});

describe("a child's room layout", () => {
  it("is saved as their synced record, so it follows them to another phone", () => {
    const moved = { ...DEFAULT_HOME_LAYOUT, corner: "plant", frontRight: "chest" };
    saveHomeLayout("l_mia", moved);
    expect(recorded).toEqual([["roomLayout", "l_mia", { rooms: { home: moved } }, { learnerId: "l_mia" }]]);
    // What another phone pulled is what this one shows.
    localStorage.clear();
    localStorage.setItem(storageKeyFor("roomLayout", "l_mia")!, JSON.stringify({ rooms: { home: moved } }));
    expect(loadHomeLayout("l_mia")).toEqual(moved);
  });

  it("carries over a room kept only on this device before syncing", () => {
    const old = { ...DEFAULT_HOME_LAYOUT, corner: "plant", frontRight: "chest" };
    localStorage.setItem("koda.home.layout.v1.l_old", JSON.stringify(old));
    expect(loadHomeLayout("l_old")).toEqual(old);
  });

  it("puts a bought piece in the toy box, and never shows a piece the child does not own", () => {
    own.pieces = ["bed:khmer"];
    expect(ownedPieces("l_mia")).toContain("bed:khmer");
    expect(storedPieces(DEFAULT_HOME_LAYOUT, "l_mia")).toEqual(["bed:khmer"]);
    own.pieces = [];
    localStorage.setItem(storageKeyFor("roomLayout", "l_mia")!, JSON.stringify({ rooms: { home: { ...DEFAULT_HOME_LAYOUT, leftFront: "bed:khmer" } } }));
    expect(loadHomeLayout("l_mia").leftFront).toBe("bed");
  });
});

describe("trying a piece in the room", () => {
  it("goes into an empty place that fits, so the room gains a piece; nothing changes if it is in the room already", async () => {
    const { tryPlace } = await import("./homeLayout");
    const tried = tryPlace(DEFAULT_HOME_LAYOUT, "bed:khmer")!;
    expect(tried.leftFront).toBe("bed");
    expect(Object.keys(tried).find((slot) => tried[slot] === "bed:khmer")).toBeDefined();
    expect(Object.keys(tried).length).toBe(Object.keys(DEFAULT_HOME_LAYOUT).length + 1);
    expect(tryPlace(tried, "bed:khmer")).toEqual(tried);
    const wardrobe = tryPlace(DEFAULT_HOME_LAYOUT, "wardrobe:space")!;
    expect(wardrobe.leftBack).toBe("wardrobe");
    expect(Object.values(wardrobe)).toContain("wardrobe:space");
  });

  it("swaps it for the same kind of piece when no empty place fits", async () => {
    const { tryPlace } = await import("./homeLayout");
    const { HOME_SLOTS, HOME_PIECE_BY_ID } = await import("./homeFurniture");
    let room = DEFAULT_HOME_LAYOUT;
    /* Fill every free place a bed fits with beds. */
    for (const style of ["khmer", "space"]) room = tryPlace(room, `bed:${style}`) ?? room;
    const bedPlaces = HOME_SLOTS.filter((s) => s.turns.bed !== undefined).map((s) => s.id);
    expect(bedPlaces.every((id) => HOME_PIECE_BY_ID.get(room[id])?.role === "bed")).toBe(true);
    const plantFirst = tryPlace(DEFAULT_HOME_LAYOUT, "plant:space")!;
    expect(plantFirst.frontRight).toBe("plant");
    expect(Object.values(plantFirst)).toContain("plant:space");
  });
});
