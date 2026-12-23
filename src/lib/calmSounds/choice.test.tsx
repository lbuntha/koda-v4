import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { recordDoc } = vi.hoisted(() => ({ recordDoc: vi.fn() }));
vi.mock("../sync/engine", () => ({ SyncEngine: { recordDoc } }));
vi.mock("./player", () => ({ calmPlayer: { play: vi.fn(), stop: vi.fn(), setVolume: vi.fn() } }));

import { registerVoiceProbe, voiceSpeaking } from "../voiceActivity";
import { CALM_DEFAULT, loadCalmChoice, parseCalmChoice, saveCalmChoice } from "./choice";
import { calmPlayer } from "./player";
import { useCalmSound } from "./useCalmSound";

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe("a child's calm sound", () => {
  it("is remembered for that child only, and sent to their other phones", () => {
    saveCalmChoice("mia", { sound: "piano", volume: 0.3 });
    expect(loadCalmChoice("mia")).toEqual({ sound: "piano", volume: 0.3 });
    expect(loadCalmChoice("dara")).toEqual(CALM_DEFAULT);
    expect(recordDoc).toHaveBeenCalledWith("calmSound", "mia", { sound: "piano", volume: 0.3 }, { learnerId: "mia" });
  });

  it("falls back when the saved choice is broken or from a newer app", () => {
    expect(parseCalmChoice("{oops")).toEqual(CALM_DEFAULT);
    expect(parseCalmChoice('{"sound":"whales","volume":9}')).toEqual(CALM_DEFAULT);
    expect(parseCalmChoice('{"sound":"toString","volume":0}')).toEqual({ sound: "rain", volume: 0 });
  });

  it("plays in the place, and stops on leaving", () => {
    saveCalmChoice("mia", { sound: "bells", volume: 0.5 });
    const { unmount } = renderHook(() => useCalmSound("mia"));
    expect(calmPlayer.play).toHaveBeenLastCalledWith("bells");
    unmount();
    expect(calmPlayer.stop).toHaveBeenCalled();
  });

  it("hears the loudness at once but saves it once, even when leaving mid-drag", () => {
    const { result, unmount } = renderHook(() => useCalmSound("mia"));
    act(() => result.current.setVolume(0.2));
    act(() => result.current.setVolume(0.9));
    expect(calmPlayer.setVolume).toHaveBeenLastCalledWith(0.9);
    expect(recordDoc).not.toHaveBeenCalled();
    unmount();
    expect(recordDoc).toHaveBeenCalledTimes(1);
    expect(loadCalmChoice("mia").volume).toBe(0.9);
  });

  it("keeps the loudness when the sound changes mid-drag", () => {
    const { result } = renderHook(() => useCalmSound("mia"));
    act(() => result.current.setVolume(0.9));
    act(() => result.current.pick("river"));
    expect(loadCalmChoice("mia")).toEqual({ sound: "river", volume: 0.9 });
  });
});

describe("knowing when a voice speaks", () => {
  it("asks everything that can speak", () => {
    let on = false;
    const off = registerVoiceProbe(() => on);
    expect(voiceSpeaking()).toBe(false);
    on = true;
    expect(voiceSpeaking()).toBe(true);
    off();
    expect(voiceSpeaking()).toBe(false);
  });
});
