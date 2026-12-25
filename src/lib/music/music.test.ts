import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mayDownload, toClear } from "./files";
import { createMusicPlayer, MUSIC_MIX, type MusicOutput } from "./player";
import { parseMusicChoice } from "./choice";
import { voiceSpeaking } from "../voiceActivity";
import { parseScenes, SCENE_DEFAULTS, sceneOf, type WhereNow } from "./scenes";
import type { Track } from "./tracks";

const track = (id: string, mood: Track["mood"] = "calm"): Track => ({ id, name: { en: id }, mood, file: id.repeat(64).slice(0, 64), seconds: 60, bytes: 10 });

describe("where music plays", () => {
  const at = (now: Partial<WhereNow>): WhereNow => ({ tab: "home", closed: false, room: false, inRound: false, game: false, course: false, book: false, drawing: false, ...now });
  it("knows the place, and stays quiet on menus and once Koda is closed for the day", () => {
    expect(sceneOf(at({ tab: "koda-city" }))).toBe("city");
    expect(sceneOf(at({ room: true }))).toBe("home");
    expect(sceneOf(at({}))).toBeNull();
    expect(sceneOf(at({ tab: "settings" }))).toBeNull();
    expect(sceneOf(at({ tab: "game" }))).toBeNull();
    expect(sceneOf(at({ tab: "game", inRound: true }))).toBe("lesson");
    expect(sceneOf(at({ tab: "game", inRound: true, game: true }))).toBe("games");
    expect(sceneOf(at({ tab: "game", book: true }))).toBe("reading");
    expect(sceneOf(at({ tab: "koda-city", closed: true }))).toBeNull();
  });
  it("takes the owner's moods and keeps a default for anything odd", () => {
    expect(parseScenes('{"city":"calm","moon":"calm","home":"loud"}')).toEqual({ ...SCENE_DEFAULTS, city: "calm" });
    expect(parseScenes("{broken")).toEqual(SCENE_DEFAULTS);
  });
  it("reads a child's choice, broken or not", () => {
    expect(parseMusicChoice('{"on":false,"volume":9}')).toEqual({ on: false, volume: 0.5 });
    expect(parseMusicChoice("nope")).toEqual({ on: true, volume: 0.5 });
  });
});

describe("songs on the device", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("clears songs no longer offered, then those heard longest ago, never the new one", () => {
    const used = { gone: { at: 9, bytes: 5 }, old: { at: 1, bytes: 40 }, mid: { at: 2, bytes: 40 }, now: { at: 3, bytes: 40 } };
    expect(toClear(used, new Set(["old", "mid", "now"]), "now", 90)).toEqual(["gone", "old"]);
    expect(toClear({ now: { at: 1, bytes: 500 } }, new Set(), "now", 90)).toEqual([]);
  });
  it("asks for a song on Wi-Fi, on mobile data only when a parent said so, never when saving data or offline", () => {
    const phone = (connection: object | undefined, onLine = true) => vi.stubGlobal("navigator", { onLine, connection });
    phone({ type: "cellular" });
    expect([mayDownload(false), mayDownload(true)]).toEqual([false, true]);
    phone({ type: "wifi", saveData: true });
    expect(mayDownload(true)).toBe(false);
    phone(undefined);
    expect(mayDownload(false)).toBe(true);
    phone(undefined, false);
    expect(mayDownload(true)).toBe(false);
  });
});

