import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CollectionBundle } from "../trace/data/api";
import { ICON_ART } from "../rebus/icons/library";
import { glyph, PATH_LETTERS } from "./letters";
import { KhmerPathProgress, mergePath } from "./progress";
import { TraceProgress } from "../trace/progress/store";
import { doneCount, nextLetter, nextStop, pathStops, stateOf, traceItemsFor } from "./path";
import { findRound } from "./find";
import { Missed } from "./missed";
import { LearningLog } from "../lib/learning";
import { KHMER_PATH_SKILL_ID } from "./learning";
import { ReadContent, type PublishedStop } from "./readContent";
import { PreferencesAPI } from "../lib/preferences";
import type { CourseInfo } from "./course";
import { ADVANCE_MS } from "./practice/PracticeRound";
import { PracticeScores } from "./practice/mastery";

// A learner registered for the course (as a skill is registered); tests that need otherwise change it.
const reg = vi.hoisted(() => ({ registered: true, age: null as number | null, register: vi.fn(async () => {}) }));
vi.mock("./courseRegistration", () => ({
  courseRegistrationId: (c: string) => `course:${c}`,
  useCourseRegistrations: () => ({ age: reg.age, showAll: false, isRegistered: () => reg.registered, register: reg.register, unregister: vi.fn() }),
}));


/* A Khmer letter set as the owner publishes it: titles carry the letter, ids do not. */
const item = (id: string, title: string, kind = "letter") => ({ item: { id, title, kind, strokes: [] }, plan: { steps: [] } });
const bundle = (id: string, language: string, items: ReturnType<typeof item>[]): CollectionBundle =>
  ({ id, rev: 3, title: id, description: "", language, items, publishedAt: "" }) as unknown as CollectionBundle;

const shelf = { bundles: {} as Record<string, CollectionBundle>, collections: [], checkedAt: 0 };
vi.mock("../trace/data/shelf", () => ({ useTraceShelf: () => shelf }));
const voices = vi.hoisted(() => ({ said: [] as string[], last: "" }));
const soundNames = vi.hoisted(() => ({ en: { voices: {} as Record<string, string>, names: {} as Record<string, string> } }));
vi.mock("../soundNames/store", () => ({
  sayUnit: vi.fn(async (unit: string) => {
    voices.said.push(unit);
    voices.last = unit;
    return true;
  }),
  useSoundNames: () => ({ voices: {}, names: {} }),
  SoundNames: {
    clipFor: (course: string, unit: string) => (course === "en" ? soundNames.en.voices[unit] : undefined),
    spoken: (course: string, unit: string) => (course === "en" ? soundNames.en.names[unit] || unit : unit),
  },
}));
const speech = vi.hoisted(() => ({ any: [] as [string, string, string | undefined][] }));
vi.mock("../library/voice", () => ({
  say: vi.fn(async () => true),
  canSpeak: () => true,
  canSpeakAny: () => true,
  sayAny: vi.fn(async (text: string, lang: string, clip?: string) => {
    speech.any.push([text, lang, clip]);
    voices.last = text;
    return true;
  }),
}));
/* The real trace player needs a canvas. Like it, this stand-in reports nothing
   back: it only moves the trace ladder, which is what the path must read. */
vi.mock("../trace/player/TracePlayer", async () => {
  const { TraceProgress } = await import("../trace/progress/store");
  const ladder = (id: string, status: string, passes: number) =>
    TraceProgress.set(id, { step: "big", passes, fails: 0, status, best: { big: 90 }, updatedAt: Date.now() } as never);
  return {
    TracePlayer: (p: { item: { id: string; title: string }; onExit(): void }) => (
      <div>
        <p>tracing {p.item.title}</p>
        <button type="button" onClick={() => ladder(p.item.id, "learning", 1)}>
          pass a step
        </button>
        <button type="button" onClick={() => ladder(p.item.id, "canDo", 0)}>
          can write it
        </button>
        <button type="button" onClick={() => p.onExit()}>
          leave tracing
        </button>
      </div>
    ),
  };
});

const { KhmerPathPage } = await import("./KhmerPathPage");

const mastery = () => screen.queryByRole("progressbar", { name: "Mastery" });
const choose = (name: string) => fireEvent.click(within(screen.getByRole("group")).getByRole("button", { name }));

