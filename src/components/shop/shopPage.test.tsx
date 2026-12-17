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
import { CoinsAPI } from "../../lib/coins";
import { ShopAPI, freezesHeld, wornItem } from "../../lib/shop";
import { artAvatarSeed } from "../../lib/avatar";

beforeEach(() => {
  localStorage.clear();
  CoinsAPI.reset();
  ShopAPI.reset();
  updateAvatar.mockClear();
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
  it("shows separate wardrobe coin amounts and charges only for the chosen piece", async () => {
    CoinLedger.earn("mia", { coins: 300, why: "test" });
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
