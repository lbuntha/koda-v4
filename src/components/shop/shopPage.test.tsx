import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

const session = { learnerId: "mia", learnerBirthYear: new Date().getFullYear() - 8, avatarSeed: "s" };
const updateAvatar = vi.fn(async (_seed: string) => {});
vi.mock("../../lib/sync", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/sync")>();
  return { ...actual, useSession: () => session, SessionAPI: { ...actual.SessionAPI, updateAvatar: (s: string) => updateAvatar(s) } };
});

vi.mock("../../lib/sync/session", async (orig) => ({ ...(await orig<object>()), accessToken: async () => "t" }));
vi.mock("../../lib/sync/api", async (orig) => {
  const real = await orig<typeof import("../../lib/sync/api")>();
  const { fakeShopRequest } = await import("../../lib/shopTestServer");
  return { ...real, request: fakeShopRequest(real) };
});

import { ShopPage } from "./ShopPage";
import { CoinLedger } from "../../lib/coinLedger";
import { SyncEngine } from "../../lib/sync";
import { applyDoc } from "../../lib/sync/apply";
import { shopServer } from "../../lib/shopTestServer";
import { CoinsAPI } from "../../lib/coins";
import { ShopAPI, freezesHeld, wornItem } from "../../lib/shop";
import { artAvatarSeed } from "../../lib/avatar";

beforeEach(() => {
  localStorage.clear();
  CoinsAPI.reset();
  ShopAPI.reset();
  updateAvatar.mockClear();
  shopServer.offline = false;
  shopServer.lastBuy = null;
});

/** Let the (fake) server answer a confirm. */
const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

const buy = async (id: string) => {
  fireEvent.click(within(screen.getByTestId(`shop-item-${id}`)).getByRole("button"));
  fireEvent.click(screen.getByTestId("shop-confirm"));
  await settle();
};

describe("the shop page", () => {
  it("has a door into the 3D mall, only when there is one", () => {
    const walkIn = vi.fn();
    const { rerender } = render(<ShopPage onWalkIn={walkIn} />);
    fireEvent.click(screen.getByTestId("shop-walk-in"));
    expect(walkIn).toHaveBeenCalled();
    rerender(<ShopPage />);
    expect(screen.queryByTestId("shop-walk-in")).toBeNull();
  });

  it("shows separate wardrobe coin amounts and charges only for the chosen piece", async () => {
    CoinLedger.earn("mia", { coins: 300, why: "test" });
    /* The shipped looks would fill the first row. */
    for (const it of ShopAPI.current().items.filter((x) => x.id.startsWith("look-"))) ShopAPI.updateItem(it.id, { hidden: true });
    ShopAPI.addItem({ id: "city-hat", kind: "hat", value: "#534ab7", price: 175 });
    ShopAPI.addItem({ id: "city-pants", kind: "pants", value: "#383154", price: 25 });
    render(<ShopPage />);
    expect(screen.getByTestId("shop-item-city-hat").textContent).toContain("175");
    expect(screen.getByTestId("shop-item-city-pants").textContent).toContain("25");
    await buy("city-hat");
    expect(CoinLedger.balance("mia")).toBe(125);
    expect(CoinLedger.bought("mia", "city-pants")).toBe(0);
  });

  it("shows the balance and every section, with prices", () => {
    CoinLedger.earn("mia", { coins: 300, why: "test" });
    render(<ShopPage />);
    expect(screen.getByTestId("shop-balance").textContent).toContain("300");
    for (const h of ["Streak freeze", "Avatar frames", "Home banners"]) expect(screen.getByRole("heading", { name: h })).toBeTruthy();
    // Frames show two rows first; the fifth (rainbow) is behind "See more".
    expect(screen.queryByTestId("shop-item-frame-rainbow")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "See more (1)" })[0]);
    expect(within(screen.getByTestId("shop-item-frame-rainbow")).getByRole("button").textContent).toContain("Need 100 more");
  });

  it("buys a frame after a confirm, then wears it from My things", async () => {
    CoinLedger.earn("mia", { coins: 300, why: "test" });
    render(<ShopPage />);
    await buy("frame-rose");
    expect(screen.getByTestId("shop-bought")).toBeTruthy();
    expect(CoinLedger.balance("mia")).toBe(50);
    fireEvent.click(screen.getByRole("button", { name: "Use it now" }));
    expect(wornItem("mia", "frame")?.id).toBe("frame-rose");
    expect(within(screen.getByTestId("shop-item-frame-rose")).getByText("Yours")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /My things/ }));
    fireEvent.click(within(screen.getByTestId("mine-item-frame-rose")).getByRole("button", { name: "Stop using" }));
    expect(wornItem("mia", "frame")).toBeUndefined();
  });

  it("sells streak freezes up to the hold", async () => {
    CoinLedger.earn("mia", { coins: 300, why: "test" });
    render(<ShopPage />);
    await buy("streak-freeze");
    fireEvent.click(screen.getAllByRole("button", { name: "Close" }).at(-1)!);
    await buy("streak-freeze");
    fireEvent.click(screen.getAllByRole("button", { name: "Close" }).at(-1)!);
    expect(freezesHeld("mia")).toBe(2);
    expect(within(screen.getByTestId("shop-item-streak-freeze")).getByRole("button").textContent).toContain("You have enough");
  });

  it("is closed when the owner turns it off", () => {
    ShopAPI.update({ enabled: false });
    render(<ShopPage />);
    expect(screen.getByText("The shop is closed for now.")).toBeTruthy();
  });
});

