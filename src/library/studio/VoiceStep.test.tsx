import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Every recording of a book on one page: made by a person, or by one of the voices. */

vi.mock("../api", async (original) => ({ ...(await original<typeof import("../api")>()), saveDraft: vi.fn(async (id: string, passage: object) => ({ id, rev: 0, draftVersion: 2, status: "draft", draft: { ...passage, id } })) }));
vi.mock("../voice", () => ({ canSpeak: () => false, voiceStatus: () => "no-voice", bookSpeaks: () => false, sentenceSpeaks: () => false, say: vi.fn(async () => {}), playBookRecording: vi.fn(async () => true), stop: vi.fn() }));
vi.mock("../clips", async (original) => ({ ...(await original<typeof import("../clips")>()), clipSizes: vi.fn(async () => ({})), prefetchBook: vi.fn(async () => ({ ready: 0, total: 0 })), uploadClip: vi.fn(async () => ({ id: "c".repeat(64), bytes: 12_345 })), pcmToWav: vi.fn(() => new Blob()) }));

import { uploadClip } from "../clips";
import { playBookRecording } from "../voice";
import { baseOf } from "../draft";
import { Host, STORY, fakeMicrophone, marketDraft, rowOf } from "./testBook";
import type { Draft } from "./questions/shared";
import type { OpenBook } from "./useOpenBook";
import { VoiceStep } from "./VoiceStep";