/** The letter a letter question wants: the one shown, else the one Koda last said. */
const wantedLetter = () => screen.queryByTestId("practice-shown")?.textContent ?? glyph(voices.last);

/** Answer the practice question on screen right (knowing the stop's content), and let it move on. Returns its kind. */
function answerRight(content: readonly PublishedStop[] = []): string {
  const kind = screen.getByTestId("practice-card").getAttribute("data-kind") ?? "";
  const words = content.flatMap((c) => [...c.words, ...c.build, ...(c.meet?.word ? [c.meet.word] : [])]);
  if (kind === "same" || kind === "hearLetter") choose(wantedLetter());
  else if (kind === "readPick") choose(words.find((w) => w.text === screen.getByTestId("practice-word").textContent)!.picture!);
  else if (kind === "gap" || kind === "build") {
    const slots = screen.getByLabelText("The word so far");
    const word = words.find((w) => w.text === slots.getAttribute("data-word"))!;
    if (kind === "gap") choose(word.tiles[Number(slots.getAttribute("data-at"))]);
    else for (const tile of word.tiles) fireEvent.click(within(screen.getByRole("group")).getAllByRole("button", { name: tile }).find((b) => !(b as HTMLButtonElement).disabled)!);
  } else if (kind === "answer") choose(content.flatMap((c) => c.sentences).find((x) => x.text === screen.getByTestId("practice-sentence").textContent)!.answer);
  else if (kind === "read") fireEvent.click(screen.getByRole("button", { name: "Next" }));
  else throw new Error(`no answer for ${kind}`);
  act(() => void vi.advanceTimersByTime(ADVANCE_MS + 10));
  return kind;
}

/** Answer a letter question wrong. */
function answerWrong() {
  const bad = within(screen.getByRole("group")).getAllByRole("button").find((b) => b.getAttribute("aria-label") !== wantedLetter())!;
  fireEvent.click(bad);
}

/** Practise the stop on screen to 100, every answer right. Returns the kinds of question asked. */
function practiseToMastery(content: readonly PublishedStop[] = []): string[] {
  const kinds: string[] = [];
  for (let i = 0; i < 40 && mastery(); i++) kinds.push(answerRight(content));
  expect(mastery()).toBeNull();
  return kinds;
}

afterEach(() => vi.useRealTimers());

beforeEach(() => {
  reg.registered = true;
  reg.age = null;
  reg.register.mockClear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  PracticeScores.reset();
  localStorage.clear();
  ReadContent.replace([]);
  LearningLog.clear();
  voices.said.length = 0;
  speech.any.length = 0;
  PreferencesAPI.update({ language: "en" });
  shelf.bundles = {
    km: bundle("km-33", "km", [item("km-a3-ka", "ក — កង្កែប"), item("km-a3-kha", "ខ — ព្រះខែ"), item("km-consonant-1782", "គ")]),
  };
});