it("only reports the public shop while browsing the shop tab", () => {
  const onPublicViewChange = vi.fn();
  render(<ShopPage onPublicViewChange={onPublicViewChange} />);
  expect(onPublicViewChange).toHaveBeenLastCalledWith(true);
  fireEvent.click(screen.getByRole("tab", { name: /My things/ }));
  expect(onPublicViewChange).toHaveBeenLastCalledWith(false);
});

describe("a collection in the shop", () => {
  it("shows the collection with how many are collected", async () => {
    CoinLedger.earn("mia", { coins: 300, why: "test" });
    ShopAPI.addCollection({ category: "achievement-critters", kind: "avatar", price: 200, names: { en: "Little critters" } });
    render(<ShopPage />);
    const col = ShopAPI.current().collections[0];
    const section = screen.getByTestId(`shop-collection-${col.id}`);
    expect(within(section).getByRole("heading", { name: "Little critters" })).toBeTruthy();
    expect(within(section).getByText(/^0\/\d+ collected$/)).toBeTruthy();
    const first = within(section).getAllByRole("listitem")[0];
    fireEvent.click(within(first).getByRole("button"));
    fireEvent.click(screen.getByTestId("shop-confirm"));
    await settle();
    expect(CoinLedger.balance("mia")).toBe(100);
    expect(within(screen.getByTestId(`shop-collection-${col.id}`)).getByText(/^1\/\d+ collected$/)).toBeTruthy();
  });
});

describe("an avatar in My things", () => {
  it("says Using only while it is the profile picture", async () => {
    CoinLedger.earn("mia", { coins: 300, why: "test" });
    ShopAPI.addCollection({ category: "achievement-critters", kind: "avatar", price: 200, names: { en: "Little critters" } });
    const view = render(<ShopPage />);
    const col = ShopAPI.current().collections[0];
    const first = within(screen.getByTestId(`shop-collection-${col.id}`)).getAllByRole("listitem")[0];
    fireEvent.click(within(first).getByRole("button"));
    fireEvent.click(screen.getByTestId("shop-confirm"));
    await settle();
    fireEvent.click(screen.getByRole("tab", { name: /My things/ }));
    const card = () => document.querySelector<HTMLElement>('[data-testid^="mine-item-art:"]')!;
    const artId = card().dataset.testid!.replace("mine-item-art:", "");

    // Wearing it in the shop makes it the profile picture.
    fireEvent.click(within(card()).getByRole("button", { name: "Use" }));
    expect(updateAvatar).toHaveBeenCalledWith(artAvatarSeed(artId));
    session.avatarSeed = artAvatarSeed(artId);
    view.rerender(<ShopPage />);
    expect(within(card()).getByRole("button", { name: "Using" })).toBeTruthy();

    // The child picks another picture outside the shop: this one is free to use again.
    session.avatarSeed = "fox-7";
    view.rerender(<ShopPage />);
    expect(within(card()).getByRole("button", { name: "Use" })).toBeTruthy();
    session.avatarSeed = "s";
  });
});