let held: OpenBook;
const book = () => held;
const open = (draft: Draft = marketDraft(), target: string | null = null) =>
  render(<Host row={rowOf(draft)} onBook={(b) => { held = b; }}>{(b) => <VoiceStep draft={b.draft} onEdit={b.edit} onQuestionAudio={b.setQuestionAudio} target={target} />}</Host>);

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe("a book's recordings", () => {
  it("reviews narration before upload, saves accepted audio and preserves it on discard", async () => {
    const putBack = fakeMicrophone();
    const revoke = vi.fn();
    class PreviewURL extends URL {
      static createObjectURL = () => "blob:review";
      static revokeObjectURL = revoke;
    }
    vi.stubGlobal("URL", PreviewURL);
    try {
      open();
      const click = async (name: string) => act(async () => {
        fireEvent.click(screen.getByRole("button", { name }));
      });
      expect(screen.getByText(/0 of [0-9]+ pages ready for read-aloud/)).toBeTruthy();
      await click("Next missing sentence");
      expect(document.activeElement?.id).toBe("studio-sentence-s1");
      await click("Record s1");
      expect(screen.getByRole("timer")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Record s2" })).toHaveProperty("disabled", true);
      await click("Stop");
      expect(document.querySelector("audio[controls]")?.getAttribute("src")).toBe("blob:review");
      await click("Try again");
      await click("Stop");
      expect(uploadClip).not.toHaveBeenCalled();
      await click("Use recording");
      expect(document.activeElement?.id).toBe("studio-sentence-s2");
      await click("Record s1");
      await click("Stop");
      await click("Discard");
      expect(uploadClip).toHaveBeenCalledTimes(1);
      expect(revoke).toHaveBeenCalledTimes(3);
      await click("Play s1");
      expect(playBookRecording).toHaveBeenCalledWith("c".repeat(64));
      
      const saved = book().draft;
      expect(saved.sentences[0].audio).toBe("c".repeat(64));
    } finally {
      vi.unstubAllGlobals();
      putBack();
    }
  });


  it("guides a microphone session through all questions", async () => {
    const stopTrack = vi.fn();
    const putBack = fakeMicrophone(stopTrack);
    try {
      open();
      const questionIds = book().draft.questions.filter((q) => q.kind === "comprehension").map((q) => q.id);
      expect(questionIds).toHaveLength(2);
      const understand = within(screen.getByRole("region", { name: "Understand recordings" }));
      fireEvent.click(understand.getByRole("button", { name: "Record with microphone" }));
      for (const [i, id] of questionIds.entries()) {
        expect(document.activeElement?.id).toBe(`studio-voice-${id}`);
        const row = within(document.activeElement as HTMLElement);
        await act(async () => fireEvent.click(row.getByRole("button", { name: `Record question ${i + 1}` })));
        await act(async () => fireEvent.click(row.getByRole("button", { name: "Stop" })));
        expect(row.getByRole("button", { name: `Play question ${i + 1}` })).toBeTruthy();
      }
      expect(screen.getByText(/All question recordings are ready/)).toBeTruthy();
      expect(uploadClip).toHaveBeenCalledTimes(2);
      expect(stopTrack).toHaveBeenCalledTimes(2);
      
      const saved = book().draft;
      expect(saved.questions.filter((q) => q.kind === "comprehension").map((q) => q.audio)).toEqual(["c".repeat(64), "c".repeat(64)]);
    } finally {
      vi.unstubAllGlobals();
      putBack();
    }
  });

  it("generates Words and Spell audio in batches and retries only missing clips", async () => {
    const scripts: string[] = [];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      scripts.push(JSON.parse(String(init?.body)).text);
      return scripts.length === 2
        ? Response.json({ error: { message: "Provider is temporarily unavailable." } }, { status: 503 })
        : Response.json({ audio: btoa("\u0000\u0000") });
    });
    try {
      open();

      const words = within(screen.getByRole("region", { name: "Words recordings" }));
      await act(async () => fireEvent.click(words.getByRole("button", { name: "Generate missing with Lila" })));
      expect(words.getByRole("alert").textContent).toContain("Generated 1 of 2. Provider is temporarily unavailable.");
      expect(words.getByRole("button", { name: "Play question 1" })).toBeTruthy();
      expect(words.queryByRole("button", { name: "Play question 2" })).toBeNull();
      await act(async () => fireEvent.click(words.getByRole("button", { name: "Generate missing with Lila" })));
      expect(scripts[1]).toBe(scripts[2]);
      expect(words.getByRole("button", { name: "Regenerate all with Lila" })).toBeTruthy();

      const spell = within(screen.getByRole("region", { name: "Spell recordings" }));
      await act(async () => fireEvent.click(spell.getByRole("button", { name: "Generate missing with Lila" })));
      expect(spell.getAllByRole("button", { name: /Play question/ })).toHaveLength(3);
      expect(scripts.slice(3).every((text) => STORY.split("\n").includes(text))).toBe(true);

      
      const saved = book().draft;
      expect(saved.questions.filter((q) => (q.kind === "vocab" || q.kind === "spell") && q.audio)).toHaveLength(5);
    } finally {
      fetchMock.mockRestore();
    }
  });

  it("previews a Koda Voice sentence in the chosen style and uploads only an accepted take", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (url === "/api/library/voices") return Response.json({ voices: [
        { id: "story", name: "Storyteller", group: "ready", category: "Reader" },
      ], styles: [{ id: "neutral", name: "Natural", nameKm: "ធម្មជាតិ" }, { id: "storyteller", name: "Storyteller", nameKm: "អ្នកនិទានរឿង" }] });
      if (url === "/api/library/voice/vox") return new Response("sample", { headers: { "Content-Type": "audio/wav" } });
      throw new Error(String(url));
    });
    vi.stubGlobal("URL", class extends URL {
      static createObjectURL = () => "blob:review";
      static revokeObjectURL = vi.fn();
    });
    try {
      open();
      const click = async (name: string | RegExp) => act(async () => {
        fireEvent.click(screen.getByRole("button", { name }));
      });
      await click("Koda Voice");
      fireEvent.change(screen.getByRole("combobox", { name: "Style" }), { target: { value: "storyteller" } });
      await click("Read s1 with Koda Voice");
      expect(document.querySelector("audio[controls]")?.getAttribute("src")).toBe("blob:review");
      const request = fetchMock.mock.calls.find(([url]) => url === "/api/library/voice/vox");
      expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({ voiceId: "story", style: "storyteller" });
      await click("Discard");
      expect(uploadClip).not.toHaveBeenCalled();
      await click("Read s1 with Koda Voice");
      await click("Use recording");
      expect(uploadClip).toHaveBeenCalledTimes(1);
      expect(screen.getByText("1 of 4 recorded")).toBeTruthy();
    } finally {
      fetchMock.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("saves story and Understand recordings and clears stale question audio", async () => {
    const cues = Array.from({ length: 8 }, (_, i) => ({ startMs: i * 100, endMs: (i + 1) * 100 }));
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ audio: btoa("\u0000\u0000"), cues }));
    open();
    expect(screen.getByText("0 of 4 recorded")).toBeTruthy();
    expect(screen.getByRole("radio", { name: /Lila/ })).toHaveProperty("checked", true);
    fireEvent.click(screen.getByRole("radio", { name: /Milo/ }));
    expect(localStorage.getItem("koda_library_voice_character_v1")).toBe("milo");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Read s1 with Gemini" })); });
    expect(await screen.findByText("1 of 4 recorded")).toBeTruthy();
    expect(await screen.findByText("12 KB stored")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/library/voice", expect.objectContaining({ method: "POST" }));
    const voiceRequest = fetchMock.mock.calls.find(([url]) => url === "/api/library/voice")?.[1];
    expect(JSON.parse(String(voiceRequest?.body))).toMatchObject({
      language: "en",
      character: "milo",
      words: ["Sokha", "goes", "to", "the", "market", "with", "her", "mother."],
    });

    const understand = within(screen.getByRole("region", { name: "Understand recordings" }));
    await act(async () => { fireEvent.click(understand.getByRole("button", { name: "Generate question 1 with Gemini" })); });
    expect(understand.getByRole("button", { name: "Play question 1" })).toBeTruthy();
    const questionRequest = fetchMock.mock.calls.filter(([url]) => url === "/api/library/voice").at(-1)?.[1];
    expect(JSON.parse(String(questionRequest?.body)).text).toMatch(/Choice A\. .+\nChoice B\. .+\nChoice C\. .+/);

    
    const saved = book().draft;
    expect(saved.sentences.find((x) => x.id === "s1")?.audio).toBe("c".repeat(64));
    expect(saved.sentences.find((x) => x.id === "s1")?.audioCues).toEqual(cues);
    expect(saved.sentences.find((x) => x.id === "s2")?.audio).toBeUndefined();
    expect(saved.questions.find((q) => q.kind === "comprehension")?.audio).toBe("c".repeat(64));

    act(() => book().edit((d) => ({ ...d, questions: d.questions.map((q) => (q.id === "q1" && q.kind === "comprehension" ? { ...q, options: ["Home under the sun", q.options[1], q.options[2]] as typeof q.options } : q)) })));
    expect(within(screen.getByRole("region", { name: "Understand recordings" })).queryByRole("button", { name: "Play question 1" })).toBeNull();
    fetchMock.mockRestore();
  });

  it("offers a choice of a personal recording or Gemini voice for Khmer", async () => {
    const text = "សុខា ទៅ ផ្សារ ជាមួយ ម្តាយ។\nនាង ទិញ ស្វាយ មួយ។";
    open(baseOf({ id: "km", title: "នៅផ្សារ", language: "km", band: "A", category: "", text }));
    expect(screen.getByText(/Choose a recorded or Gemini voice/)).toBeTruthy();
    expect(screen.getAllByRole("radio", { name: /Lila|Milo|Zara|Ari/ })).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Read s1 with Gemini" })).toBeTruthy();
  });
});
