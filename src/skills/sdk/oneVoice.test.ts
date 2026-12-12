import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createKodaSDK, type KodaHost } from "./createKodaSDK";
import { PreferencesAPI } from "../../lib/preferences";
import { playReaction, registerSkillVoice } from "../../lib/voiceClips";

/*
 * One speaker. A line can come from a recording, from the server, or from the
 * device's own voice, and whichever it is, the next line stops it. Before this
 * only recordings stopped each other, so a server line played over praise.
 */
const { playBase64Pcm } = vi.hoisted(() => ({ playBase64Pcm: vi.fn() }));
vi.mock("../../utils/audio", async (original) => ({ ...(await original<typeof import("../../utils/audio")>()), playBase64Pcm }));

const host = {
  awardXp: () => {},
  completeSkill: () => {},
  getSnapshot: () => ({ xp: 0, level: 1, streakDays: 0, problemsSolved: 0, dailyGoal: 5, dailySolved: 0 }),
  theme: "light",
  exit: () => {},
} as KodaHost;

interface Source {
  text: string;
  onended: (() => void) | null;
  stop: ReturnType<typeof vi.fn>;
}
let sources: Source[] = [];
let answer: Record<string, () => void> = {};
let clips: string[] = [];

beforeEach(() => {
  PreferencesAPI.update({ voiceEnabled: true });
  sources = [];
  answer = {};
  clips = [];
  playBase64Pcm.mockImplementation((text: string) => {
    const source: Source = { text, onended: null, stop: vi.fn(() => source.onended?.()) };
    sources.push(source);
    return source;
  });
  // The server answers each line when the test says so.
  vi.stubGlobal(
    "fetch",
    vi.fn((_path: string, init: { body: string }) => {
      const { text } = JSON.parse(init.body) as { text: string };
      return new Promise((resolve) => {
        answer[text] = () => resolve({ ok: true, json: async () => ({ audio: text }) });
      });
    }),
  );
  vi.stubGlobal(
    "Audio",
    class {
      playbackRate = 1;
      constructor(url: string) {
        clips.push(url);
      }
      addEventListener() {}
      play() {
        return Promise.resolve();
      }
      pause() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

const koda = () => createKodaSDK("addition", host);
const reply = async (text: string) => {
  await vi.waitFor(() => expect(answer[text]).toBeTypeOf("function"));
  answer[text]();
};
const started = (text: string) => vi.waitFor(() => expect(sources.map((s) => s.text)).toContain(text));

describe("only one voice at a time", () => {
  it("a new line stops a server line that is still talking", async () => {
    const { speech } = koda();
    const first = speech.say("first line");
    await reply("first line");
    await started("first line");
    void speech.say("second line");
    expect(sources[0].stop).toHaveBeenCalled();
    await first;
  });

  it("a server line that arrives after the next one began is never played", async () => {
    const { speech } = koda();
    const late = speech.say("late line");
    void speech.say("newer line");
    await Promise.race([late, new Promise((_, no) => setTimeout(() => no(new Error("still waiting")), 500))]); // the waiter is told at once, not when the server answers
    answer["late line"]?.();
    await reply("newer line");
    await started("newer line");
    expect(sources.map((s) => s.text)).toEqual(["newer line"]);
  });

  it("praise stops a server line", async () => {
    registerSkillVoice({ "Nice one!": "nice.wav" }, { "./audio/nice.wav": "/nice.wav" }, { correct: { phrases: ["Nice one!"] } }, "addition");
    const { speech } = koda();
    void speech.say("five ducks");
    await reply("five ducks");
    await started("five ducks");
    expect(playReaction("correct", 1, "addition")).toBe(true);
    expect(sources[0].stop).toHaveBeenCalled();
  });

  it("stop() silences a server line, playing or still on its way", async () => {
    const { speech } = koda();
    void speech.say("playing");
    await reply("playing");
    await started("playing");
    speech.stop();
    expect(sources[0].stop).toHaveBeenCalled();
    const waiting = speech.say("on its way");
    speech.stop();
    await waiting;
    answer["on its way"]?.();
    await new Promise((r) => setTimeout(r, 20));
    expect(sources).toHaveLength(1);
  });
});
