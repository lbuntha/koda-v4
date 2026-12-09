import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

vi.mock("motion/react", async (orig) => ({ ...(await orig<object>()), useReducedMotion: () => true }));
vi.mock("../../lib/sync", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/sync")>();
  return { ...actual, useSession: () => ({ learnerId: "mia" }) };
});

import { GiftHost } from "./GiftHost";
import { GiftInbox } from "../../lib/shopShares";
import { ShopAPI } from "../../lib/shop";

beforeEach(() => {
  localStorage.clear();
  ShopAPI.reset();
  GiftInbox.reset();
  ShopAPI.addCollection({ id: "lab", category: "achievement-critters", kind: "avatar", price: 100, names: { en: "Critters" } });
});

describe("the gift host", () => {
  it("shows a gift once, and not again after Great!", () => {
    render(<GiftHost />);
    expect(screen.queryByTestId("gift-reveal")).toBeNull();
    act(() => GiftInbox.add("mia", [{ collection: "lab", coins: 50 }]));
    expect(screen.getByText("Critters")).toBeTruthy();
    expect(screen.getByText("+50")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Great!" }));
    expect(screen.queryByTestId("gift-reveal")).toBeNull();
    expect(GiftInbox.next("mia")).toBeNull();
  });
});
