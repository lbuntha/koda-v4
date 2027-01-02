import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ saveDraft: vi.fn(), publishBook: vi.fn(), unpublishBook: vi.fn() }));
vi.mock("../api", async (original) => ({ ...(await original<typeof import("../api")>()), ...api }));
vi.mock("../bookStore", () => ({ BookStore: { refresh: vi.fn() } }));

import { Host, marketDraft, rowOf } from "./testBook";
import { SAVE_AFTER_MS, recoveryKeyOf, type OpenBook } from "./useOpenBook";

let held: OpenBook;
const open = (row = rowOf(marketDraft()), account = "author") => render(<Host row={row} account={account} onBook={(b) => { held = b; }} />);
const key = recoveryKeyOf("author", "market")!;
const wait = (ms = SAVE_AFTER_MS + 50) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const title = (text: string) => act(() => held.edit((d) => ({ ...d, title: text })));
const clip = "a".repeat(64);

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  let version = 1;
  api.saveDraft.mockReset().mockImplementation(async (id: string, passage: object) => ({ id, rev: 0, draftVersion: ++version, draft: { ...passage, id } }));
  api.publishBook.mockReset().mockResolvedValue({ rev: 3 });
});
afterEach(() => vi.useRealTimers());

describe("a book that saves itself", () => {
  it("saves once, a moment after the last change, against the version it started from", async () => {
    open();
    title("One");
    title("Two");
    expect(held.state).toBe("waiting");
    await wait();
    expect(api.saveDraft).toHaveBeenCalledTimes(1);
    expect(api.saveDraft.mock.calls[0]).toMatchObject(["market", { title: "Two" }, true, undefined, 1]);
    expect(held.state).toBe("saved");
    title("Three");
    await wait();
    expect(api.saveDraft.mock.calls[1][4]).toBe(2);
    expect(localStorage.getItem(key)).toBeNull();
  });

  it("saves what changed while a save was on its way", async () => {
    let finish!: (x: unknown) => void;
    api.saveDraft.mockImplementationOnce(() => new Promise((r) => { finish = r; }));
    open();
    title("One");
    await wait();
    title("Two");
    await wait();
    expect(api.saveDraft).toHaveBeenCalledTimes(1);
    await act(async () => finish({ draftVersion: 7 }));
    await wait();
    expect(api.saveDraft.mock.calls.at(-1)).toMatchObject(["market", { title: "Two" }, true, undefined, 7]);
    expect(held.state).toBe("saved");
  });

  it("saves on the way out", async () => {
    const view = open();
    title("Leaving");
    view.unmount();
    await wait(0);
    expect(api.saveDraft.mock.calls[0][1]).toMatchObject({ title: "Leaving" });
  });

  it("keeps refused work on this device, and gives it back next time", async () => {
    api.saveDraft.mockRejectedValue(new Error("No internet"));
    const view = open();
    title("Kept");
    await wait();
    expect([held.state, held.problem]).toEqual(["failed", "No internet"]);
    view.unmount();
    await wait(0);
    open();
    expect(held.recovery).toBe("back");
    expect(held.draft.title).toBe("Kept");
    api.saveDraft.mockResolvedValue({ draftVersion: 2 });
    await wait();
    expect(held.state).toBe("saved");
  });

  it("never lays old work over a newer draft, and never shows another account's", async () => {
    const old = JSON.stringify({ draft: marketDraft({ title: "Old" }), dirty: true, base: "{}" });
    localStorage.setItem(key, old);
    localStorage.setItem(recoveryKeyOf("other", "market")!, old);
    open();
    expect([held.recovery, held.draft.title]).toEqual(["stale", "Market Day"]);
    const backup = Object.keys(localStorage).find((k) => k.startsWith(`${key}-backup-`));
    expect(localStorage.getItem(backup!)).toBe(old);
    expect(localStorage.getItem(recoveryKeyOf("other", "market")!)).toBe(old);
  });

  it("stops saving over a book changed somewhere else", async () => {
    api.saveDraft.mockRejectedValue(Object.assign(new Error("Changed elsewhere"), { code: "draft_conflict" }));
    open();
    title("Mine");
    await wait();
    title("Mine again");
    await wait();
    expect(held.state).toBe("conflict");
    expect(api.saveDraft).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(key)).toContain("Mine again");
  });

  it("drops a question's recording when its words change, and refuses one that comes too late", () => {
    const d = marketDraft();
    const q = d.questions.find((x) => x.kind === "comprehension")!;
    open(rowOf({ ...d, questions: d.questions.map((x) => (x.id === q.id ? { ...x, audio: clip } : x)) }));
    const now = () => held.draft.questions.find((x) => x.id === q.id)!;
    title("Same words");
    expect(now().audio).toBe(clip);
    const source = held.draft;
    const before = now();
    act(() => held.edit((b) => ({ ...b, questions: b.questions.map((x) => (x.id === q.id ? { ...x, prompt: "Where now?" } as typeof x : x)) })));
    expect(now().audio).toBeUndefined();
    act(() => held.setQuestionAudio(before, "understand", source, clip));
    expect(now().audio).toBeUndefined();
    act(() => held.setQuestionAudio(now(), "understand", held.draft, clip));
    expect(now().audio).toBe(clip);
  });

  it("publishes only what the server has", async () => {
    open();
    title("New");
    await act(async () => { expect(await held.publish()).toBeNull(); });
    expect(api.publishBook).toHaveBeenCalledWith("market", 2);
    expect([held.live, held.changed, held.rev]).toEqual([true, false, 3]);
    title("Newer");
    expect(held.changed).toBe(true);
    api.saveDraft.mockRejectedValue(new Error("No internet"));
    await act(async () => { expect(await held.publish()).toBe("unsaved"); });
    expect(api.publishBook).toHaveBeenCalledTimes(1);
  });
});
