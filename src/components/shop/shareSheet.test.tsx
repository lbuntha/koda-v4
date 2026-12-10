import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

const session = { learnerId: "mia", learnerBirthYear: new Date().getFullYear() - 8, avatarSeed: "s" };
vi.mock("../../lib/sync", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/sync")>();
  return { ...actual, useSession: () => session };
});
vi.mock("../../lib/sync/session", async (orig) => ({ ...(await orig<object>()), accessToken: async () => "t" }));
vi.mock("../../lib/sync/api", async (orig) => {
  const real = await orig<typeof import("../../lib/sync/api")>();
  const { fakeShopRequest } = await import("../../lib/shopTestServer");
  return { ...real, request: fakeShopRequest(real) };
});
const buddies = vi.fn();
vi.mock("../../lib/leaderboardApi", async (orig) => {
  const real = await orig<typeof import("../../lib/leaderboardApi")>();
  return { ...real, LeaderboardAPI: { ...real.LeaderboardAPI, buddies: (id: string) => buddies(id) } };
});

import { ShopPage } from "./ShopPage";
import { CoinLedger } from "../../lib/coinLedger";
import { CoinsAPI } from "../../lib/coins";
import { ShopAPI } from "../../lib/shop";
import { shopServer as server } from "../../lib/shopTestServer";

const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

const own = (items: Record<string, number>, bought: Record<string, number> = items) =>
  localStorage.setItem("koda_coin_device_v1__mia:shop", JSON.stringify({ items, bought, history: [] }));

const offer = (discount: number, nickname: string | null = "Sam") => ({
  id: "s1",
  itemId: "banner-fishing",
  discount,
  from: { nickname, avatarSeed: null },
});

beforeEach(() => {
  localStorage.clear();
  CoinsAPI.reset();
  ShopAPI.reset();
  server.offline = false;
  server.sent = [];
  server.offers = [];
  server.gifts = [];
  server.lastBuy = null;
  server.mine = [];
  server.activity = [];
  buddies.mockReset();
  buddies.mockResolvedValue([
    { relationshipId: "r1", nickname: "Sam", avatarSeed: null, sharingEnabled: true, connectedAt: "" },
    { relationshipId: "r2", nickname: null, avatarSeed: null, sharingEnabled: false, connectedAt: "" },
  ]);
  CoinLedger.earn("mia", { coins: 1000, why: "test" });
});

const openMine = async () => {
  render(<ShopPage />);
  await settle();
  fireEvent.click(screen.getByRole("tab", { name: /My things/ }));
};