it("lets a child with zero coins mix and undo previews without saving or spending", () => {
  ShopAPI.addItem({ id: "mint-top", kind: "top", value: "#45bda0", price: 100, names: { en: "Mint" } });
  render(<ShopPage />);
  const open = () => {
    fireEvent.click(screen.getByRole("button", { name: "Try on outfits" }));
    return within(screen.getByRole("dialog", { name: "Try on outfits" }));
  };
  const preview = open();
  fireEvent.click(preview.getByRole("button", { name: /Sky cap/ }));
  expect(preview.getByText("Need 150 more")).toBeTruthy();
  fireEvent.click(preview.getByRole("button", { name: "Tops" }));
  fireEvent.click(preview.getByRole("button", { name: /Mint/ }));
  const outfit = () => preview.getByRole("img", { name: "Try on outfits" }).querySelectorAll("radialGradient").length;
  const count = outfit();
  fireEvent.click(preview.getByRole("button", { name: "Undo preview" }));
  expect(outfit()).toBe(count - 1);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(open().getByRole("button", { name: /Sky cap/ }).getAttribute("aria-pressed")).toBe("false");
  expect(CoinLedger.balance("mia")).toBe(0);
  expect(CoinLedger.ownedIds("mia").size).toBe(0);
  expect(CoinLedger.equipped("mia")).toEqual({});
});

it("sends only the selected preview to checkout and waits for confirmation", async () => {
  CoinLedger.earn("mia", { coins: 200, why: "test" });
  ShopAPI.addItem({ id: "mint-top", kind: "top", value: "#45bda0", price: 100, names: { en: "Mint" } });
  render(<ShopPage />);
  fireEvent.click(screen.getByRole("button", { name: "Try on outfits" }));
  const preview = within(screen.getByRole("dialog"));
  for (const name of [/Sky cap/, /Tops/, /Mint/, /Review Mint/]) {
    fireEvent.click(preview.getByRole("button", { name }));
  }
  expect(CoinLedger.balance("mia")).toBe(200);
  fireEvent.click(screen.getByTestId("shop-confirm"));
  await settle();
  expect(CoinLedger.balance("mia")).toBe(100);
  expect(CoinLedger.bought("mia", "mint-top")).toBe(1);
  expect(CoinLedger.bought("mia", "cozy-hat")).toBe(0);
  expect(wornItem("mia", "top")?.id).toBe("mint-top");
  expect(preview.getByRole("button", { name: "Undo preview" }).hasAttribute("disabled")).toBe(true);
  expect(wornItem("mia", "hat")).toBeUndefined();
});

it("clears the try-on draft when the active learner changes", () => {
  const page = render(<ShopPage />);
  const open = () => fireEvent.click(screen.getByRole("button", { name: "Try on outfits" }));
  open();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Sky cap/ }));
  try {
    session.learnerId = "sam";
    page.rerender(<ShopPage />);
    expect(screen.queryByRole("dialog")).toBeNull();
    open();
    const cap = within(screen.getByRole("dialog")).getByRole("button", { name: /Sky cap/ });
    expect(cap.getAttribute("aria-pressed")).toBe("false");
  } finally {
    session.learnerId = "mia";
  }
});

function reviewSkyCap() {
  CoinLedger.earn("mia", { coins: 200, why: "test" });
  render(<ShopPage />);
  fireEvent.click(screen.getByRole("button", { name: "Try on outfits" }));
  const room = within(screen.getByRole("dialog"));
  fireEvent.click(room.getByRole("button", { name: /Sky cap/ }));
  fireEvent.click(room.getByRole("button", { name: "Review Sky cap" }));
  return room;
}

it("spends exactly 150 once on a double tap and keeps the cap after reopening", async () => {
  const room = reviewSkyCap();
  expect(room.getByText("You will have 50 coins left.")).toBeTruthy();
  const click = room.getByRole("button", { name: "Buy & wear" });
  const calls = shopServer.purchases;
  fireEvent.click(click);
  fireEvent.click(click);
  await settle();
  expect(shopServer.purchases - calls).toBe(1);
  expect(shopServer.lastBuy).toMatchObject({ itemId: "cozy-hat", expectedPrice: 150 });
  expect(CoinLedger.balance("mia")).toBe(50);
  expect(room.getByRole("status").textContent).toContain("Sky cap");
  fireEvent.keyDown(window, { key: "Escape" });
  act(() => ShopAPI.updateItem("cozy-hat", { archived: true, hidden: true }));
  expect(wornItem("mia", "hat")?.id).toBe("cozy-hat");
  fireEvent.click(screen.getByRole("button", { name: "Try on outfits" }));
  const reopened = within(screen.getByRole("dialog"));
  fireEvent.click(reopened.getByRole("button", { name: "My Items" }));
  expect(reopened.getByRole("button", { name: /Sky cap.*Wearing/ })).toBeTruthy();
});