describe("the Khmer Path's letters", () => {
  it("are the 33 consonants, each once, in the order of the school book's chart", () => {
    expect(PATH_LETTERS.map((l) => l.letter).join("")).toBe("កខគឃងចឆជឈញដឋឌឍណតថទធនបផពភមយរលវសហឡអ");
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

  it("seeds a test course whose pictures Koda has", async () => {
    const seed = (await import("../../server/app/path_seed.json")).default as unknown as { stops: Record<string, { draft: { meet: { word: { picture: string | null } } | null; words: { picture: string | null }[] } }[]> };
    const pictures = seed.stops.en.flatMap((s) => [s.draft.meet?.word.picture, ...s.draft.words.map((w) => w.picture)]).filter((p): p is string => Boolean(p));
    expect(pictures.length).toBeGreaterThan(5);
    for (const p of pictures) expect(ICON_ART[p], p).toBeTruthy();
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

  it("goes in book order, and a letter is done when it is met, found and written", () => {
    expect(nextLetter({})?.letter).toBe("ក");
    const record = { ka: { meet: 1, find: 2, trace: 3 }, kha: { meet: 3, trace: 4 } };
    expect(stateOf(PATH_LETTERS[1], record)).toBe("started");
    expect(nextLetter(record)?.letter).toBe("ខ");
    expect(doneCount(record)).toBe(1);
  });

  it("puts a check stop after each group, as the book's review pages", () => {
    const stops = pathStops();
    expect(stops.filter((s) => s.kind === "check")).toHaveLength(7);
    expect(stops.slice(0, 6).map((s) => (s.kind === "letter" ? s.letter.letter : s.id))).toEqual(["ក", "ខ", "គ", "ឃ", "ង", "check-1"]);
    const group1 = Object.fromEntries(["ka", "kha", "ko", "kho", "ngo"].map((id) => [id, { meet: 1, find: 1, trace: 1 }]));
    expect(nextStop(group1)?.id).toBe("check-1");
    expect(nextStop({ ...group1, "check-1": { find: 2 } })?.id).toBe("ca");
  });

  it("asks fair questions: the answer among 2–3 others, never twice, and only what the phone can do", () => {
    const ka = PATH_LETTERS[0];
    const mute = { canHear: () => false, showsWord: () => false };
    const round = findRound([ka], PATH_LETTERS, new Set(), mute);
    expect(round).toHaveLength(4);
    for (const q of round) {
      expect(q.kind).toBe("same");
      expect(q.choices.filter((c) => c.id === "ka")).toHaveLength(1);
      expect(new Set(q.choices.map((c) => c.id)).size).toBe(q.choices.length);
      expect(q.choices.length).toBeGreaterThanOrEqual(3);
    }
    const full = findRound([ka], PATH_LETTERS, new Set(), { canHear: () => true, showsWord: () => true });
    expect(full.map((q) => q.kind)).toEqual(["hear", "same", "picture", "hear"]);
    const group = PATH_LETTERS.filter((l) => l.group === 1);
    const check = findRound(group, PATH_LETTERS, new Set(group.map((l) => l.id)), mute);
    expect(new Set(check.map((q) => q.answer.id))).toEqual(new Set(group.map((l) => l.id)));
  });

  it("merges two tablets' copies, keeping each step's first day", () => {
    expect(mergePath({ ka: { meet: 5 } }, { ka: { meet: 2, trace: 9 }, kha: { meet: 4 } })).toEqual({
      ka: { meet: 2, trace: 9 },
      kha: { meet: 4 },
    });
  });
});

/* Reading for ក and group 1's check, as the owner would publish it. */
const READ_KA: PublishedStop = {
  id: "ka",
  rev: 1,
  sounds: ["កា", "កិ"],
  words: [
    { text: "កោះ", help: { en: { meaning: "island", sayAs: "kaoh" } }, picture: "island", tiles: ["ក", "ោះ"] },
    { text: "កែ", help: { en: { meaning: "to fix", sayAs: "kae" } }, picture: null, tiles: ["ក", "ែ"] },
  ],
  sentences: [],
  build: [],
};
const READ_CHECK: PublishedStop = {
  id: "check-1",
  rev: 1,
  sounds: [],
  words: [],
  sentences: [{ text: "ខោ ចៅ។", help: {}, question: "Whose trousers?", choices: ["ចៅ", "ខែ"], answer: "ចៅ" }],
  build: [{ text: "ចេក", help: { en: { meaning: "banana" } }, picture: "banana", tiles: ["ច", "េ", "ក"] }],
};

describe("practice with a stop's reading", () => {
  it("a letter goes meet → practice to 100 → write → mastered, and marks find and read", () => {
    act(() => ReadContent.replace([READ_KA]));
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    const kinds = practiseToMastery([READ_KA]);
    // The stop's words are practised with its letter: no separate Read round.
    expect(kinds).toEqual(expect.arrayContaining(["readPick", "build"]));
    expect(screen.getByText("tracing ក — កង្កែប")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "can write it" }));
    fireEvent.click(screen.getByRole("button", { name: "leave tracing" }));

    expect(screen.getByRole("heading", { name: "You learned ក!" })).toBeTruthy();
    expect(KhmerPathProgress.all().ka).toMatchObject({ find: expect.any(Number), read: expect.any(Number), trace: expect.any(Number) });
    expect(LearningLog.all().filter((e) => e.type === "lesson_completed")).toHaveLength(1);
    const done = LearningLog.all({ skillId: KHMER_PATH_SKILL_ID }).find((e) => e.type === "lesson_completed") as unknown as { correctFirstTry: number; questionsAnswered: number };
    expect(done.correctFirstTry).toBe(done.questionsAnswered);
  });

  it("keeps a finished letter counted when its reading is published later, and practises it next", () => {
    act(() => {
      for (const step of ["meet", "find", "trace"] as const) KhmerPathProgress.mark("ka", step);
      ReadContent.replace([READ_KA]);
    });
    render(<KhmerPathPage onExit={() => {}} />);
    expect(screen.getByText("1 of 33 learned")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Next: ក/ }));
    expect(mastery()).toBeTruthy();
    practiseToMastery([READ_KA]);
    expect(KhmerPathProgress.all().ka?.read).toEqual(expect.any(Number));
    expect(screen.getByRole("heading", { name: "You learned ក!" })).toBeTruthy();
  });

  it("a check practises the unit's letters, words and sentences", () => {
    act(() => {
      for (const id of ["ka", "kha", "ko", "kho", "ngo"]) for (const step of ["meet", "find", "trace"] as const) KhmerPathProgress.mark(id, step);
      ReadContent.replace([READ_CHECK]);
    });
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /check what you learned/ }));
    const kinds = practiseToMastery([READ_CHECK]);
    expect(kinds).toEqual(expect.arrayContaining(["answer", "build"]));
    expect(kinds.some((k) => k === "same" || k === "hearLetter")).toBe(true);
    expect(KhmerPathProgress.all()["check-1"]).toMatchObject({ find: expect.any(Number), read: expect.any(Number) });
    fireEvent.click(screen.getByRole("button", { name: /Next letter: ច/ }));
    expect(screen.getByRole("button", { name: "Hear ច" })).toBeTruthy();
  });

  it("a wrong tile opens the why card, with the word in pieces", () => {
    act(() => {
      for (const step of ["meet", "find", "trace"] as const) KhmerPathProgress.mark("ka", step);
      ReadContent.replace([{ ...READ_KA, sounds: [], words: [{ text: "កែ", help: {}, picture: null, tiles: ["ក", "ែ"] }] }]);
    });
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Next: ក/ }));
    for (let i = 0; i < 6 && screen.getByTestId("practice-card").getAttribute("data-kind") !== "build"; i++) answerRight([READ_KA]);
    fireEvent.click(within(screen.getByRole("group")).getByRole("button", { name: "ែ" }));
    const card = screen.getByRole("dialog");
    expect(within(card).getByTestId("practice-why-parts").textContent).toContain("ក");
    expect(within(card).getByTestId("practice-why-parts").textContent).toContain("ែ");
  });
});

