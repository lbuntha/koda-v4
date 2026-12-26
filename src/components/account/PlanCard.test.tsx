import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { Billing, FREE_ENTITLEMENTS, type Plan } from "../../lib/billing";
import { PlanCard } from "./PlanCard";

const held = vi.hoisted(() => ({ now: {} as Record<string, unknown> }));
vi.mock("../../lib/useBilling", async () => {
  const { FREE_ENTITLEMENTS: freePlan } = await import("../../lib/billing");
  return { useBilling: () => ({ ...freePlan, ...held.now, has: () => false }) };
});
vi.mock("../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../lib/sync")>()),
  usePermissions: () => ({ can: () => true }),
}));
vi.mock("../../utils/audio", () => ({ playSound: () => {} }));

afterEach(() => {
  cleanup();
  held.now = {};
  vi.restoreAllMocks();
});

const family: Plan = {
  planId: "family",
  name: "Family",
  description: "All lessons and Ask Koda",
  learnerLimit: 3,
  priceCents: 500,
  price3Cents: 1500,
  discount6: 10,
  discount12: null,
  periodPrices: { 3: 1500, 6: 2700, 12: null },
  currency: "USD",
  features: ["course.premium"],
  order: 20,
};

it("reviews the selected price and submits an upgrade request without collecting payment", async () => {
  vi.spyOn(Billing, "sandboxCheckout").mockResolvedValue({ available: false, checkout: null });
  vi.spyOn(Billing, "upgradeRequest").mockResolvedValue(null);
  vi.spyOn(Billing, "plans").mockResolvedValue([
    { ...FREE_ENTITLEMENTS, name: "Free", order: 10, price3Cents: 0, discount6: 10, discount12: 20, periodPrices: { 3: null, 6: null, 12: null } },
    family,
    { ...family, planId: "plus", name: "Family Plus", priceCents: 750, price3Cents: 2250, discount6: 0, discount12: 20, periodPrices: { 3: 2250, 6: 4500, 12: 7200 }, order: 30 },
  ]);
  const request = vi.spyOn(Billing, "requestUpgrade").mockResolvedValue({
    planId: "plus",
    planName: "Family Plus",
    months: 12,
    requestedAt: "2026-11-26T00:00:00Z",
  });
  render(<PlanCard />);
  fireEvent.click(screen.getByRole("button", { name: "See plans" }));

  const review = within(await screen.findByRole("dialog", { name: "Choose your plan" }));
  // Each price is in the list and again as the total.
  expect(await review.findAllByText("$15")).toHaveLength(2);
  expect(review.queryByRole("radio", { name: /1 year/ })).toBeNull(); // not on sale for this plan
  fireEvent.click(review.getByRole("radio", { name: /6 months.*Save 10%/ }));
  expect(review.getAllByText("$27")).toHaveLength(2);
  expect(review.getByRole("heading", { name: "You do not pay now" })).toBeTruthy();
  expect(review.getAllByText("Up to 3 children")).toHaveLength(2);
  expect(review.queryByText(/Koda answers|AI/)).toBeNull();
  expect(review.getByText("ABA PayWay · KHQR")).toBeTruthy();
  expect(review.getByText("Coming soon")).toBeTruthy();
  expect(review.getByText(/does not renew by itself/)).toBeTruthy();
  fireEvent.click(review.getByRole("radio", { name: /Family Plus/ }));
  expect(review.getAllByText("$45")).toHaveLength(2);
  fireEvent.click(review.getByRole("radio", { name: /1 year.*Save 20%/ }));
  expect(review.getAllByText("$72")).toHaveLength(2);

  fireEvent.click(review.getByRole("button", { name: "Send my choice" }));
  expect(await screen.findByText(/We have your request for Family Plus · 1 year. You have not been charged/)).toBeTruthy();
  expect(request).toHaveBeenCalledExactlyOnceWith("plus", 12);
});

it("starts the sandbox checkout and refreshes billing only after verification", async () => {
  const checkout = {
    reference: "test-reference",
    planName: "Family",
    months: 3,
    amountCents: 1500,
    currency: "USD",
    expiresAt: "2099-11-26T00:00:00Z",
    status: "pending" as const,
    qrImage: "data:image/png;base64,abcd",
    deepLink: null,
  };
  vi.spyOn(Billing, "upgradeRequest").mockResolvedValue(null);
  vi.spyOn(Billing, "plans").mockResolvedValue([family]);
  vi.spyOn(Billing, "sandboxCheckout").mockResolvedValue({ available: true, checkout: null });
  const start = vi.spyOn(Billing, "startSandboxCheckout").mockResolvedValue(checkout);
  const check = vi.spyOn(Billing, "checkSandboxCheckout").mockResolvedValue({ ...checkout, status: "paid" });
  const refresh = vi.spyOn(Billing, "refresh").mockResolvedValue(FREE_ENTITLEMENTS);
  const confirmed = vi.fn();

  render(<PlanCard onPaymentConfirmed={confirmed} />);
  fireEvent.click(screen.getByRole("button", { name: "See plans" }));
  fireEvent.click(await screen.findByRole("button", { name: "Show KHQR test code" }));
  expect(await screen.findByRole("img", { name: "ABA PayWay sandbox KHQR payment code" })).toBeTruthy();
  expect(start).toHaveBeenCalledWith("family", 3);
  expect(refresh).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Check payment" }));
  expect(await screen.findByText("Test payment confirmed. Your plan has been updated.")).toBeTruthy();
  expect(check).toHaveBeenCalledWith(checkout.reference);
  expect(refresh).toHaveBeenCalledOnce();
  expect(confirmed).toHaveBeenCalledOnce();
});

it("tells a family on the free offer when it ends, and lets it pay for the same plan early", async () => {
  held.now = { planId: "family", planName: "Family", source: "offer", learnerLimit: 3, renewsAt: "2099-03-26T00:00:00Z" };
  vi.spyOn(Billing, "sandboxCheckout").mockResolvedValue({ available: false, checkout: null });
  vi.spyOn(Billing, "upgradeRequest").mockResolvedValue(null);
  vi.spyOn(Billing, "plans").mockResolvedValue([family]);
  const request = vi.spyOn(Billing, "requestUpgrade").mockResolvedValue(null);
  render(<PlanCard />);
  expect(screen.getByText("Free now")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Pay for more time" }));
  expect(await screen.findByText(/This time starts after .*2099/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Send my choice" }));
  await vi.waitFor(() => expect(request).toHaveBeenCalledExactlyOnceWith("family", 3));
});
