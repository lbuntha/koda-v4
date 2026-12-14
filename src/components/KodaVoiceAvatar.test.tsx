import { act, render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CoinLedger } from "../lib/coinLedger";
import { currentLearnerId } from "../lib/learnerProgress";
import { ShopAPI, wearItem } from "../lib/shop";
import { KodaVoiceAvatar } from "./KodaVoiceAvatar";

const mount = vi.hoisted(() => vi.fn());
vi.mock("./kodaVoiceAvatarScene", () => ({ mountKodaVoiceAvatar: mount }));

it("updates an open Ask Koda when clothing changes without restarting for speech or earnings", async () => {
  const learner = currentLearnerId();
  const pants = { id: "city-pants", kind: "pants", style: "cargo", value: "#5634aa", price: 30 } as const;
  const key = `koda_coin_device_v1__${learner}:shop`;
  localStorage.setItem(key, JSON.stringify({ items: { [pants.id]: 1 } }));
  ShopAPI.update({ items: [pants] });
  const view = render(<KodaVoiceAvatar avatar="fox" state="idle" size={64} />);
  await waitFor(() => expect(mount).toHaveBeenCalledTimes(1));
  expect(mount.mock.calls[0][5].pants).toBeUndefined();
  act(() => { wearItem(learner, "pants", pants); });
  await waitFor(() => expect(mount).toHaveBeenCalledTimes(2));
  expect(mount.mock.calls[0][2].aborted).toBe(true);
  expect(mount.mock.calls[1][5]).toMatchObject({ pants: pants.value, pantsStyle: "cargo" });
  view.rerender(<KodaVoiceAvatar avatar="fox" state="speaking" energy={0.6} size={64} />);
  act(() => { CoinLedger.earn(learner, { coins: 5, why: "test" }); });
  expect(mount.mock.calls[1][1].current.energy).toBe(0.6);
  act(() => { wearItem(learner, "pants", null); });
  await waitFor(() => expect(mount).toHaveBeenCalledTimes(3));
  expect(mount.mock.calls[2][5].pants).toBeUndefined();
  view.unmount();
  localStorage.removeItem(key);
  ShopAPI.reset();
});

it("keeps a full body while loading and when the WebGL context is lost", async () => {
  mount.mockClear();
  const { container } = render(<KodaVoiceAvatar avatar="bear" state="idle" size="100%" />);
  const fallback = () => container.querySelector("img")?.getAttribute("src");
  expect(fallback()).toContain("koda-full-bear.webp");
  await waitFor(() => expect(mount).toHaveBeenCalledTimes(1));
  act(() => { mount.mock.calls[0][3](); });
  expect(fallback()).toBeUndefined();
  act(() => { container.querySelector("canvas")!.dispatchEvent(new Event("webglcontextlost")); });
  expect(fallback()).toContain("koda-full-bear.webp");
});