describe("the path from the course's units", () => {
  it("follows the order the Studio's units give, not the built-in one", () => {
    act(() =>
      ReadContent.replace([], [
        { id: "km-u1", order: 1, title: {}, tags: [], stops: ["kha", "ka", "ca", "cha", "check-1"] },
        { id: "km-u2", order: 2, title: {}, tags: [], stops: ["da", "check-2"] },
      ]),
    );
    render(<KhmerPathPage onExit={() => {}} />);
    expect(screen.getByRole("button", { name: /Start with ខ/ })).toBeTruthy();
  });
});

describe("a unit of vowels", () => {
  it("shows its published vowels under the unit's title, after the consonants", () => {
    const vaa = {
      id: "vaa",
      rev: 1,
      sounds: [],
      words: [],
      sentences: [],
      build: [],
      // Kept in the first Khmer Path's shape on purpose: content saved on a phone before languages had their own.
      meet: { symbol: "ា", name: "aa", hint: "aa, like the a in father", word: null },
    } as unknown as PublishedStop;
    act(() =>
      ReadContent.replace([vaa], [
        { id: "km-u1", order: 1, title: {}, tags: [], stops: ["ka", "check-1"] },
        { id: "km-u9", order: 9, title: { en: "Vowels 1", km: "ស្រៈ ១" }, tags: [], stops: ["vaa", "vi", "check-9"] },
      ]),
    );
    render(<KhmerPathPage onExit={() => {}} />);
    const section = screen.getByRole("region", { name: "Vowels 1" });
    expect(within(section).getByRole("button", { name: /^◌ា\./ })).toBeTruthy();
    expect(within(section).getByRole("button", { name: /Check/ })).toBeTruthy();
    expect(screen.getByText("0 of 2 learned")).toBeTruthy();
  });
});

