import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createKodaSDK, type KodaHost } from "./createKodaSDK";
import { PreferencesAPI } from "../../lib/preferences";
import { playReaction, registerSkillVoice } from "../../lib/voiceClips";

const { speakWebSpeech } = vi.hoisted(() => ({ speakWebSpeech: vi.fn() }));
vi.mock("../../utils/audio", async (original) => ({ ...(await original<typeof import("../../utils/audio")>()), speakWebSpeech }));

const host = {
  awardXp: () => {},
  completeSkill: () => {},
  getSnapshot: () => ({ xp: 0, level: 1, streakDays: 0, problemsSolved: 0, dailyGoal: 5, dailySolved: 0 }),
  theme: "light",
  exit: () => {},
} as KodaHost;

const cancel = vi.fn();
beforeEach(() => {
  PreferencesAPI.update({ voiceEnabled: true });
  speakWebSpeech.mockClear();
  cancel.mockClear();
  vi.stubGlobal("speechSynthesis", { cancel });
  vi.stubGlobal("fetch", vi.fn());
  vi.stubGlobal(
    "Audio",
    class {
      playbackRate = 1;

      addEventListener() {}
      play() {
        return Promise.resolve();
      }
      pause() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

const koda = () => createKodaSDK("counting", host);

describe("only one voice at a time", () => {
  it("a new line cancels the previous device utterance and releases its waiter", async () => {
    const { speech } = koda();
    const first = speech.say("first line");
    const second = speech.say("second line");
    await first;
    expect(cancel).toHaveBeenCalled();
    expect(speakWebSpeech).toHaveBeenCalledTimes(2);
    speakWebSpeech.mock.calls[1][2]();
    await second;
    expect(fetch).not.toHaveBeenCalled();
  });

  it("recorded praise interrupts device speech", async () => {
    registerSkillVoice({ "Nice one!": "nice.wav" }, { "./audio/nice.wav": "/nice.wav" }, { correct: { phrases: ["Nice one!"] } }, "counting");
    const line = koda().speech.say("five ducks");
    expect(playReaction("correct", 1, "counting")).toBe(true);
    await line;
    expect(cancel).toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("stop releases a pending line even when the device never reports completion", async () => {
    const { speech } = koda();
    const line = speech.say("waiting");
    speech.stop();
    await line;
    expect(cancel).toHaveBeenCalled();
  });

  it("keeps older skills offline even when they request tutor services", async () => {
    const { ai } = koda();
    expect(await ai.tutor("question")).toBe("");
    expect(await ai.generateProblem({})).toBeNull();
    expect(await ai.analyzeDrawing("image")).toBe("");
    expect(fetch).not.toHaveBeenCalled();
  });
});
