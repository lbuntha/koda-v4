import { beforeEach, describe, expect, it, vi } from "vitest";
import { CoinLedger } from "./coinLedger";
import { ShopAPI, type ShopItem } from "./shop";
import { ShopNews, affordable } from "./shopNews";

const item = (id: string, price: number, over: Partial<ShopItem> = {}): ShopItem =>
  ({ id, kind: "avatar", value: id, price, ...over }) as ShopItem;

describe("what the coin chip says about the Shop", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(ShopAPI, "current").mockReturnValue({ ...ShopAPI.current(), enabled: true });
    vi.spyOn(CoinLedger, "balance").mockReturnValue(100);
    vi.spyOn(CoinLedger, "bought").mockImplementation((_l, id) => (id === "owned" ? 1 : 0));
  });

  it("counts pictures in reach that the child does not own", () => {
    const items = [item("cheap", 50), item("dear", 500), item("owned", 10), item("hidden", 10, { hidden: true })];
    expect(affordable("l1", undefined, items).map((it) => it.id)).toEqual(["cheap"]);
  });

  it("leaves streak freezes out: a top-up, not something new", () => {
    expect(affordable("l1", undefined, [item("f", 10, { kind: "freeze" })])).toEqual([]);
  });

  it("says nothing when the Shop is closed", () => {
    vi.spyOn(ShopAPI, "current").mockReturnValue({ ...ShopAPI.current(), enabled: false });
    expect(affordable("l1", undefined, [item("cheap", 50)])).toEqual([]);
  });

  it("remembers what the Shop showed, per child", () => {
    ShopNews.seen("l1", ["cheap"]);
    expect(JSON.parse(localStorage.getItem("koda_shop_seen_v1__l1") ?? "[]")).toEqual(["cheap"]);
    expect(localStorage.getItem("koda_shop_seen_v1__l2")).toBeNull();
  });
});
