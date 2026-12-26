import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("../../lib/sync", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/sync")>();
  return { ...actual, useSession: () => ({ learnerId: "mia" }) };
});

import { CoinLedger } from "../../lib/coinLedger";
import { applyDoc } from "../../lib/sync/apply";
import { PictureRefundNotice } from "./PictureRefundNotice";

beforeEach(() => localStorage.clear());

const refund = () =>
  applyDoc({
    kind: "coinDevice", key: "mia:shop", rev: 4, serverSeq: 1,
    body: { earned: 420, spent: 420, items: {}, paid: { pictureRefund: "*" }, history: [{ at: "2026-12-26T08:00:00Z", coins: 420, why: "pictureRefund" }] },
  });

it("says once how many coins came back, and leads to the Shop", () => {
  const openShop = vi.fn();
  const first = render(<PictureRefundNotice onOpenShop={openShop} />);
  expect(screen.queryByTestId("picture-refund")).toBeNull();
  act(() => { refund(); });
  expect(screen.getByTestId("picture-refund").textContent).toContain("+420");
  expect(CoinLedger.balance("mia")).toBe(0);
  fireEvent.click(screen.getByRole("button", { name: "Open the Shop" }));
  expect(openShop).toHaveBeenCalledOnce();
  expect(screen.queryByTestId("picture-refund")).toBeNull();
  first.unmount();
  render(<PictureRefundNotice onOpenShop={openShop} />);
  expect(screen.queryByTestId("picture-refund")).toBeNull();
});