describe("the Khmer Path page", () => {
  it("opens nothing until the learner registers, as a skill does; then Register is the big button", () => {
    reg.registered = false;
    render(<KhmerPathPage onExit={() => {}} />);
    expect(screen.queryByRole("button", { name: /Start with ក/ })).toBeNull();
    expect((screen.getByRole("button", { name: "ក. locked" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Register" }));
    expect(reg.register).toHaveBeenCalledWith("km");
  });

  it("opens letters in order once registered: the next waits for the one before", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    expect((screen.getByRole("button", { name: "ក. not started" }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole("button", { name: "ខ. locked" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("opens the next letter with one button, then writes it, and moves on", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    expect(screen.getByText("0 of 33 learned")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));

    // A child sees the letter and can hear it, but not the unchecked word or hint.
    expect(screen.getByRole("button", { name: "Hear ក" })).toBeTruthy();
    expect(screen.queryByText("កង្កែប")).toBeNull();
    expect(screen.queryByText(/Sounds like/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    expect(mastery()).toBeTruthy();
    practiseToMastery();
    expect(KhmerPathProgress.all().ka?.find).toEqual(expect.any(Number));
    expect(screen.getByText("tracing ក — កង្កែប")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "can write it" }));
    fireEvent.click(screen.getByRole("button", { name: "leave tracing" }));

    expect(screen.getByRole("heading", { name: "You learned ក!" })).toBeTruthy();
    expect(KhmerPathProgress.all().ka).toMatchObject({ meet: expect.any(Number), find: expect.any(Number), trace: expect.any(Number) });
    fireEvent.click(screen.getByRole("button", { name: /Next letter: ខ/ }));
    expect(screen.getByRole("button", { name: "Hear ខ" })).toBeTruthy();
  });

  it("counts the letter written only when the trace ladder says the child can write it", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    practiseToMastery();
    fireEvent.click(screen.getByRole("button", { name: "pass a step" }));
    fireEvent.click(screen.getByRole("button", { name: "leave tracing" }));
    expect(screen.getByRole("button", { name: "Hear ក" })).toBeTruthy();
    expect(KhmerPathProgress.all().ka?.trace).toBeUndefined();
  });

  it("marks a letter written that the child already learned to write in Trace", () => {
    act(() => {
      TraceProgress.set("km-a3-kha", { step: "big", passes: 0, fails: 0, status: "learned", best: {}, updatedAt: 1 } as never);
    });
    render(<KhmerPathPage onExit={() => {}} />);
    expect(KhmerPathProgress.all().kha?.trace).toEqual(expect.any(Number));
    expect(KhmerPathProgress.all().ka?.trace).toBeUndefined();
  });

  it("logs each practice as Learn Khmer, every answer logged, so it shows in the journal and reports", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    answerWrong();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    practiseToMastery();
    const log = LearningLog.all({ skillId: KHMER_PATH_SKILL_ID });
    const types = log.map((e) => e.type);
    expect(types.filter((t) => t === "lesson_started")).toHaveLength(1);
    const answers = log.filter((e) => e.type === "answer_submitted") as Array<{ correct: boolean }>;
    expect(answers[0]).toMatchObject({ correct: false });
    expect(types.filter((t) => t === "question_presented")).toHaveLength(answers.length);
    const done = log.find((e) => e.type === "lesson_completed") as { correctFirstTry: number; questionsAnswered: number; lessonId: string; activityId: string; conceptKey: string };
    expect(done).toMatchObject({ questionsAnswered: answers.length, correctFirstTry: answers.length - 1, lessonId: "khmer-path:ka", activityId: "find", conceptKey: "khmer-letters" });
  });

  it("logs nothing for opening a round and leaving at once", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(LearningLog.all({ skillId: KHMER_PATH_SKILL_ID })).toEqual([]);
  });

  it("shows an author the word and hint, marked as needing a check", () => {
    render(<KhmerPathPage onExit={() => {}} isAuthor />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
    expect(screen.getByText("កង្កែប")).toBeTruthy();
    expect(screen.getByText(/Sounds like k, like the k in skip/)).toBeTruthy();
    expect(screen.getByText("Needs a Khmer check")).toBeTruthy();
  });

  it("a wrong letter costs 8 and opens the why card; practice goes on to 100", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    answerRight();
    answerWrong();
    expect(screen.getByRole("progressbar", { name: "Mastery" }).getAttribute("aria-valuenow")).toBe("7");
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    practiseToMastery();
    expect(screen.getByText("tracing ក — កង្កែប")).toBeTruthy();
    expect(LearningLog.all().filter((e) => e.type === "lesson_completed")).toHaveLength(1);
  });

  it("finishes a letter that has no tracing yet once it is met and found", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    act(() => {
      for (const id of ["ka", "kha", "ko", "kho"]) for (const step of ["meet", "find", "trace"] as const) KhmerPathProgress.mark(id, step);
    });
    fireEvent.click(screen.getByRole("button", { name: /Next: ង/ }));
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    practiseToMastery();
    expect(screen.getByRole("heading", { name: "You learned ង!" })).toBeTruthy();
  });

  it("opens the group's check after its last letter, and moves on to the next group", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    act(() => {
      for (const id of ["ka", "kha", "ko", "kho", "ngo"]) for (const step of ["meet", "find", "trace"] as const) KhmerPathProgress.mark(id, step);
    });
    fireEvent.click(screen.getByRole("button", { name: /check what you learned/ }));
    expect(screen.getByText("Check: ក ខ គ ឃ ង")).toBeTruthy();
    practiseToMastery();
    expect(KhmerPathProgress.all()["check-1"]?.find).toEqual(expect.any(Number));
    expect(LearningLog.all().filter((e) => e.type === "lesson_completed")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Next letter: ច/ }));
    expect(screen.getByRole("button", { name: "Hear ច" })).toBeTruthy();
  });
});

describe("studying fast", () => {
  const all = () => PATH_LETTERS.slice(0, 10);
  const settings = { canHear: () => true, showsWord: () => true };

  it("brings a missed letter back into a later check, once", () => {
    const [ka, , , , , ca, cha, co, cho, nyo] = all();
    const round = findRound([ca, cha, co, cho, nyo], all(), new Set(), settings, [ka]);
    expect(round.filter((q) => q.answer.id === "ka")).toHaveLength(1);
    for (const l of [ca, cha, co, cho, nyo]) expect(round.some((q) => q.answer.id === l.id)).toBe(true);
    expect(findRound([ca, cha, co, cho, nyo], all(), new Set(), settings).map((q) => q.answer.id)).toEqual(
      findRound([ca, cha, co, cho, nyo], all(), new Set(), settings, []).map((q) => q.answer.id),
    );
  });

  it("remembers a letter tapped wrong first, and asks it again in the next unit's check", () => {
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    answerWrong();
    expect(Missed.recent("km", 3)).toEqual(["ka"]);
    cleanup();
    act(() => {
      for (const id of ["ka", "kha", "ko", "kho", "ngo", "ca", "cha", "co", "cho", "nyo"]) for (const step of ["meet", "find", "trace"] as const) KhmerPathProgress.mark(id, step);
      KhmerPathProgress.mark("check-1", "find");
    });
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /check what you learned/ }));
    const asked: string[] = [];
    for (let i = 0; i < 20 && mastery(); i++) {
      asked.push(wantedLetter());
      answerRight();
    }
    expect(asked).toContain("ក");
    expect(Missed.recent("km", 3)).toEqual([]);
  });
});

