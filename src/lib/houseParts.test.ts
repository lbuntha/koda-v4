import { readFileSync } from "node:fs";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HOUSE_PARTS, HOUSE_ROOM_IDS, builtRooms, missingFor } from "./houseParts";
import { SHOP_DEFAULTS, useShopItems } from "./shop";

describe("the rooms of a house", () => {
  it("starts with the bedroom and stands in building order", () => {
    expect(builtRooms(new Set())).toEqual(["bedroom"]);
    expect(builtRooms(new Set(["house-study", "house-living"]))).toEqual(["bedroom", "living", "study"]);
  });
  it("never shows a room hanging in the air", () => {
    expect(builtRooms(new Set(["house-studio", "house-guest"]))).toEqual(["bedroom"]);
    expect(missingFor("study", ["bedroom"])).toBe("living");
    expect(missingFor("bath", ["bedroom", "living"])).toBeNull();
  });
  it("is the server's list too: same prices, same order", () => {
    const py = readFileSync("server/app/services/shop.py", "utf8");
    for (const id of HOUSE_ROOM_IDS) if (id !== "bedroom") {
      const line = py.match(new RegExp(`"${id}": \\((\\d+), \\(([^)]*)\\)\\)`));
      expect(line, id).not.toBeNull();
      expect(Number(line![1])).toBe(HOUSE_PARTS[id].price);
      expect(line![2].match(/\w+/g)?.filter((n) => n !== "bedroom") ?? []).toEqual(HOUSE_PARTS[id].needs.filter((n) => n !== "bedroom"));
    }
  });
  it("is built at the house, never on a shop shelf", () => {
    expect(SHOP_DEFAULTS.items.some((it) => it.kind === "house")).toBe(true);
    expect(renderHook(() => useShopItems()).result.current.some((it) => it.kind === "house")).toBe(false);
  });
});
