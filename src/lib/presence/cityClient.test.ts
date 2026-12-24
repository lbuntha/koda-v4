import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, request } from "../sync/api";
import { openCityPresence } from "./cityClient";

vi.mock("../sync/api", async (original) => ({
  ...(await original<typeof import("../sync/api")>()),
  request: vi.fn(),
}));

vi.mock("../sync/session", () => ({
  SessionAPI: { current: () => ({ learnerId: "learner", deviceId: "device" }) },
  withFreshToken: (send: (token: string) => unknown) => send("test-token"),
}));

const remote = { id: "pair", generation: "remote", revision: 0, state: "idle" };
const responses = vi.mocked(request);
const snapshot = { version: 1, friends: [remote] };
const show = vi.fn();
let client: ReturnType<typeof openCityPresence> | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  responses.mockReset();
  show.mockClear();
});

afterEach(() => {
  client?.close();
  client = undefined;
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("City polling", () => {
  it("clears old visitors on restart and joins a fresh session without replaying a trip", async () => {
    responses
      .mockResolvedValueOnce({ version: 1, generation: "before" })
      .mockResolvedValueOnce(snapshot)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new ApiError(409, "presence_rejoin", "Restarted"))
      .mockResolvedValueOnce({ version: 1, generation: "after" })
      .mockResolvedValue({ version: 1, friends: [] });
    client = openCityPresence("learner", "device", show);
    await vi.advanceTimersByTimeAsync(10);
    expect(show).toHaveBeenLastCalledWith([remote]);
    client.publish({ state: "walking", place: "school" });
    await vi.advanceTimersByTimeAsync(10);

    expect(responses.mock.calls.map(([, options]) => options?.body ?? options?.headers)).toEqual([
      { version: 1, action: "join" },
      { "X-City-Session": "before" },
      { version: 1, action: "update", generation: "before", sequence: 1, state: "walking", place: "school" },
      { "X-City-Session": "before" },
      { version: 1, action: "join" },
      { "X-City-Session": "after" },
    ]);
    expect(show).toHaveBeenLastCalledWith([]);
  });

  it("pauses in the background and clears the roster as soon as access is denied on resume", async () => {
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    responses
      .mockResolvedValueOnce({ version: 1, generation: "local" })
      .mockResolvedValueOnce(snapshot)
      .mockRejectedValue(new ApiError(404, "not_found", "Unavailable"));
    client = openCityPresence("learner", "device", show);
    await vi.advanceTimersByTimeAsync(10);
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(show).toHaveBeenLastCalledWith([]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(responses).toHaveBeenCalledTimes(3);
    expect(responses.mock.calls[2][1]).toMatchObject({ keepalive: true, body: { action: "leave", generation: "local" } });

    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(5000);
    expect(responses).toHaveBeenCalledTimes(4);
    expect(responses.mock.calls[3][1]?.body).toEqual({ version: 1, action: "join" });
    expect(show).toHaveBeenLastCalledWith([]);
  });

  it("restores the City actor when sharing is enabled during an open visit", async () => {
    const status = vi.fn();
    responses
      .mockRejectedValueOnce(new ApiError(403, "presence_opted_out", "Off"))
      .mockResolvedValueOnce({ version: 1, generation: "local" })
      .mockResolvedValueOnce(undefined)
      .mockResolvedValue(snapshot);
    client = openCityPresence("learner", "device", show, {
      online: true, status, resume: () => ({ state: "idle" }),
    });
    client.publish({ state: "walking", place: "school" });
    await vi.advanceTimersByTimeAsync(10);
    expect(status).toHaveBeenLastCalledWith("sharingOff");
    expect(show).toHaveBeenLastCalledWith([]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(responses.mock.calls[2][1]?.body).toEqual({
      version: 1, action: "update", generation: "local", sequence: 1, state: "idle",
    });
    expect(status).toHaveBeenLastCalledWith("ready");
    expect(show).toHaveBeenLastCalledWith([remote]);
  });

  it("waits the admin-set gaps, and wakes at once on request", async () => {
    const status = vi.fn();
    let gap = 15000;
    responses
      .mockResolvedValueOnce({ version: 1, generation: "g" })
      .mockResolvedValueOnce(undefined)
      .mockResolvedValue({ version: 1, friends: [] });
    client = openCityPresence("learner", "device", show, {
      online: true, status, resume: () => ({ state: "online" }), pollMs: () => gap, sharingOffMs: () => 300000,
    });
    await vi.advanceTimersByTimeAsync(10);
    const after = responses.mock.calls.length;
    await vi.advanceTimersByTimeAsync(14000);
    expect(responses.mock.calls.length).toBe(after);
    await vi.advanceTimersByTimeAsync(1000);
    expect(responses.mock.calls.length).toBe(after + 1);
    gap = 1000;
    client.wake();
    await vi.advanceTimersByTimeAsync(10);
    expect(responses.mock.calls.length).toBe(after + 2);
    await vi.advanceTimersByTimeAsync(1000);
    expect(responses.mock.calls.length).toBe(after + 3);
  });

  it("re-checks a child with sharing off only at the admin-set gap", async () => {
    const status = vi.fn();
    responses.mockRejectedValue(new ApiError(403, "presence_opted_out", "Off"));
    client = openCityPresence("learner", "device", show, {
      online: true, status, resume: () => ({ state: "online" }), pollMs: () => 1000, sharingOffMs: () => 300000,
    });
    await vi.advanceTimersByTimeAsync(10);
    expect(responses).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(299000);
    expect(responses).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(responses).toHaveBeenCalledTimes(2);
  });

  it("shares the equipped appearance only on the street, in the library and in the Shop", async () => {
    const appearance = { avatar: "fox", items: ["cap"] } as const;
    responses.mockResolvedValueOnce({ version: 1, generation: "local" }).mockResolvedValue(snapshot);
    client = openCityPresence("learner", "device", show, {
      online: true, status: vi.fn(), resume: () => ({ state: "online" }),
      appearance: () => ({ ...appearance, items: [...appearance.items] }),
    });
    client.publish({ state: "walking", place: "shop" });
    await vi.advanceTimersByTimeAsync(10);
    expect(responses.mock.calls[1][1]?.body).toMatchObject({ appearance });
    client.publish({ state: "entered", place: "school" });
    await vi.advanceTimersByTimeAsync(10);
    expect(JSON.stringify(responses.mock.calls[3][1]?.body)).not.toContain("appearance");
    client.publish({ state: "entered", place: "shop", spot: "hat" });
    await vi.advanceTimersByTimeAsync(10);
    expect(responses.mock.calls.map((c) => c[1]?.body)).toContainEqual(expect.objectContaining({ place: "shop", spot: "hat", appearance }));
  });

  it("sends away immediately on hide and a keepalive leave if the page closes", async () => {
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    responses
      .mockResolvedValueOnce({ version: 1, generation: "local" })
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(snapshot)
      .mockResolvedValue(undefined);
    client = openCityPresence("learner", "device", show, {
      online: true, status: vi.fn(), resume: () => ({ state: "idle" }),
    });
    await vi.advanceTimersByTimeAsync(10);
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(responses.mock.calls.at(-1)).toEqual([
      "/online-presence",
      expect.objectContaining({ keepalive: true, body: { version: 1, action: "away", generation: "local", sequence: 2 } }),
    ]);
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false }));
    expect(responses.mock.calls.at(-1)).toEqual([
      "/online-presence",
      expect.objectContaining({ keepalive: true, body: { version: 1, action: "leave", generation: "local" } }),
    ]);
  });

  it("sends confirmed entry before clean departure even if City unmounts immediately", async () => {
    responses
      .mockResolvedValueOnce({ version: 1, generation: "local" })
      .mockResolvedValueOnce(snapshot)
      .mockResolvedValue(undefined);
    client = openCityPresence("learner", "device", show);
    await vi.advanceTimersByTimeAsync(10);
    client.publish({ state: "entered", place: "shop" });
    client.close();
    client = undefined;
    await vi.advanceTimersByTimeAsync(10);
    expect(responses.mock.calls.slice(-2).map(([, options]) => options?.body)).toEqual([
      { version: 1, action: "update", generation: "local", sequence: 1, state: "entered", place: "shop" },
      { version: 1, action: "leave", generation: "local" },
    ]);
  });
});