/* A small English course for Khmer-speaking children: help is in Khmer. */
const EN: CourseInfo = {
  id: "en",
  language: "en",
  help: ["km"],
  tiles: "letters",
  classes: [
    { id: "consonant", name: { en: "Consonants" } },
    { id: "vowel", name: { en: "Vowels" } },
  ],
  title: { en: "Letters and sounds" },
};
const enStop = (id: string, symbol: string, kind: string, word: string, meaning: string): PublishedStop =>
  ({
    id,
    rev: 1,
    symbol,
    kind,
    title: { en: symbol },
    steps: ["meet", "find"],
    meet: { help: { km: { sayAs: `${symbol}-km`, hint: `hint-${symbol}` } }, word: { text: word, help: { km: { meaning, audio: `clip-${word}` } }, picture: null, audio: null }, ok: true },
    sounds: [],
    soundAudio: {},
    words: [],
    build: [],
    sentences: [],
    note: "",
  }) as unknown as PublishedStop;

function openEnglish(info: CourseInfo = EN, stops = [enStop("en-s", "s", "consonant", "sun", "ព្រះអាទិត្យ"), enStop("en-t", "t", "consonant", "top", "កំពូល"), enStop("en-a", "a", "vowel", "ant", "ស្រមោច"), enStop("en-p", "p", "consonant", "pan", "ខ្ទះ")]) {
  act(() => ReadContent.replace(stops, [{ id: "en-u1", order: 1, title: { en: "s a t p" }, tags: [], stops: [...stops.map((s) => s.id), "check-1"] }], info.id, info));
  const view = { ...info, units: ReadContent.units(info.id), content: ReadContent.all(info.id) };
  return render(<KhmerPathPage onExit={() => {}} course={view} />);
}

