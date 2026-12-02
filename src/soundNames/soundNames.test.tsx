import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const geminiClip = vi.hoisted(() => vi.fn(async (_text: string, _lang: string, _sound?: unknown) => "a".repeat(64)));
const fetchSpellingUnitsInUse = vi.hoisted(() => vi.fn(async () => [] as string[]));
const request = vi.hoisted(() => vi.fn(async (_path: string, _opts?: unknown): Promise<unknown> => ({ voices: {}, names: {} })));
vi.mock("../khmerPath/studio/ClipControls", () => ({ geminiClip }));
vi.mock("../library/api", () => ({ fetchSpellingUnitsInUse }));
vi.mock("../library/bookStore", () => ({ useShelf: () => [] }));
vi.mock("../library/voice", () => ({ say: vi.fn(async () => true), sayAny: vi.fn(async () => true), stop: vi.fn() }));
vi.mock("../library/clips", async (orig) => ({ ...(await orig<typeof import("../library/clips")>()), uploadClip: vi.fn(async () => ({ id: "c".repeat(64), bytes: 1 })), clipUrl: vi.fn(async () => null) }));
vi.mock("../lib/sync", () => ({ request }));
vi.mock("../lib/sync/session", () => ({ accessToken: async () => "token" }));

import { asStandardAudio } from "../library/clips";
import { unitName } from "../library/data/khmerCoach";
import { SoundNamesPage } from "./SoundNamesPage";
import { SoundNames } from "./store";

const FOOT = "្ម"; // ◌្ម
const EN_CLASSES = [
  { id: "consonant", name: { en: "Consonants", km: "ព្យញ្ជនៈ" } },
  { id: "vowel", name: { en: "Vowels", km: "ស្រៈ" } },
];
const EN_PIECES = [
  { unit: "s", kind: "consonant" },
  { unit: "a", kind: "vowel" },
  { unit: "t", kind: "consonant" },
  { unit: "sh" },
  { unit: "s", kind: "consonant" },
];

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  SoundNames.reset("km");
  SoundNames.reset("en");
});
afterEach(() => {
  request.mockImplementation(async () => ({ voices: {}, names: {} }));
});

describe("Khmer sound names, in the Language Studio", () => {
  it("shows the whole Khmer chart and saves an uploaded recording for the course", async () => {
    request.mockImplementation(async (_p, opts) => ((opts as { method?: string })?.method === "PUT" ? { voices: { [FOOT]: "c".repeat(64) }, names: {} } : { voices: {}, names: {} }));
    render(<SoundNamesPage course={{ id: "km", language: "km" }} backLabel="Language Studio" onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: "Khmer sound names" })).toBeTruthy();
    expect(document.querySelectorAll("[data-unit]").length).toBeGreaterThan(100);

    const input = document.querySelector(`[data-unit="${FOOT}"] input[type=file]`)!;
    const file = new File([new Uint8Array([1, 2, 3])], "name.m4a", { type: "audio/x-m4a" });
    await act(async () => { fireEvent.change(input, { target: { files: [file] } }); });
    expect(request).toHaveBeenCalledWith("/sound-names/km", expect.objectContaining({ method: "PUT", body: { unit: FOOT, clip: "c".repeat(64) } }));
    expect(screen.getByLabelText(`Play ${unitName(FOOT)}`)).toBeTruthy();
  });

  it("asks the AI voice for a piece's classroom name, in Khmer", async () => {
    render(<SoundNamesPage course={{ id: "km", language: "km" }} backLabel="Language Studio" onClose={() => {}} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: `Make ${unitName("ក")} with AI` })); });
    expect(geminiClip).toHaveBeenCalledWith(unitName("ក"), "km", { piece: "ក", written: false });
    expect(request).toHaveBeenCalledWith("/sound-names/km", expect.objectContaining({ body: { unit: "ក", clip: "a".repeat(64) } }));
  });

  it("lets an editor write how a Khmer piece sounds (kaw), and the AI voice reads that, not the script", async () => {
    request.mockImplementation(async (_p, opts) => {
      const body = (opts as { body?: { name?: string; clip?: string } })?.body;
      return { voices: body?.clip ? { ក: body.clip } : {}, names: { ក: "kaw" } };
    });
    render(<SoundNamesPage course={{ id: "km", language: "km" }} backLabel="Language Studio" onClose={() => {}} />);
    const box = screen.getByRole("textbox", { name: "How ក sounds" });
    fireEvent.change(box, { target: { value: " kaw " } });
    await act(async () => { fireEvent.blur(box); });
    expect(request).toHaveBeenCalledWith("/sound-names/km", expect.objectContaining({ method: "PUT", body: { unit: "ក", name: "kaw" } }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: `Make ${unitName("ក")} with AI` })); });
    // The voice is told it is the editor's writing of that piece's sound.
    expect(geminiClip).toHaveBeenCalledWith("kaw", "km", { piece: "ក", written: true });
    // The child still sees the classroom name.
    expect(SoundNames.spoken("km", "ក")).toBe(unitName("ក"));
  });

  it("keeps the Library's old recordings on a phone that has not been online since", async () => {
    localStorage.clear();
    localStorage.setItem("koda_library_unit_voices_v1", JSON.stringify({ [FOOT]: "b".repeat(64) }));
    vi.resetModules();
    const fresh = await import("./store");
    expect(fresh.SoundNames.clipFor("km", FOOT)).toBe("b".repeat(64));
    expect(fresh.SoundNames.of("en")).toEqual({ voices: {}, names: {} });
  });
});

