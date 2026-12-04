import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LetterClass, StudioStop, StudioUnit, UnitIn } from "./studioApi";

const units: StudioUnit[] = [
  { id: "km-u1", course: "km", order: 1, title: { km: "ក ខ" }, stops: ["ka", "kha", "check-1"], tags: [{ framework: "moeys", stage: "Grade 1", code: "", label: "" }], published: true, publishedAt: null, updatedAt: null, problems: [] },
  { id: "km-u2", course: "km", order: 2, title: { km: "ច ឆ" }, stops: ["ca", "check-2"], tags: [], published: false, publishedAt: null, updatedAt: null, problems: [] },
];
const stop = (id: string, draft: Partial<StudioStop["draft"]> = {}): StudioStop => ({
  id,
  draft: { sounds: [], soundsOk: false, words: [], sentences: [], build: [], note: "", ...draft },
  rev: 0,
  publishedRev: null,
  publishedAt: null,
  updatedAt: "",
  changed: false,
});

const api = vi.hoisted(() => ({
  courses: vi.fn(),
  createCourse: vi.fn(),
  saveCourse: vi.fn(),
  publishCourse: vi.fn(),
  unpublishCourse: vi.fn(),
  units: vi.fn(),
  saveUnit: vi.fn(),
  publishUnit: vi.fn(),
  unpublishUnit: vi.fn(),
  unitStops: vi.fn(),
  courseStops: vi.fn(),
  saveStop: vi.fn(),
  publishStop: vi.fn(),
  unpublishStop: vi.fn(),
}));
vi.mock("./studioApi", () => ({ PathStudioAPI: api }));
const voice = vi.hoisted(() => ({ speaks: true }));
vi.mock("../../library/voice", () => ({
  say: vi.fn(async () => true),
  sayAny: vi.fn(async () => true),
  canSpeak: () => voice.speaks,
  canSpeakAny: () => voice.speaks,
  stop: vi.fn(),
}));
vi.mock("../../soundNames/store", () => ({ sayUnit: vi.fn(async () => true), useSoundNames: () => ({ voices: {}, names: {} }), SoundNames: { clipFor: () => undefined, spoken: (_c: string, u: string) => u } }));
vi.mock("../../trace/data/shelf", () => ({ useTraceShelf: () => ({ bundles: {}, collections: [], checkedAt: 0 }) }));
vi.mock("./PicturePicker", () => ({
  PicturePicker: ({ label, onChange }: { label: string; onChange(picture: string): void }) =>
    <button type="button" onClick={() => onChange(PHOTO)}>Change picture for {label}</button>,
}));
const CLIP = "c".repeat(64);
const PHOTO = "photo-" + "e".repeat(64);
const ai = vi.hoisted(() => ({ geminiClip: vi.fn(), generateBookImage: vi.fn(), uploadAiPicture: vi.fn() }));
vi.mock("./ClipControls", async (importOriginal) => ({ ...(await importOriginal<typeof import("./ClipControls")>()), geminiClip: ai.geminiClip }));
vi.mock("../../library/imageGenerationApi", () => ({ generateBookImage: ai.generateBookImage, cropToShape: async (b: Blob) => b }));
vi.mock("../../library/photos", () => ({ uploadAiPicture: ai.uploadAiPicture }));
const drafts = vi.hoisted(() => ({ suggest: vi.fn() }));
vi.mock("./aiSuggest", async (importOriginal) => ({ ...(await importOriginal<typeof import("./aiSuggest")>()), suggest: drafts.suggest }));

import { KhmerPathStudio } from "./KhmerPathStudio";
import { StudioCache } from "./studioCache";
import { LearningLog } from "../../lib/learning";

/** Go to one of a stop's steps (Content, Help, Pictures, Voice, Preview, Publish). */
const goTo = (step: string) => fireEvent.click(within(screen.getByRole("list", { name: "Stop steps" })).getByRole("button", { name: new RegExp(step) }));

const KM = { id: "km", language: "km", help: ["en"], title: { en: "Learn Khmer" }, tiles: "khmer" as const, classes: [] as LetterClass[], order: 1, published: true };