it("cancels the old confirmation when the catalog price changes or a piece is hidden", () => {
  const room = reviewSkyCap();
  act(() => ShopAPI.updateItem("cozy-hat", { price: 190 }));
  expect(room.queryByTestId("shop-confirm")).toBeNull();
  expect(room.getByRole("alert").textContent).toContain("price changed");
  fireEvent.click(room.getByRole("button", { name: "Review Sky cap" }));
  expect(room.getByText("Buy it for 190 coins?")).toBeTruthy();
  act(() => ShopAPI.updateItem("cozy-hat", { hidden: true }));
  expect(room.queryByTestId("shop-confirm")).toBeNull();
  expect(shopServer.lastBuy).toBeNull();
  expect(CoinLedger.balance("mia")).toBe(200);
});

it("keeps an offline preview but disables spending until reconnect", () => {
  const room = reviewSkyCap();
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  fireEvent(window, new Event("offline"));
  expect(room.getByTestId("shop-confirm").hasAttribute("disabled")).toBe(true);
  expect(room.getByText(/Buying needs the internet/)).toBeTruthy();
  online.mockReturnValue(true);
  fireEvent(window, new Event("online"));
  expect(room.getByTestId("shop-confirm").hasAttribute("disabled")).toBe(false);
  expect(shopServer.lastBuy).toBeNull();
});

it("checks the server record after a lost response and equips the committed purchase", async () => {
  const room = reviewSkyCap();
  shopServer.offline = true;
  const pull = vi.spyOn(SyncEngine, "pull").mockImplementationOnce(async () => {
    applyDoc({ kind: "coinDevice", key: "mia:shop", rev: 2, serverSeq: 1,
      body: { spent: 150, items: { "cozy-hat": 1 } } });
    return 1;
  });
  try {
    fireEvent.click(room.getByTestId("shop-confirm"));
    await settle();
    expect(pull).toHaveBeenCalledOnce();
    expect(CoinLedger.balance("mia")).toBe(50);
    expect(wornItem("mia", "hat")?.id).toBe("cozy-hat");
  } finally {
    shopServer.offline = false;
  }
});

it("browses a named wardrobe collection and stops offering it when hidden", () => {
  const group = { id: "spring", names: { en: "Spring", km: "និទាឃរដូវ" } };
  ShopAPI.update({ wardrobeCollections: [group] });
  ShopAPI.addItem({ id: "fresh-top", kind: "top", value: "#45bda0", price: 100,
    names: { en: "Fresh shirt" }, wardrobeCollection: group.id });
  render(<ShopPage />);
  fireEvent.click(screen.getByRole("button", { name: "Try on outfits" }));
  const room = within(screen.getByRole("dialog"));
  fireEvent.click(room.getByRole("button", { name: "Spring" }));
  expect(room.queryByRole("button", { name: /Sky cap/ })).toBeNull();
  expect(room.getByRole("button", { name: /Fresh shirt/ })).toBeTruthy();
  act(() => ShopAPI.update({ wardrobeCollections: [{ ...group, hidden: true }] }));
  expect(room.queryByRole("button", { name: /Fresh shirt|Spring/ })).toBeNull();
  expect(room.getByRole("button", { name: /Sky cap/ })).toBeTruthy();
});

it("closes an open review during maintenance and keeps other shop items available", async () => {
  const { dressDefaults } = await import("../../lib/shop");
  reviewSkyCap();
  act(() => ShopAPI.update({ dressUp: { ...dressDefaults, maintenance: true } }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByTestId("shop-item-cozy-hat")).toBeNull();
  expect(screen.getByTestId("shop-item-frame-sky")).toBeTruthy();
  expect(CoinLedger.balance("mia")).toBe(200);
});