describe("a course in another language", () => {
  it("plays on the same path, in its own language, with help in the learner's", () => {
    PreferencesAPI.update({ language: "km" });
    openEnglish();
    fireEvent.click(screen.getAllByRole("button", { name: /^s\./ })[0]);
    const big = screen.getByTestId("meet-symbol");
    expect(big.getAttribute("lang")).toBe("en");
    expect(screen.getByTestId("meet-hint").textContent).toContain("hint-s");
    expect(screen.getByText("ព្រះអាទិត្យ")).toBeTruthy();
  });

  it("is headed by the course's own title, not Learn Khmer", () => {
    openEnglish();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Letters and sounds");
  });

  it("reads aloud in the course's language, and a meaning in its own", () => {
    PreferencesAPI.update({ language: "km" });
    openEnglish();
    fireEvent.click(screen.getAllByRole("button", { name: /^s\./ })[0]);
    fireEvent.click(screen.getByTestId("meet-symbol").closest("button")!);
    expect(speech.any.some(([text, lang]) => text === "s" && lang === "en")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /ព្រះអាទិត្យ/ }));
    expect(speech.any).toContainEqual(["ព្រះអាទិត្យ", "km", "clip-sun"]);
  });

  it("says a letter by its sound name, recorded in the Language Studio", () => {
    soundNames.en = { voices: { s: "clip-sss" }, names: { s: "sss" } };
    openEnglish();
    fireEvent.click(screen.getAllByRole("button", { name: /^s\./ })[0]);
    expect(speech.any).toContainEqual(["sss", "en", "clip-sss"]);
    soundNames.en = { voices: {}, names: {} };
  });

  it("finds a consonant among consonants, never a vowel", () => {
    openEnglish();
    fireEvent.click(screen.getAllByRole("button", { name: /^s\./ })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    for (let i = 0; i < 20 && mastery(); i++) {
      expect(within(screen.getByRole("group")).queryByRole("button", { name: "a" })).toBeNull();
      answerRight();
    }
  });

  it("keeps a Khmer reader on the Khmer course free of English hints, as before", () => {
    PreferencesAPI.update({ language: "km" });
    render(<KhmerPathPage onExit={() => {}} isAuthor />);
    fireEvent.click(screen.getAllByRole("button")[1]);
    expect(screen.getByTestId("meet-symbol").textContent).toBe("ក");
    expect(screen.queryByTestId("meet-hint")).toBeNull();
    expect(screen.queryByText(/kaw/)).toBeNull();
  });

  it("a mastered stop opened again practises from 0 and stays done", () => {
    openEnglish();
    fireEvent.click(screen.getAllByRole("button", { name: /^s\./ })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    practiseToMastery();
    const found = KhmerPathProgress.forCourse("en").all()["en-s"]?.find;
    expect(found).toEqual(expect.any(Number));
    fireEvent.click(screen.getByRole("button", { name: "All letters" }));
    fireEvent.click(screen.getAllByRole("button", { name: /^s\./ })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    expect(mastery()?.getAttribute("aria-valuenow")).toBe("0");
    expect(KhmerPathProgress.forCourse("en").all()["en-s"]?.find).toBe(found);
  });

  it("Mastered uncovers one piece of the unit's prize per mastered stop", () => {
    act(() => KhmerPathProgress.forCourse("en").mark("en-t", "meet"));
    openEnglish();
    fireEvent.click(screen.getAllByRole("button", { name: /^s\./ })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    practiseToMastery();
    expect(screen.getByRole("img", { name: "Prize picture: 1 of 5 pieces" })).toBeTruthy();
    expect(screen.getByText("Finish 4 more to see the whole picture")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Next letter: t/ }));
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    practiseToMastery();
    expect(screen.getByRole("img", { name: "Prize picture: 2 of 5 pieces" })).toBeTruthy();
    expect(screen.getByText("Finish 3 more to see the whole picture")).toBeTruthy();
  });

  it("shows a course with no help languages without empty hint lines", () => {
    const fr = { ...EN, id: "fr", language: "fr", help: [] };
    openEnglish(fr, [enStop("fr-s", "s", "consonant", "soleil", "sun")]);
    fireEvent.click(screen.getAllByRole("button", { name: /^s\./ })[0]);
    expect(screen.getByText("soleil")).toBeTruthy();
    expect(screen.queryByTestId("meet-hint")).toBeNull();
    expect(screen.queryByText("sun")).toBeNull();
    expect(screen.getByRole("button", { name: /soleil/ })).toBeTruthy();
  });
});

