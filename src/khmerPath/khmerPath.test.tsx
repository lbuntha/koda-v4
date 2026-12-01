import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CollectionBundle } from "../trace/data/api";
import { ICON_ART } from "../rebus/icons/library";
import { PATH_LETTERS } from "./letters";
import { KhmerPathProgress, mergePath } from "./progress";
import { doneCount, nextLetter, stateOf, traceItemsFor } from "./path";

/* A Khmer letter set as the owner publishes it: titles carry the letter, ids do not. */
const item = (id: string, title: string, kind = "letter") => ({ item: { id, title, kind, strokes: [] }, plan: { steps: [] } });
const bundle = (id: string, language: string, items: ReturnType<typeof item>[]): CollectionBundle =>
  ({ id, rev: 3, title: id, description: "", language, items, publishedAt: "" }) as unknown as CollectionBundle;

const shelf = { bundles: {} as Record<string, CollectionBundle>, collections: [], checkedAt: 0 };
vi.mock("../trace/data/shelf", () => ({ useTraceShelf: () => shelf }));
vi.mock("../library/unitVoices", () => ({ sayUnit: vi.fn(async () => true), useUnitVoices: () => ({}) }));
vi.mock("../library/voice", () => ({ say: vi.fn(async () => true) }));
/* The real trace player needs a canvas; the path only cares what it reports. */
vi.mock("../trace/player/TracePlayer", () => ({
  TracePlayer: (p: { item: { title: string }; onResult(step: string, r: { accepted: boolean; score: number }): void; onExit(): void }) => (
    <div>
      <p>tracing {p.item.title}</p>
      <button type="button" onClick={() => p.onResult("watch", { accepted: true, score: 100 })}>
        watch it
      </button>
      <button type="button" onClick={() => p.onResult("big", { accepted: true, score: 90 })}>
        pass a step
      </button>
      <button type="button" onClick={() => p.onExit()}>
        leave tracing
      </button>
    </div>
  ),
}));

const { KhmerPathPage } = await import("./KhmerPathPage");

beforeEach(() => {
  localStorage.clear();
  shelf.bundles = {
    km: bundle("km-33", "km", [item("km-a3-ka", "ក — កង្កែប"), item("km-a3-kha", "ខ — ព្រះខែ"), item("km-consonant-1782", "គ")]),
  };
});

describe("the Khmer Path's letters", () => {
  it("are the 33 consonants, each once, in the school book's teaching order", () => {
    expect(PATH_LETTERS.map((l) => l.letter).join("")).toBe("កខចឆដឋណតថបផសហឡអគឃងជឈញឌឍទធនពភមយរលវ");
    expect(new Set(PATH_LETTERS.map((l) => l.id)).size).toBe(33);
    expect(PATH_LETTERS.filter((l) => l.series === 1)).toHaveLength(15);
  });

  it("only use pictures Koda has, and hide words until a Khmer reader checks them", () => {
    for (const l of PATH_LETTERS) {
      if (l.word?.picture) expect(ICON_ART[l.word.picture], `${l.letter}: ${l.word.picture}`).toBeTruthy();
      if (l.word) expect(l.word.km.includes(l.letter), l.letter).toBe(true);
    }
    expect(PATH_LETTERS.every((l) => !l.checked)).toBe(true);
  });
});

describe("the path's rules", () => {
  it("finds each letter's tracing by what it writes, in the Khmer set with the most letters", () => {
    const small = bundle("km-4", "km", [item("old-ka", "ក")]);
    const english = bundle("en", "en", [item("en-k", "k")]);
    const found = traceItemsFor([small, english, shelf.bundles.km]);
    expect(found.get("ក")?.item.id).toBe("km-a3-ka");
    expect(found.get("គ")?.source).toEqual({ collectionId: "km-33", rev: 3 });
    expect(found.has("k")).toBe(false);
  });

  it("goes in book order, and a letter is done when it is met and written", () => {
    expect(nextLetter({})?.letter).toBe("ក");
    const record = { ka: { meet: 1, trace: 2 }, kha: { meet: 3 } };
    expect(stateOf(PATH_LETTERS[1], record)).toBe("started");
    expect(nextLetter(record)?.letter).toBe("ខ");
    expect(doneCount(record)).toBe(1);
  });

  it("merges two tablets' copies, keeping each step's first day", () => {
    expect(mergePath({ ka: { meet: 5 } }, { ka: { meet: 2, trace: 9 }, kha: { meet: 4 } })).toEqual({
      ka: { meet: 2, trace: 9 },
      kha: { meet: 4 },
    });
  });
});

describe("the Khmer Path page", () => {
  it("opens the next letter with one button, then writes it, and moves on", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    expect(screen.getByText("0 of 33 letters")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));

    // A child sees the letter and can hear it, but not the unchecked word or hint.
    expect(screen.getByRole("button", { name: "Hear ក" })).toBeTruthy();
    expect(screen.queryByText("កង្កែប")).toBeNull();
    expect(screen.queryByText(/Sounds like/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Now write it/ }));
    expect(screen.getByText("tracing ក — កង្កែប")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "pass a step" }));
    fireEvent.click(screen.getByRole("button", { name: "leave tracing" }));

    expect(screen.getByText("You learned ក!")).toBeTruthy();
    expect(KhmerPathProgress.all().ka).toMatchObject({ meet: expect.any(Number), trace: expect.any(Number) });
    fireEvent.click(screen.getByRole("button", { name: /Next letter: ខ/ }));
    expect(screen.getByRole("button", { name: "Hear ខ" })).toBeTruthy();
  });

  it("goes back to the letter, not to done, when a child only watched or left without passing", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
    fireEvent.click(screen.getByRole("button", { name: /Now write it/ }));
    fireEvent.click(screen.getByRole("button", { name: "watch it" }));
    fireEvent.click(screen.getByRole("button", { name: "leave tracing" }));
    expect(screen.getByRole("button", { name: "Hear ក" })).toBeTruthy();
    expect(KhmerPathProgress.all().ka?.trace).toBeUndefined();
  });

  it("shows an author the word and hint, marked as needing a check", () => {
    render(<KhmerPathPage onExit={() => {}} isAuthor />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
    expect(screen.getByText("កង្កែប")).toBeTruthy();
    expect(screen.getByText(/Sounds like k, like the k in skip/)).toBeTruthy();
    expect(screen.getByText("Needs a Khmer check")).toBeTruthy();
  });

  it("finishes a letter that has no tracing yet once it is met", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    act(() => {
      KhmerPathProgress.mark("ka", "meet");
      KhmerPathProgress.mark("ka", "trace");
      KhmerPathProgress.mark("kha", "meet");
      KhmerPathProgress.mark("kha", "trace");
    });
    fireEvent.click(screen.getByRole("button", { name: /Next: ច/ }));
    fireEvent.click(screen.getByRole("button", { name: /Got it/ }));
    expect(screen.getByText("You learned ច!")).toBeTruthy();
  });
});