describe("the player", () => {
  let level: number, speaking: boolean, paused: boolean, blocked: boolean;
  let element: { src: string; paused: boolean; onended?: () => void; play(): Promise<void>; pause(): void };
  beforeEach(() => {
    vi.useFakeTimers();
    level = 0; speaking = false; paused = true; blocked = false;
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:song", revokeObjectURL: () => undefined }));
    element = { src: "", get paused() { return paused; }, play: async () => { if (blocked) throw new Error("touch first"); paused = false; }, pause: () => { paused = true; } };
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const output = () => ({
    element,
    context: { currentTime: 0, state: "running", resume: async () => undefined, suspend: async () => undefined },
    gain: { gain: { setTargetAtTime: (v: number) => { level = v; }, setValueAtTime: (v: number) => { level = v; } } },
  }) as unknown as MusicOutput;
  const make = (next: (mood: string, last: string | null) => Promise<{ track: Track; blob: Blob } | null>) => createMusicPlayer({ open: output, speaking: () => speaking, next });
  const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
  const song = (id: string) => ({ track: track(id), blob: new Blob() });

  it("plays one song after another, dips under a voice and comes back", async () => {
    const asked: (string | null)[] = [];
    const player = make(async (_, last) => { asked.push(last); return song(last === "a" ? "b" : "a"); });
    player.setVolume(1);
    player.play("calm");
    await settle();
    expect([player.sounding()?.id, paused, level]).toEqual(["a", false, MUSIC_MIX.loudest]);
    speaking = true;
    await settle(200);
    expect(level).toBeCloseTo(MUSIC_MIX.loudest * MUSIC_MIX.underVoice);
    speaking = false;
    await settle(200);
    expect(level).toBe(MUSIC_MIX.loudest);
    element.onended!();
    await settle();
    expect(player.sounding()?.id).toBe("b");
    expect(asked).toEqual([null, "a"]);
  });

  it("fades out when the child leaves, and drops a song that arrives too late", async () => {
    let arrive = (_: ReturnType<typeof song>) => {};
    const player = make(() => new Promise((resolve) => { arrive = resolve; }));
    player.play("calm");
    player.play(null);
    arrive(song("a"));
    await settle(2000);
    expect([player.sounding(), paused]).toEqual([null, true]);
    player.play("happy");
    arrive(song("b"));
    await settle();
    expect(paused).toBe(false);
    player.play(null);
    expect(level).toBe(0);
    await settle(2000);
    expect(paused).toBe(true);
  });

  it("is silent with no song, and plays once one is there", async () => {
    let here = false;
    const player = make(async () => (here ? song("a") : null));
    player.play("calm");
    await settle();
    expect(player.sounding()).toBeNull();
    here = true;
    player.retry();
    await settle();
    expect(player.sounding()?.id).toBe("a");
  });

  it("starts at the next touch when the browser wants one first", async () => {
    blocked = true;
    const player = make(async () => song("a"));
    player.play("calm");
    await settle();
    expect(paused).toBe(true);
    blocked = false;
    window.dispatchEvent(new Event("pointerup"));
    await settle();
    expect(paused).toBe(false);
    player.play(null);
  });

  it("is let in by a touch that came before the song", async () => {
    let arrive = (_: ReturnType<typeof song>) => {};
    const player = make(() => new Promise((resolve) => { arrive = resolve; }));
    player.play("calm");
    blocked = true;
    window.dispatchEvent(new Event("pointerdown"));
    await settle();
    expect(paused).toBe(true);
    blocked = false;
    window.dispatchEvent(new Event("pointerup"));
    await settle();
    expect(paused).toBe(false);
    /* The moment of nothing ends; that is not a song ending. */
    element.onended?.();
    arrive(song("a"));
    await settle();
    expect([player.sounding()?.id, paused]).toEqual(["a", false]);
    player.play(null);
  });

  it("goes on by itself when the phone stopped it", async () => {
    const player = make(async () => song("a"));
    player.play("calm");
    await settle();
    paused = true;
    await settle(2000);
    expect(paused).toBe(false);
    player.play(null);
  });

  it("tries again soon after a song that did not load, then less often", async () => {
    let asked = 0;
    const player = make(async () => (asked++, null));
    player.play("calm");
    await settle(5_000);
    expect(asked).toBe(2);
    await settle(16_000);
    expect(asked).toBe(3);
    await settle(50_000);
    expect(asked).toBe(3);
    player.play(null);
  });
});

it("does not stay quiet for a device voice that never says it stopped", () => {
  vi.useFakeTimers();
  vi.stubGlobal("speechSynthesis", { speaking: true });
  const heard: boolean[] = [];
  for (let i = 0; i < 60; i++) {
    heard.push(voiceSpeaking());
    vi.advanceTimersByTime(1000);
  }
  expect([heard[0], heard[30], heard[59]]).toEqual([true, true, false]);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