describe("meeting a letter with several key words", () => {
  const kw = (text: string, meaning: string, picture: string | null) => ({ text, help: { en: { meaning } }, picture, tiles: [] });
  const KA_KEYS: PublishedStop = { ...READ_KA, meet: { help: {}, word: kw("កង្កែប", "frog", "frog"), more: [kw("កាត", "card", null), kw("កូន", "child", null)] } };
  const openMeet = () => {
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
  };

  it("lets the child pick one, and meets them with it from then on", () => {
    act(() => ReadContent.replace([KA_KEYS]));
    openMeet();
    expect(screen.getByTestId("meet-pick")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pick កូន" }));
    expect(screen.queryByTestId("meet-pick")).toBeNull();
    expect(screen.getByRole("button", { name: /Hear កូន/ })).toBeTruthy();

    cleanup();
    openMeet();
    expect(screen.queryByTestId("meet-pick")).toBeNull();
    expect(screen.getByRole("button", { name: /Hear កូន/ })).toBeTruthy();
  });

  it("picks the recommended word after 4 seconds with no tap", () => {
    act(() => ReadContent.replace([KA_KEYS]));
    openMeet();
    expect(screen.getByText("Picked for you in 4…")).toBeTruthy();
    for (let i = 0; i < 4; i++) act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByTestId("meet-pick")).toBeNull();
    const shown = ["កង្កែប", "កាត", "កូន"].filter((w) => screen.queryByRole("button", { name: new RegExp(`Hear ${w}`) }));
    expect(shown).toHaveLength(1);
  });
});

describe("the letter's card", () => {
  const openKa = () => {
    render(<KhmerPathPage onExit={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Start with ក/ }));
  };

  it("says the letter once, not again each time the page re-renders", () => {
    openKa();
    const said = voices.said.filter((u) => u === "ក").length;
    expect(said).toBe(1);
    act(() => KhmerPathProgress.forCourse("km").mark("kha", "meet"));
    act(() => KhmerPathProgress.forCourse("km").mark("ko", "meet"));
    expect(voices.said.filter((u) => u === "ក").length).toBe(said);
  });

  it("opens a short quiz, then shows its score on the card", () => {
    openKa();
    fireEvent.click(screen.getByRole("button", { name: "Quiz" }));
    expect(screen.getByText("Quiz: ក")).toBeTruthy();
    for (let i = 0; i < 5; i++) answerRight();
    expect(screen.getByTestId("meet-symbol").textContent).toBe("ក");
    expect(screen.getByRole("button", { name: /Quiz · 5\/5/ })).toBeTruthy();
    // A quiz is not practice: the meter is not moved and nothing is marked found.
    expect(PracticeScores.get("km", "ka")).toBe(0);
    expect(KhmerPathProgress.all().ka?.find).toBeUndefined();
  });

  it("writes the letter from Trace, then comes back to the card", () => {
    openKa();
    fireEvent.click(screen.getByRole("button", { name: "Trace" }));
    expect(screen.getByText(/^tracing ក/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "leave tracing" }));
    expect(screen.getByTestId("meet-symbol").textContent).toBe("ក");
  });
});