describe("sharing from My things", () => {
  it("offers Share only on a banner or picture the child paid for", async () => {
    own({ "banner-fishing": 1, "banner-exploring": 1, "frame-rose": 1 }, { "banner-fishing": 1, "frame-rose": 1 });
    await openMine();
    expect(within(screen.getByTestId("mine-item-banner-fishing")).getByRole("button", { name: "Share" })).toBeTruthy();
    expect(within(screen.getByTestId("mine-item-banner-exploring")).queryByRole("button", { name: "Share" })).toBeNull();
    expect(within(screen.getByTestId("mine-item-frame-rose")).queryByRole("button", { name: "Share" })).toBeNull();
  });

  it("shows the picture being shared, a different one each time", async () => {
    own({ "banner-fishing": 1, "banner-exploring": 1 });
    await openMine();
    fireEvent.click(within(screen.getByTestId("mine-item-banner-exploring")).getByRole("button", { name: "Share" }));
    await settle();
    expect(screen.getByTestId("share-picture").getAttribute("data-item")).toBe("banner-exploring");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await settle();
    fireEvent.click(within(screen.getByTestId("mine-item-banner-fishing")).getByRole("button", { name: "Share" }));
    await settle();
    expect(screen.getByTestId("share-picture").getAttribute("data-item")).toBe("banner-fishing");
  });

  it("sends it to a chosen buddy at half price", async () => {
    own({ "banner-fishing": 1 });
    await openMine();
    fireEvent.click(within(screen.getByTestId("mine-item-banner-fishing")).getByRole("button", { name: "Share" }));
    await settle();
    const sheet = screen.getByTestId("share-sheet");
    expect(within(sheet).getByText("a buddy")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Sam" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "50%" }));
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await settle();
    expect(server.sent).toEqual([{ learnerId: "mia", relationshipId: "r1", itemId: "banner-fishing", discount: 50 }]);
    expect(screen.queryByTestId("share-sheet")).toBeNull();
  });

  it("lists who it is shared with, and stops a share", async () => {
    server.mine = [{ id: "m1", itemId: "banner-fishing", discount: 50, relationshipId: "r1" } as never];
    own({ "banner-fishing": 1 });
    await openMine();
    fireEvent.click(within(screen.getByTestId("mine-item-banner-fishing")).getByRole("button", { name: "Share" }));
    await settle();
    const row = within(screen.getByTestId("share-sheet")).getByTestId("shared-m1");
    expect(row.textContent).toContain("Sam");
    expect(row.textContent).toContain("50%");
    fireEvent.click(within(row).getByRole("button", { name: "Stop sharing" }));
    await settle();
    expect(server.mine).toEqual([]);
    expect(screen.queryByTestId("shared-m1")).toBeNull();
  });

  it("says when there are no buddies yet", async () => {
    buddies.mockResolvedValue([]);
    own({ "banner-fishing": 1 });
    await openMine();
    fireEvent.click(within(screen.getByTestId("mine-item-banner-fishing")).getByRole("button", { name: "Share" }));
    await settle();
    expect(within(screen.getByTestId("share-sheet")).getByText("No buddies yet")).toBeTruthy();
  });
});

describe("offers in the shop", () => {
  it("shows a buddy's discount and buys at it", async () => {
    server.offers = [offer(50)];
    render(<ShopPage />);
    await settle();
    const card = within(screen.getByTestId("shop-offers")).getByTestId("shop-item-banner-fishing");
    expect(within(card).getByText("From Sam · 50% off")).toBeTruthy();
    fireEvent.click(within(card).getByRole("button", { name: /150/ }));
    fireEvent.click(screen.getByTestId("shop-confirm"));
    await settle();
    expect(server.lastBuy).toMatchObject({ itemId: "banner-fishing", shareId: "s1" });
    expect(CoinLedger.balance("mia")).toBe(850);
  });

  it("calls a 100% share a gift, taken for nothing", async () => {
    server.offers = [offer(100)];
    render(<ShopPage />);
    await settle();
    const card = within(screen.getByTestId("shop-offers")).getByTestId("shop-item-banner-fishing");
    expect(within(card).getByText("Gift from Sam")).toBeTruthy();
    fireEvent.click(within(card).getByRole("button", { name: /Take it/ }));
    expect(screen.getByText("Sam gives you this as a gift.")).toBeTruthy();
    expect(screen.queryByText(/Buy it for/)).toBeNull();
    fireEvent.click(screen.getByTestId("shop-confirm"));
    await settle();
    expect(server.lastBuy).toMatchObject({ shareId: "s1" });
    expect(CoinLedger.balance("mia")).toBe(1000);
  });

  it("names a buddy who shares nothing as 'a buddy'", async () => {
    server.offers = [offer(25, null)];
    render(<ShopPage />);
    await settle();
    expect(within(screen.getByTestId("shop-offers")).getByText("From a buddy · 25% off")).toBeTruthy();
  });

  it("drops an offer that has gone, so Buy is the full price again", async () => {
    server.offers = [offer(50)];
    render(<ShopPage />);
    await settle();
    server.offers = [];
    fireEvent.click(within(within(screen.getByTestId("shop-offers")).getByTestId("shop-item-banner-fishing")).getByRole("button", { name: /150/ }));
    fireEvent.click(screen.getByTestId("shop-confirm"));
    await settle();
    await settle();
    expect(screen.queryByTestId("shop-offers")).toBeNull();
  });

  it("keeps the offer and the coins when offline", async () => {
    server.offers = [offer(50)];
    render(<ShopPage />);
    await settle();
    server.offline = true;
    const card = within(screen.getByTestId("shop-offers")).getByTestId("shop-item-banner-fishing");
    fireEvent.click(within(card).getByRole("button", { name: /150/ }));
    fireEvent.click(screen.getByTestId("shop-confirm"));
    await settle();
    expect(screen.getByText(/You're offline/)).toBeTruthy();
    expect(CoinLedger.balance("mia")).toBe(1000);
    expect(screen.getByTestId("shop-offers")).toBeTruthy();
  });
});

describe("the coins window", () => {
  it("marks the Shop button when a buddy has shared something", async () => {
    const { CoinsModal } = await import("../account/CoinsModal");
    server.offers = [offer(50)];
    render(<CoinsModal isOpen learner="mia" onClose={() => {}} onOpenShop={() => {}} />);
    await settle();
    expect(screen.getByTestId("open-shop-dot")).toBeTruthy();
  });

  it("opens after being closed without breaking", async () => {
    const { CoinsModal } = await import("../account/CoinsModal");
    server.offers = [offer(50)];
    const { rerender } = render(<CoinsModal isOpen={false} learner="mia" onClose={() => {}} onOpenShop={() => {}} />);
    rerender(<CoinsModal isOpen learner="mia" onClose={() => {}} onOpenShop={() => {}} />);
    await settle();
    expect(screen.getByTestId("open-shop-dot")).toBeTruthy();
  });

  it("names a finished set in the history, and leaves a 0-coin gift out", async () => {
    const { CoinsModal } = await import("../account/CoinsModal");
    localStorage.setItem(
      "koda_coin_device_v1__mia:shop",
      JSON.stringify({
        earned: 50,
        items: { "banner-fishing": 1 },
        history: [
          { at: new Date().toISOString(), coins: 0, why: "gift", ref: "banner-fishing" },
          { at: new Date().toISOString(), coins: 50, why: "collectionGift", ref: "lab" },
        ],
      }),
    );
    render(<CoinsModal isOpen learner="mia" onClose={() => {}} />);
    await settle();
    expect(screen.getByText("Finished a set")).toBeTruthy();
    // A buddy's gift moved no coins, so the coin history leaves it out.
    expect(screen.queryByText(/Gift from a buddy/)).toBeNull();
  });
});

describe("sharing activity", () => {
  const act1 = (over: Record<string, unknown>) => ({ id: "x", itemId: "banner-fishing", discount: 50, direction: "out", who: "Sam", state: "waiting", at: "", ...over });

  it("lists what came in and what went out, with what happened", async () => {
    server.activity = [
      act1({ id: "i1", itemId: "banner-exploring", direction: "in", who: null, discount: 100, state: "waiting" }),
      act1({ id: "o1", state: "taken" }),
      act1({ id: "o2", itemId: "banner-stargazing", state: "stopped" }),
      act1({ id: "o3", itemId: "banner-exploring", state: "theyHave" }),
    ];
    own({ "banner-fishing": 1 });
    render(<ShopPage />);
    await settle();
    // One share waits to be taken: the tab says so before it is opened.
    fireEvent.click(screen.getByRole("tab", { name: /^Sharing\s*1$/ }));
    await settle();
    const incoming = screen.getByTestId("sharing-i1");
    expect(incoming.textContent).toContain("From a buddy · gift");
    expect(within(incoming).getByRole("button", { name: "Take it" })).toBeTruthy();
    expect(screen.getByTestId("sharing-o1").textContent).toContain("Sam took it");
    expect(screen.getByTestId("sharing-o2").textContent).toContain("Stopped");
    expect(screen.getByTestId("sharing-o3").textContent).toContain("Sam has it");
  });

  it("an offer for a picture the child already has says so instead of Take it", async () => {
    server.activity = [act1({ id: "i2", direction: "in", state: "waiting" })];
    own({ "banner-fishing": 1 });
    render(<ShopPage />);
    await settle();
    fireEvent.click(screen.getByRole("tab", { name: "Sharing" }));
    await settle();
    const row = screen.getByTestId("sharing-i2");
    expect(within(row).queryByRole("button", { name: "Take it" })).toBeNull();
    expect(row.textContent).toContain("You have it");
  });

  it("marks a picture in My things that a buddy took", async () => {
    server.activity = [act1({ id: "o1", state: "taken" })];
    own({ "banner-fishing": 1 });
    await openMine();
    await settle();
    expect(screen.getByTestId("mark-banner-fishing").textContent).toBe("Shared · 1");
  });

  it("says when nothing was shared yet", async () => {
    render(<ShopPage />);
    await settle();
    fireEvent.click(screen.getByRole("tab", { name: "Sharing" }));
    await settle();
    expect(screen.getByTestId("sharing-empty")).toBeTruthy();
  });
});

describe("opened from a buddy's notice", () => {
  it("starts on the Sharing tab", async () => {
    server.activity = [];
    render(<ShopPage startTab="sharing" startKey={{}} />);
    await settle();
    expect(screen.getByRole("tab", { name: "Sharing", selected: true })).toBeTruthy();
  });
});