beforeEach(() => {
  vi.clearAllMocks();
  voice.speaks = true;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  api.courses.mockResolvedValue({ courses: [KM], canPublish: true });
  api.units.mockResolvedValue({ units, canPublish: true });
  api.saveUnit.mockImplementation(async (_c: string, id: string, body: UnitIn) => ({ ...units[0], ...body, id }));
  localStorage.clear();
  StudioCache.reset();
  api.courseStops.mockResolvedValue({ stops: [stop("ka"), stop("aa", { title: { en: "aa" }, symbol: "ា" })] });
  api.unitStops.mockResolvedValue({ stops: [stop("ka"), stop("aa", { title: { en: "aa" }, symbol: "ា", meet: { help: { en: { sayAs: "aa" } }, word: null, ok: false } })], problems: { ka: ["x"] } });
  api.saveStop.mockImplementation(async (_c: string, id: string, draft: StudioStop["draft"]) => stop(id, draft));
  ai.geminiClip.mockResolvedValue(CLIP);
  ai.generateBookImage.mockResolvedValue(new Blob(["x"]));
  ai.uploadAiPicture.mockResolvedValue(PHOTO);
});

describe("the path Studio", () => {
  it("opens the only course straight away, lists its units with their tags, and reorders them", async () => {
    render(<KhmerPathStudio />);
    expect(await screen.findByText("ក ខ")).toBeTruthy();
    expect(screen.getByText("MoEYS Grade 1")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Move down" })[0]);
    await waitFor(() => expect(api.saveUnit).toHaveBeenCalledTimes(2));
    expect(api.saveUnit.mock.calls.map((c) => [c[1], c[2].order])).toEqual([
      ["km-u1", 2],
      ["km-u2", 1],
    ]);
  });

  it("adds a unit with the next free id, after the last one", async () => {
    render(<KhmerPathStudio />);
    await screen.findByText("ក ខ");
    fireEvent.click(screen.getByRole("button", { name: "Add a unit" }));
    await waitFor(() => expect(api.saveUnit).toHaveBeenCalled());
    expect(api.saveUnit.mock.calls[0].slice(0, 2)).toEqual(["km", "km-u3"]);
    expect(api.saveUnit.mock.calls[0][2]).toMatchObject({ order: 3, stops: [] });
  });

  it("edits a unit's stops and curriculum tags, then saves them", async () => {
    render(<KhmerPathStudio />);
    fireEvent.click(await screen.findByText("ក ខ"));
    fireEvent.change(await screen.findByLabelText("New stop id"), { target: { value: "AA" } });
    fireEvent.click(screen.getByRole("button", { name: "Add stop" }));
    fireEvent.click(screen.getByRole("button", { name: "Add a curriculum tag" }));
    fireEvent.change(screen.getAllByLabelText("Code")[1], { target: { value: "1Rw.01" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.saveUnit).toHaveBeenCalled());
    const body = api.saveUnit.mock.calls[0][2] as UnitIn;
    expect(body.stops).toEqual(["ka", "kha", "check-1", "aa"]);
    expect(body.tags[1]).toMatchObject({ framework: "cambridge", code: "1Rw.01" });
  });

  it("opens a stop, shows only its chosen steps' content, and saves the steps", async () => {
    api.units.mockResolvedValue({ units: [{ ...units[0], stops: ["ka", "aa"] }], canPublish: true });
    render(<KhmerPathStudio />);
    fireEvent.click(await screen.findByText("ក ខ"));
    fireEvent.click(await screen.findByText("aa"));
    // A new kind of stop: its symbol is edited with its meeting.
    expect(await screen.findByLabelText("Symbol")).toBeTruthy();
    expect(screen.getByText("Words")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Read", pressed: true }));
    fireEvent.click(screen.getByRole("button", { name: "Find", pressed: true }));
    fireEvent.click(screen.getByRole("button", { name: "Spell", pressed: true }));
    expect(screen.queryByText("Words")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.saveStop).toHaveBeenCalled());
    expect(api.saveStop.mock.calls[0][2].steps).toEqual(["meet", "write"]);
  });

  it("makes a new course in a chosen language, not live, and opens it", async () => {
    const fr = { ...KM, id: "fr", language: "fr", help: ["km"], title: { fr: "Le français" }, tiles: "letters" as const, published: false };
    api.createCourse.mockResolvedValue(fr);
    render(<KhmerPathStudio />);
    await screen.findByText("ក ខ");
    fireEvent.click(screen.getByRole("button", { name: "All courses" }));
    fireEvent.click(screen.getByRole("button", { name: "New course" }));
    fireEvent.change(screen.getByLabelText("Language the course teaches"), { target: { value: "fr" } });
    // Help languages: English is ticked for a new course; this one helps Khmer readers instead.
    fireEvent.click(screen.getByRole("checkbox", { name: "English" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Khmer · ខ្មែរ" }));
    fireEvent.change(screen.getByLabelText("Title in French · Français"), { target: { value: "Le français" } });
    api.courses.mockResolvedValue({ courses: [KM, fr], canPublish: true });
    api.units.mockResolvedValue({ units: [], canPublish: true });
    fireEvent.click(screen.getByRole("button", { name: "Create course" }));
    await waitFor(() => expect(api.createCourse).toHaveBeenCalledWith(expect.objectContaining({ language: "fr", help: ["km"], tiles: "letters", title: { fr: "Le français" } })));
    expect(await screen.findByRole("heading", { name: "Le français" })).toBeTruthy();
    await waitFor(() => expect(api.units).toHaveBeenLastCalledWith("fr"));
  });

  const openLesson = async (draft: Record<string, unknown>, course = KM, problems: string[] = []) => {
    api.courses.mockResolvedValue({ courses: [course], canPublish: true });
    api.units.mockResolvedValue({ units: [{ ...units[0], stops: ["g1l040"] }], canPublish: true });
    api.unitStops.mockResolvedValue({ stops: [stop("g1l040", { title: { en: "Book lesson 42" }, steps: ["read"], ...draft } as Partial<StudioStop["draft"]>)], problems: { g1l040: problems } });
    render(<KhmerPathStudio />);
    fireEvent.click(await screen.findByText("ក ខ"));
    fireEvent.click(await screen.findByText("Book lesson 42"));
    await screen.findByLabelText("Symbol");
  };

  it("opens a stop saved in the first Khmer Path's shape, and saves it as text and help", async () => {
    await openLesson({ words: [{ km: "កោះ", en: "island", say: "kaoh", tiles: [], ok: true }] });
    expect((screen.getByLabelText("Khmer · ខ្មែរ") as HTMLInputElement).value).toBe("កោះ");
    goTo("Help");
    fireEvent.change(screen.getByLabelText("Meaning in English"), { target: { value: "isle" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.saveStop).toHaveBeenCalled());
    const word = api.saveStop.mock.calls[0][2].words[0];
    expect(word).toEqual({ text: "កោះ", help: { en: { meaning: "isle", sayAs: "kaoh" } }, tiles: [], ok: false });
  });

  it("asks for help in each of the course's help languages", async () => {
    const word = { text: "ខែ", help: {}, tiles: [], ok: false };
    await openLesson({ words: [word] }, { ...KM, help: ["en", "fr"] });
    goTo("Help");
    expect(screen.getByLabelText("Meaning in English")).toBeTruthy();
    expect(screen.getByLabelText("Meaning in French · Français")).toBeTruthy();
    expect(screen.getByLabelText("Sounds like (for French · Français readers)")).toBeTruthy();
  });

  it("has no help fields for a course without help languages", async () => {
    await openLesson({ words: [{ text: "ខែ", help: {}, tiles: [], ok: false }] }, { ...KM, help: [] });
    goTo("Help");
    expect(screen.queryByLabelText(/^Meaning in/)).toBeNull();
  });

  it("splits a word into tiles by the course's rule", async () => {
    await openLesson({ words: [{ text: "ចេក", help: {}, tiles: [], ok: false }] });
    fireEvent.click(screen.getByRole("button", { name: "Split ចេក into tiles" }));
    expect((screen.getByLabelText("Tiles") as HTMLInputElement).value).toBe("ច · េ · ក");
  });

  it("edits a stop's title, symbol and letter kind", async () => {
    const classes = [{ id: "1", name: { en: "Series 1" } }, { id: "2", name: { en: "Series 2" } }];
    await openLesson({ symbol: "កក" }, { ...KM, classes });
    fireEvent.change(screen.getByLabelText("Title in English"), { target: { value: "Ice" } });
    fireEvent.change(screen.getByLabelText("Letter kind"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.saveStop).toHaveBeenCalled());
    expect(api.saveStop.mock.calls[0][2]).toMatchObject({ title: { en: "Ice" }, symbol: "កក", kind: "2" });
  });

  it("voices every missing item in a unit with Gemini, stop by stop, and saves each stop", async () => {
    const word = (text: string, extra = {}) => ({ text, help: {}, tiles: [], ok: true, ...extra });
    api.units.mockResolvedValue({ units: [{ ...units[0], stops: ["ka", "kha"] }], canPublish: true });
    api.unitStops.mockResolvedValue({
      stops: [
        stop("ka", { steps: ["find"], words: [word("កោះ"), word("កែ", { audio: CLIP })] }),
        stop("kha", { steps: ["find"], words: [word("ខែ", { help: { en: { meaning: "moon" } } })] }),
      ],
      problems: {},
    });
    render(<KhmerPathStudio />);
    fireEvent.click(await screen.findByText("ក ខ"));
    fireEvent.click(await screen.findByRole("button", { name: "Make 3 missing voices for this unit" }));
    await waitFor(() => expect(api.saveStop).toHaveBeenCalledTimes(2));
    expect(ai.geminiClip.mock.calls).toEqual([
      ["កោះ", "km"],
      ["ខែ", "km"],
      ["moon", "en"],
    ]);
    const kha = api.saveStop.mock.calls[1][2].words[0];
    // A voice Gemini made is checked again, like any AI work.
    expect(kha).toMatchObject({ audio: CLIP, help: { en: { meaning: "moon", audio: CLIP } }, ok: false });
  });

  it("voices a help meaning in its own language and keeps it there", async () => {
    await openLesson({ words: [{ text: "ខែ", audio: CLIP, help: { en: { meaning: "moon" } }, tiles: [], ok: true }] });
    goTo("Voice");
    fireEvent.click(screen.getByRole("button", { name: "Make 1 missing voices with Gemini" }));
    await screen.findByText("Made 1 voices. Save to keep them.");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.saveStop).toHaveBeenCalled());
    expect(ai.geminiClip).toHaveBeenCalledWith("moon", "en");
    expect(api.saveStop.mock.calls[0][2].words[0]).toMatchObject({ audio: CLIP, help: { en: { meaning: "moon", audio: CLIP } }, ok: false });
  });

  it("shows one Voice row and makes one recording for a word shared by Meet and Read", async () => {
    const egret = { text: "កុក", help: { en: { meaning: "egret", audio: CLIP } }, picture: "bird", tiles: ["ក", "ុ", "ក"], ok: true };
    await openLesson({
      steps: ["meet", "read"],
      meet: { help: {}, word: egret, ok: true },
      words: [egret],
    });
    goTo("Voice");
    expect(screen.getAllByText("English: egret")).toHaveLength(1);
    expect(screen.getByText("Used in Meet and Read")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Make 1 missing voices with Gemini" }));
    await screen.findByText("Made 1 voices. Save to keep them.");
    expect(ai.geminiClip.mock.calls).toEqual([["កុក", "km"]]);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.saveStop).toHaveBeenCalled());
    const saved = api.saveStop.mock.calls[0][2];
    expect(saved.meet.word.audio).toBe(CLIP);
    expect(saved.words[0].audio).toBe(CLIP);
  });

  it("makes the missing pictures with AI, from the word and its meaning, and asks for them to be checked", async () => {
    await openLesson({ steps: ["find"], words: [{ text: "ខែ", audio: CLIP, help: { en: { meaning: "moon" } }, tiles: [], ok: true }] });
    goTo("Pictures");
    fireEvent.click(screen.getByRole("button", { name: "Make 1 missing pictures with AI" }));
    await screen.findByText("Made 1 pictures. Save to keep them.");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.saveStop).toHaveBeenCalled());
    expect(ai.generateBookImage.mock.calls[0][0]).toContain("ខែ (moon)");
    expect(api.saveStop.mock.calls[0][2].words[0]).toMatchObject({ picture: PHOTO, ok: false });
  });

  it("edits shared Meet and Read help and pictures once per word", async () => {
    const egret = { text: "កុក", help: { en: { meaning: "egret", sayAs: "kok" } }, picture: "bird", tiles: ["ក", "ុ", "ក"], ok: true };
    await openLesson({
      steps: ["meet", "read"],
      meet: { help: {}, word: { text: "កង្កែប", help: { en: { meaning: "frog" } }, picture: "frog", tiles: [] }, more: [egret], ok: true },
      words: [egret],
    });
    goTo("Help");
    const meaning = screen.getByDisplayValue("egret");
    meaning.focus();
    fireEvent.change(meaning, { target: { value: "white egret" } });
    expect(document.activeElement).toBe(meaning);

    goTo("Pictures");
    fireEvent.click(screen.getByRole("button", { name: "Change picture for white egret" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.saveStop).toHaveBeenCalled());
    const saved = api.saveStop.mock.calls[0][2];
    const expected = { text: "កុក", help: { en: { meaning: "white egret", sayAs: "kok" } }, picture: PHOTO };
    expect(saved.meet.more[0]).toMatchObject(expected);
    expect(saved.words[0]).toMatchObject(expected);
    expect(saved.meet.word.picture).toBe("frog");
  });

  it("filters a unit's stops to those missing pictures, and finds one by name", async () => {
    const word = (picture: string | null) => ({ text: "ក", help: {}, picture, tiles: [], ok: false });
    api.units.mockResolvedValue({ units: [{ ...units[0], stops: ["ka", "kha"] }], canPublish: true });
    api.unitStops.mockResolvedValue({
      stops: [stop("ka", { title: { en: "Ka" }, steps: ["find"], words: [word("island")] }), stop("kha", { title: { en: "Kha" }, steps: ["find"], words: [word(null)] })],
      problems: {},
    });
    render(<KhmerPathStudio />);
    fireEvent.click(await screen.findByText("ក ខ"));
    expect(await screen.findByText("Ka")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Missing pictures" }));
    expect(screen.queryByText("Ka")).toBeNull();
    expect(screen.getByText("Kha")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    fireEvent.change(screen.getByLabelText("Search stops"), { target: { value: "ka" } });
    expect(screen.getByText("Ka")).toBeTruthy();
    expect(screen.queryByText("Kha")).toBeNull();
  });

  it("counts what is left across the whole course, and opens a stop from the count in its unit", async () => {
    const word = (picture: string | null) => ({ text: "ក", help: {}, picture, tiles: [], ok: false });
    const kha = stop("kha", { title: { en: "Kha" }, steps: ["find"], words: [word(null)] });
    const ca = { ...stop("ca", { title: { en: "Ca" }, steps: ["find"], words: [word("island")] }), publishedRev: 1 };
    api.courseStops.mockResolvedValue({ stops: [stop("ka", { title: { en: "Ka" }, steps: ["find"], words: [word("island")] }), kha, ca], problems: { ka: [], kha: ["x"], ca: [] } });
    api.unitStops.mockResolvedValue({ stops: [stop("ka"), kha], problems: { kha: ["x"] } });
    render(<KhmerPathStudio />);
    const list = await screen.findByRole("region", { name: "What's left before this course can go live" });
    expect(within(list).getByText("5 stops · 1 of 2 units live")).toBeTruthy();
    await within(list).findByRole("button", { name: /Live 1/ });
    // ca is live, ka is ready; kha, check-1 and check-2 (no draft yet) are not checked; only kha lacks a picture.
    expect(within(list).getByRole("button", { name: /Ready 1/ })).toBeTruthy();
    expect(within(list).getByRole("button", { name: /Not checked 3/ })).toBeTruthy();
    // Every word here has no recording yet.
    expect(within(list).getByRole("button", { name: /Missing voices 3/ })).toBeTruthy();
    fireEvent.click(within(list).getByRole("button", { name: /Missing pictures 1/ }));
    const missing = within(list).getByRole("list", { name: "Missing pictures" });
    expect(within(missing).getByText("Kha")).toBeTruthy();
    expect(within(missing).getByText("ក ខ")).toBeTruthy();
    fireEvent.click(within(missing).getByRole("button", { name: /Kha/ }));
    // The stop's own editor, in its unit, once the unit's stops are in.
    expect(await screen.findByRole("list", { name: "Stop steps" })).toBeTruthy();
    expect(api.unitStops).toHaveBeenCalledWith("km", "km-u1");
  });

  it("walks a stop from Content to Publish, and Publish lists what is still missing", async () => {
    await openLesson({ words: [{ text: "ខែ", help: {}, tiles: [], ok: false }] }, KM, ["A word has no picture."]);
    for (const heading of ["Help", "Pictures", "Voice", "Preview", "Publish"]) {
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
      expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
    }
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(screen.getByText("A word has no picture.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Publish" })).toHaveProperty("disabled", true);
    goTo("Content");
    expect(screen.getByLabelText("Khmer · ខ្មែរ")).toBeTruthy();
  });

  const MEET = {
    symbol: "ក",
    steps: ["meet", "find"],
    meet: { help: { en: { sayAs: "kaw", hint: "k, like the k in skip" } }, word: { text: "កង្កែប", help: { en: { meaning: "frog" } }, picture: null, tiles: [] }, ok: true },
  };

  it("previews a stop on the child's real screens, and records nothing", async () => {
    localStorage.clear();
    LearningLog.clear();
    await openLesson(MEET);
    goTo("Preview");
    expect(screen.getByRole("button", { name: "Hear ក" })).toBeTruthy();
    expect(screen.getByText(/Sounds like k, like the k in skip/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    const choice = within(screen.getByRole("group", { name: "Choose an answer" })).getAllByRole("button")[0];
    fireEvent.click(choice);
    expect(LearningLog.all()).toEqual([]);
    expect(Object.keys(localStorage).filter((k) => k.startsWith("koda_khmer_path") || k.startsWith("koda_path_missed") || k.startsWith("koda_path_practice"))).toEqual([]);
  });

  it("previews practice with the course's other letters as wrong answers, not one lone choice", async () => {
    api.courseStops.mockResolvedValue({ stops: [stop("ka"), stop("kha", { symbol: "ខ" }), stop("ko", { symbol: "គ" })] });
    await openLesson(MEET);
    goTo("Preview");
    fireEvent.click(screen.getByRole("button", { name: /Practise to 100/ }));
    await waitFor(() => expect(within(screen.getByRole("group", { name: "Choose an answer" })).getAllByRole("button").length).toBeGreaterThan(1));
  });

  it("shows which practice questions a stop can make and what would add more", async () => {
    voice.speaks = false;
    await openLesson({ ...MEET, words: [{ text: "កុក", help: { en: { meaning: "egret" } }, picture: null, tiles: ["ក", "ុ", "ក"], ok: true }] });
    goTo("Publish");
    const card = screen.getByRole("region", { name: "Practice" });
    expect(within(card).getByText("Build the word")).toBeTruthy();
    expect(within(card).queryByText("Hear the letter")).toBeNull();
    expect(within(card).getByText("Add a picture to a word")).toBeTruthy();
    expect(within(card).getByText("Record the letter or its sound name")).toBeTruthy();
  });

  it("warns before publishing a stop children's phones cannot read aloud", async () => {
    voice.speaks = false;
    await openLesson(MEET);
    goTo("Publish");
    expect(screen.getByText(/cannot read Khmer · ខ្មែរ aloud/)).toBeTruthy();
  });

  it("does not warn when phones can read the course's language", async () => {
    await openLesson(MEET);
    goTo("Publish");
    expect(screen.queryByText(/cannot read .* aloud/)).toBeNull();
  });

  it("plays the whole course's drafts on the child's path", async () => {
    render(<KhmerPathStudio />);
    await screen.findByText("ក ខ");
    fireEvent.click(screen.getByRole("button", { name: "Play this course" }));
    // The path screens load on first use: give them time on a cold run.
    expect(await screen.findByRole("button", { name: /Start with ក/ }, { timeout: 5000 })).toBeTruthy();
    // The whole course in one request (and one for the "what's left" checklist), not one per unit.
    expect(api.courseStops).toHaveBeenCalledTimes(2);
    expect(api.unitStops).not.toHaveBeenCalled();
  });

  it("opens a course's units at once from the last visit, then brings them up to date", async () => {
    const { unmount } = render(<KhmerPathStudio />);
    await screen.findByText("ក ខ");
    unmount();
    StudioCache.reset({ keepStored: true });
    api.courses.mockReturnValue(new Promise(() => {}));
    api.units.mockReturnValue(new Promise(() => {}));
    render(<KhmerPathStudio />);
    // No answer from the server yet: the last copy shows straight away.
    expect(screen.getByText("ក ខ")).toBeTruthy();
  });

  it("shows a unit's stops from the last visit, but opens a stop only once the server's copy is in", async () => {
    render(<KhmerPathStudio />);
    fireEvent.click(await screen.findByText("ក ខ"));
    const first = await screen.findByRole("button", { name: /ក/ });
    await waitFor(() => expect((first as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "All units" }));
    let answer: (v: unknown) => void = () => {};
    api.unitStops.mockReturnValue(new Promise((r) => (answer = r)));
    fireEvent.click(await screen.findByText("ក ខ"));
    // Listed at once from the last visit, but not opened from an old copy: it could be saved over a newer one.
    const listed = screen.getAllByRole("button", { name: /ក/ })[0] as HTMLButtonElement;
    expect(listed.disabled).toBe(true);
    answer({ stops: [stop("ka"), stop("aa", { title: { en: "aa" }, symbol: "ា" })], problems: {} });
    await waitFor(() => expect((screen.getAllByRole("button", { name: /ក/ })[0] as HTMLButtonElement).disabled).toBe(false));
  });

  it("opens another course's sound names on the letters its stops teach, in teaching order", async () => {
    const en = { ...KM, id: "en", language: "en", help: ["km"], title: { en: "Letters and sounds" }, tiles: "letters" as const, classes: [{ id: "consonant", name: { en: "Consonants" } }] };
    api.courses.mockResolvedValue({ courses: [en], canPublish: true });
    api.units.mockResolvedValue({ units: [{ ...units[0], id: "en-u1", stops: ["ent", "ens", "ensh", "check-1"] }], canPublish: true });
    // The server lists a unit's stops by id; the page keeps the unit's teaching order (t before s).
    api.courseStops.mockResolvedValue({ stops: [stop("check-1", { symbol: "" }), stop("ens", { symbol: "s", kind: "consonant" }), stop("ensh", { symbol: "sh" }), stop("ent", { symbol: "t", kind: "consonant" })] });
    render(<KhmerPathStudio />);
    await screen.findByText("ក ខ");
    fireEvent.click(screen.getByRole("button", { name: "Sound names" }));
    expect(await screen.findByRole("heading", { name: "Sound names" })).toBeTruthy();
    expect([...within(screen.getByRole("region", { name: "Consonants" })).getAllByRole("listitem")].map((li) => li.getAttribute("data-unit"))).toEqual(["t", "s"]);
    expect([...within(screen.getByRole("region", { name: "Other letters" })).getAllByRole("listitem")].map((li) => li.getAttribute("data-unit"))).toEqual(["sh"]);
  });

  it("says why AI suggestions did not work, not a blanket \"try again\"", async () => {
    drafts.suggest.mockRejectedValue(new Error("AI found no new words with the letters taught so far."));
    await openLesson({ symbol: "ក", steps: ["read"], words: [] });
    fireEvent.click(screen.getByRole("button", { name: "Suggest words" }));
    expect(await screen.findByText("AI found no new words with the letters taught so far.")).toBeTruthy();
  });

  it("asks AI for words with the letters taught so far, and adds them unchecked", async () => {
    drafts.suggest.mockResolvedValue([{ text: "កក", help: { en: { meaning: "frozen" } }, picture: null, tiles: [], ok: false }]);
    await openLesson({ symbol: "ក", steps: ["read"], words: [] });
    fireEvent.click(screen.getByRole("button", { name: "Suggest words" }));
    await waitFor(() => expect(screen.getAllByDisplayValue("កក").length).toBeGreaterThan(0));
    expect(drafts.suggest).toHaveBeenCalledWith("words", expect.objectContaining({ language: "km", help: ["en"], taught: expect.arrayContaining(["ក"]) }));
    expect(screen.getByRole("switch", { name: /កក/ }).getAttribute("aria-checked")).toBe("false");
  });
});
