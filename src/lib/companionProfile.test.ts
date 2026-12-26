import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { companionAvatar, companionProfile, needsIntroduction, saveCompanion, useFirstMeeting } from "./companionProfile";
import { request } from "./sync/api";
import { SyncEngine } from "./sync/engine";

vi.mock("./sync/session", () => ({
  accessToken: async () => "token", SessionAPI: { current: () => ({ learnerId: "mia" }) },
}));
vi.mock("./sync/api", () => ({ request: vi.fn() }));
vi.mock("./sync/engine", () => ({ SyncEngine: { recordDoc: vi.fn() } }));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.mocked(request).mockResolvedValue({ docs: [], hasMore: false });
});
const check = () => needsIntroduction("mia", new AbortController().signal);

it("keeps the choice per child and does not repeat a skipped introduction", async () => {
  expect(await check()).toBe(true);
  saveCompanion("mia", "owl", "skipped");
  expect(SyncEngine.recordDoc).toHaveBeenCalledWith("companion", "mia", { avatar: "owl", intro: "skipped" }, { learnerId: "mia" });
  expect(companionAvatar("sam")).toBeUndefined();
  expect(await check()).toBe(false);
  expect(request).toHaveBeenCalledTimes(1);
});

it("restores a synced companion on another tablet before prompting", async () => {
  vi.mocked(request).mockResolvedValueOnce({ docs: [{
    kind: "companion", key: "mia", learnerId: "mia", body: { avatar: "fox", intro: "completed" }, rev: 1, serverSeq: 5,
  }] });
  expect(await check()).toBe(false);
  expect(companionProfile("mia")).toEqual({ avatar: "fox", intro: "completed" });
  expect(SyncEngine.recordDoc).not.toHaveBeenCalled();
});

it("keeps a returning child's existing local character", async () => {
  localStorage.setItem("koda_avatar_choice__mia", "penguin");
  expect(await check()).toBe(false);
  expect(companionProfile("mia")).toEqual({ avatar: "penguin", intro: "returning" });
});

it("does not treat previous learning as a first visit", async () => {
  vi.mocked(request).mockResolvedValueOnce({ docs: [{ kind: "progress", key: "mia", body: { problemsSolved: 25 } }] });
  expect(await check()).toBe(false);
});

it("ignores a response after the learner has switched", async () => {
  const controller = new AbortController();
  vi.mocked(request).mockImplementationOnce(async () => {
    controller.abort();
    return { docs: [] };
  });
  expect(await needsIntroduction("mia", controller.signal)).toBe(false);
});

it("closes on save and stays closed on the next visit", async () => {
  const { result, unmount } = renderHook(() => useFirstMeeting("mia"));
  await waitFor(() => expect(result.current).toBe(true));
  act(() => saveCompanion("mia", "bunny", "completed"));
  expect(result.current).toBe(false);
  unmount();
  expect(renderHook(() => useFirstMeeting("mia")).result.current).toBe(false);
});

it("waits for a successful sync check before greeting on an unfamiliar tablet", async () => {
  vi.mocked(request).mockRejectedValueOnce(new Error("offline"));
  const { result } = renderHook(() => useFirstMeeting("mia"));
  await waitFor(() => expect(request).toHaveBeenCalledOnce());
  expect(result.current).toBe(false);
  act(() => { window.dispatchEvent(new Event("online")); });
  await waitFor(() => expect(result.current).toBe(true));
});