describe("another course's sound names", () => {
  it("lists the course's own letters once, by its kinds of letter, the rest last", () => {
    render(<SoundNamesPage course={{ id: "en", language: "en" }} pieces={EN_PIECES} classes={EN_CLASSES} backLabel="Language Studio" onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: "Sound names" })).toBeTruthy();
    const units = (name: string) => [...within(screen.getByRole("region", { name })).getByRole("list").querySelectorAll("[data-unit]")].map((li) => li.getAttribute("data-unit"));
    expect(units("Consonants")).toEqual(["s", "t"]);
    expect(units("Vowels")).toEqual(["a"]);
    expect(units("Other letters")).toEqual(["sh"]);
    expect(screen.getByText("0 of 4 recorded")).toBeTruthy();
  });

  it("saves what the voice says, and the AI voice reads that name in the course's language", async () => {
    request.mockImplementation(async (_p, opts) => {
      const body = (opts as { body?: { name?: string; clip?: string } })?.body;
      return { voices: body?.clip ? { s: body.clip } : {}, names: { s: "sss" } };
    });
    render(<SoundNamesPage course={{ id: "en", language: "en" }} pieces={EN_PIECES} classes={EN_CLASSES} backLabel="Language Studio" onClose={() => {}} />);
    const box = screen.getByRole("textbox", { name: "What is said for s" });
    fireEvent.change(box, { target: { value: " sss " } });
    await act(async () => { fireEvent.blur(box); });
    expect(request).toHaveBeenCalledWith("/sound-names/en", expect.objectContaining({ method: "PUT", body: { unit: "s", name: "sss" } }));

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Make sss with AI" })); });
    expect(geminiClip).toHaveBeenCalledWith("sss", "en", { piece: "s", written: true });
  });

  it("makes every missing piece with AI in one press, and stops at the first failure", async () => {
    SoundNames.reset("en", { voices: { t: "d".repeat(64) } });
    request.mockImplementation(async () => ({ voices: { t: "d".repeat(64) }, names: {} }));
    geminiClip.mockResolvedValueOnce("e".repeat(64)).mockRejectedValueOnce(new Error("quota"));
    render(<SoundNamesPage course={{ id: "en", language: "en" }} pieces={EN_PIECES} classes={EN_CLASSES} backLabel="Language Studio" onClose={() => {}} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Make all missing with AI (3)" })); });
    expect(geminiClip.mock.calls.map((c) => c[0])).toEqual(["s", "a"]);
    expect(screen.getByRole("alert").textContent).toContain("quota");
  });

  it("says when the course has no letters yet", () => {
    render(<SoundNamesPage course={{ id: "en", language: "en" }} backLabel="Language Studio" onClose={() => {}} />);
    expect(screen.getByText(/no letters yet/)).toBeTruthy();
  });
});

it("sends a phone's m4a under the name the server accepts", () => {
  expect(asStandardAudio(new Blob([], { type: "audio/x-m4a" })).type).toBe("audio/mp4");
  expect(asStandardAudio(new Blob([], { type: "audio/webm" })).type).toBe("audio/webm");
});
