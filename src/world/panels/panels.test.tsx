import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CoinLedger } from "../../lib/coinLedger";
import { CoinsAPI } from "../../lib/coins";
import { ShopAPI, buyItem, wornItem } from "../../lib/shop";
import { shopServer } from "../../lib/shopTestServer";
import { WardrobePanel } from "./WardrobePanel";
import { ShelfPanel } from "./ShelfPanel";
import { CharactersPanel } from "./CharactersPanel";

vi.mock("../../lib/sync/session", async (orig) => ({ ...(await orig<object>()), accessToken: async () => "t" }));
vi.mock("../../lib/sync/api", async (orig) => {
  const real = await orig<typeof import("../../lib/sync/api")>();
  const { fakeShopRequest } = await import("../../lib/shopTestServer");
  return { ...real, request: fakeShopRequest(real) };
});

const own = async (item: { id: string; kind: string; price: number; value: string; names?: { en: string } }) => {
  ShopAPI.addItem(item as never);
  expect(await buyItem("mia", ShopAPI.item(item.id)!)).toBeNull();
};

beforeEach(() => {
  shopServer.offline = false;
  localStorage.clear();
  CoinsAPI.reset();
  ShopAPI.reset();
  CoinLedger.earn("mia", { coins: 1000, why: "test" });
});

describe("Wardrobe panel", () => {
  it("sends a child with no clothes to the Market", () => {
    const onShop = vi.fn();
    render(<WardrobePanel onClose={vi.fn()} learner="mia" onShop={onShop} />);
    fireEvent.click(screen.getByRole("button", { name: "Go to the Market" }));
    expect(onShop).toHaveBeenCalled();
  });

  it("lists only the clothes the child owns, and puts them on and takes them off", async () => {
    await own({ id: "mango-cap", kind: "hat", price: 30, value: "#534ab7", names: { en: "Mango cap" } });
    ShopAPI.addItem({ id: "not-mine", kind: "hat", price: 30, value: "#e11d48", names: { en: "Rose cap" } } as never);
    render(<WardrobePanel onClose={vi.fn()} learner="mia" onShop={vi.fn()} />);
    expect(screen.queryByText("Rose cap")).toBeNull();
    const cap = screen.getByRole("button", { name: /Mango cap/ });
    expect(cap.getAttribute("aria-pressed")).toBe("false");
    act(() => fireEvent.click(cap));
    fireEvent.click(screen.getByRole("button", { name: "Wear" }));
    expect(wornItem("mia", "hat")?.id).toBe("mango-cap");
    expect(screen.getByRole("button", { name: /Mango cap/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(wornItem("mia", "hat")).toBeUndefined();
  });
});

describe("Shelf panel", () => {
  it("says the shelf fills up when the child has nothing yet", () => {
    render(<ShelfPanel learner="mia" />);
    expect(screen.getByText(/shelf fills up/)).toBeTruthy();
  });

  it("shows a bought frame and can put it up, but never clothes", async () => {
    const frame = ShopAPI.current().items.find((it) => it.kind === "frame")!;
    expect(await buyItem("mia", frame)).toBeNull();
    await own({ id: "mango-cap", kind: "hat", price: 30, value: "#534ab7", names: { en: "Mango cap" } });
    render(<ShelfPanel learner="mia" />);
    expect(screen.queryByText("Mango cap")).toBeNull();
    act(() => fireEvent.click(screen.getByRole("button", { name: "Use" })));
    expect(wornItem("mia", "frame")?.id).toBe(frame.id);
  });
});

describe("Characters panel", () => {
  it("chooses another Koda", () => {
    const onPick = vi.fn();
    render(<CharactersPanel onPick={onPick} />);
    fireEvent.click(screen.getByRole("radio", { name: /Fox/ }));
    expect(onPick).toHaveBeenCalledWith("fox");
  });
});
