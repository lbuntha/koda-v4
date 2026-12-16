import { afterEach, expect, it, vi } from "vitest";
import { say, stop } from "./voice";

const { playBase64Pcm, speakWebSpeech } = vi.hoisted(() => ({
  playBase64Pcm: vi.fn(),
  speakWebSpeech: vi.fn(),
}));

vi.mock("../utils/audio", () => ({
  isVoiceEnabled: () => true,
  playBase64Pcm,
  speakWebSpeech,
}));
vi.mock("../lib/voiceClips", () => ({
  voiceFloorHeld: () => false,
  playClip: () => false,
  stopClip: vi.fn(),
}));
vi.mock("../lib/tutorApi", () => ({ tutorHeaders: async () => ({}) }));

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("reads via the device without a tutor request and ignores late callbacks after stop", async () => {
  const fetchSpeech = vi.fn();
  vi.stubGlobal("fetch", fetchSpeech);
  const speaking = say("What animal is Pip?", "en");
  expect(speakWebSpeech).toHaveBeenCalledOnce();
  stop();
  speakWebSpeech.mock.calls[0][2]();
  await expect(speaking).resolves.toBe(false);
  expect(fetchSpeech).not.toHaveBeenCalled();
  expect(playBase64Pcm).not.toHaveBeenCalled();
});

it("finishes a device narration", async () => {
  speakWebSpeech.mockImplementationOnce((_text, _rate, done) => done());
  await expect(say("What animal is Pip?", "en")).resolves.toBe(true);
});
