import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  saveStudioItem: vi.fn(async () => ({})),
  deleteStudioItem: vi.fn(async () => undefined),
  fetchStudioItems: vi.fn(async () => ({ items: [], ids: [] })),
}));
vi.mock("../data/api", () => api);

import { GOLDEN_ITEMS } from "../fixtures/items";
import { TraceDrafts, newDraft } from "./drafts";

describe("Trace Studio drafts", () => {
  beforeEach(() => {
    localStorage.clear();
    TraceDrafts.resetForTests();
    vi.useFakeTimers();
    api.saveStudioItem.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("a draft the device cannot store is still kept and still sent to the server", async () => {
    // A full device: every write is refused (a large guide picture used to do this).
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const draft = newDraft({ ...structuredClone(GOLDEN_ITEMS[0]), id: "t-big", title: "Birds" });
    expect(TraceDrafts.save(draft)).toBe(false);
    expect(TraceDrafts.storedHere()).toBe(false);
    // Still there while the page is open…
    expect(TraceDrafts.get("t-big")?.item.title).toBe("Birds");
    // …and on its way to the server.
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.saveStudioItem).toHaveBeenCalledWith(expect.objectContaining({ item: expect.objectContaining({ id: "t-big" }) }));
  });
});

describe("bringing the Studio and the server together", () => {
  const row = (id: string, updatedAt = "2026-12-28T00:00:00+00:00") => ({ id, item: { ...structuredClone(GOLDEN_ITEMS[0]), id }, plan: { steps: [], canDoAt: "memory" }, tests: {}, updatedAt });
  beforeEach(() => {
    localStorage.clear();
    TraceDrafts.resetForTests();
    api.deleteStudioItem.mockClear();
    api.saveStudioItem.mockReset().mockResolvedValue({ updatedAt: "2026-12-28T01:00:00+00:00" } as never);
  });

  it("does not bring back an item deleted here, and stops asking once the server has it deleted", async () => {
    localStorage.setItem("koda_trace_drafts_deleted_v1", JSON.stringify(["a", "long-gone"]));
    api.fetchStudioItems.mockResolvedValueOnce({ items: [row("a"), row("b")], ids: ["a", "b"] } as never);
    await TraceDrafts.pull();
    expect(TraceDrafts.list().map((d) => d.item.id)).toEqual(["b"]);
    expect(api.deleteStudioItem).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem("koda_trace_drafts_deleted_v1")!)).toEqual([]);
  });

  it("drops what was deleted elsewhere, and asks once however many parts want it", async () => {
    api.fetchStudioItems.mockClear().mockResolvedValueOnce({ items: [row("a"), row("b")], ids: ["a", "b"] } as never);
    await Promise.all([TraceDrafts.pull(), TraceDrafts.pull()]);
    expect(api.fetchStudioItems).toHaveBeenCalledTimes(1);
    api.fetchStudioItems.mockResolvedValueOnce({ items: [], ids: ["b"] } as never);
    await TraceDrafts.pull();
    expect(TraceDrafts.list().map((d) => d.item.id)).toEqual(["b"]);
  });

  it("an edit made while drafts are being sent is not lost", async () => {
    const a = newDraft({ ...structuredClone(GOLDEN_ITEMS[0]), id: "a", title: "one" });
    TraceDrafts.saveAll([a]);
    api.saveStudioItem.mockImplementationOnce((async () => {
      await new Promise((r) => setTimeout(r, 5));
      TraceDrafts.saveAll([{ ...a, item: { ...a.item, title: "two" } }]);
      return { updatedAt: "2026-12-28T01:00:00+00:00" };
    }) as never);
    await TraceDrafts.flush();
    expect(TraceDrafts.get("a")).toMatchObject({ item: { title: "two" }, dirty: true });
  });
});
