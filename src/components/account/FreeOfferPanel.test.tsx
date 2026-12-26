import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const request = vi.fn();
vi.mock("../../lib/sync", () => ({ accessToken: async () => "token", request: (...args: unknown[]) => request(...args) }));
vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));

import { FREE_OFFER_SETTING, offerLine, parseFreeOffer } from "../../lib/freeOffer";
import { cacheSystemSetting } from "../../lib/sync/system";
import { FreeOfferPanel } from "./FreeOfferPanel";

const plans = [{ planId: "free", name: "Free" }, { planId: "family", name: "Family" }];
const sent = () => JSON.parse((request.mock.calls.at(-1)![1] as { body: { value: string } }).body.value);

beforeEach(() => {
  request.mockReset();
  request.mockImplementation(async (_path: string, options: { body: { value: string } }) => ({ value: options.body.value }));
  cacheSystemSetting(FREE_OFFER_SETTING, "");
});

it("starts off, and turns on for new families with one tap and a save", async () => {
  render(<FreeOfferPanel plans={plans} />);
  expect(screen.queryByText("Who gets it")).toBeNull();
  fireEvent.click(screen.getByRole("switch", { name: "Offer is on" }));
  expect(screen.getByText(/get Family free for 3 months, then the Free plan/)).toBeTruthy();
  expect(screen.queryByRole("option", { name: "Free" })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "6 months" }));
  fireEvent.click(screen.getByRole("button", { name: "Save offer" }));
  expect(await screen.findByText("Saved. The offer is on.")).toBeTruthy();
  expect(sent()).toMatchObject({ on: true, who: "new", planId: "family", months: 6, until: null });
});

it("needs a last day for every family, and cannot save without one", () => {
  render(<FreeOfferPanel plans={plans} />);
  fireEvent.click(screen.getByRole("switch", { name: "Offer is on" }));
  fireEvent.click(screen.getByRole("radio", { name: "Every family" }));
  const save = screen.getByRole("button", { name: "Save offer" }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Last day"), { target: { value: "2099-06-30" } });
  expect(screen.getByText(/Every family without a paid plan gets Family free from .* to June 30, 2099/)).toBeTruthy();
  expect(save.disabled).toBe(false);
});

it("says the promise in the words of the offer", () => {
  expect(offerLine({ who: "new", months: 1, until: null }, "en")).toBe("Free for 1 month");
  expect(offerLine({ who: "everyone", months: 3, until: "2099-06-30" }, "en")).toBe("Free until June 30, 2099");
  expect(parseFreeOffer("broken").on).toBe(false);
});
