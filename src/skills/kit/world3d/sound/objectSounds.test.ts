import { afterEach, describe, expect, it, vi } from "vitest";
import { createObjectSounds, HEARING, heardFrom, LOUDNESS, SOUND_DEFAULT } from "./objectSounds";
import { lengthOf, SOUND_STYLES, WORLD_SOUND_IDS, WORLD_SOUNDS, type Recipe } from "./worldSounds";

const param = () => ({ value: 0, setValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() });
const node = () => ({ gain: param(), frequency: param(), type: "", buffer: null, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() });

function setup() {
  const tones: ReturnType<typeof node>[] = [];
  const gains: ReturnType<typeof node>[] = [];
  const made = (list: ReturnType<typeof node>[]) => { const n = node(); list.push(n); return n; };
  const ctx = {
    state: "running", currentTime: 0, sampleRate: 100, destination: {}, resume: vi.fn(async () => {}),
    createGain: () => made(gains), createOscillator: () => made(tones), createBufferSource: node, createBiquadFilter: node,
    createBuffer: (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
  };
  const is = { on: true, voice: false };
  const context = vi.fn(() => ctx as unknown as AudioContext);
  const sounds = createObjectSounds({ context, speaking: () => is.voice, soundOn: () => is.on });
  return { ctx, tones, gains, is, context, sounds };
}
const HERE = { x: 0, z: 0 };
const pitches = (tones: ReturnType<typeof node>[]) => tones.map((t) => t.frequency.setValueAtTime.mock.calls[0][0]);
const hide = (hidden: boolean) => Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
afterEach(() => { hide(false); vi.useRealTimers(); });

describe("the sounds", () => {
  it("are short and gentle, in both styles", () => {
    for (const id of WORLD_SOUND_IDS) for (const style of SOUND_STYLES) {
      const recipe: Recipe = WORLD_SOUNDS[id][style];
      expect(lengthOf(recipe), id).toBeLessThan(2.5);
      for (const part of [...recipe.notes, ...(recipe.hiss ?? [])]) expect(part.gain, id).toBeLessThanOrEqual(0.15);
    }
  });
});

describe("a thing's sound", () => {
  it("is full beside it, softer further off, and gone far away", () => {
    expect(heardFrom({ x: 3, z: 0 }, HERE)).toBe(1);
    expect(heardFrom({ x: 8, z: 0 }, HERE)).toBeGreaterThan(heardFrom({ x: 12, z: 0 }, HERE));
    expect(heardFrom({ x: HEARING.gone, z: 0 }, HERE)).toBe(0);
  });

  it("plays when Koda is near and not when Koda is far", () => {
    const { sounds, tones, context } = setup();
    sounds.update(HERE);
    expect(sounds.play("bell", { x: 40, z: 0 })).toBe(false);
    expect(context).not.toHaveBeenCalled();
    expect(sounds.play("bell", { x: 2, z: 0 })).toBe(true);
    expect(tones).toHaveLength(WORLD_SOUNDS.bell.A.notes.length);
  });

  it("follows Koda walking away", () => {
    const { sounds, gains } = setup();
    sounds.play("ride", HERE);
    sounds.update({ x: 10, z: 0 });
    expect(gains[1].gain.setTargetAtTime.mock.lastCall![0]).toBeCloseTo(LOUDNESS.soft * heardFrom(HERE, { x: 10, z: 0 }));
  });

  it("can stop the bus engine while another street sound keeps playing", () => {
    const { sounds, tones } = setup();
    sounds.play("ride", HERE);
    sounds.play("bell", HERE);
    sounds.stop("ride");
    expect(tones[0].stop).toHaveBeenCalledTimes(2);
    expect(tones[WORLD_SOUNDS.ride.A.notes.length].stop).toHaveBeenCalledTimes(1);
  });

  it("is silent when sound is off, the app is hidden, or somebody speaks", () => {
    const { sounds, is } = setup();
    is.on = false;
    expect(sounds.play("bell", HERE)).toBe(false);
    is.on = true;
    is.voice = true;
    expect(sounds.play("bell", HERE)).toBe(false);
    is.voice = false;
    hide(true);
    expect(sounds.play("bell", HERE)).toBe(false);
    hide(false);
    expect(sounds.play("bell", HERE)).toBe(true);
  });

  it("stops at once when a voice begins, or sound is turned off", () => {
    for (const change of ["voice", "off"] as const) {
      const { sounds, is, tones } = setup();
      sounds.play("ride", HERE);
      if (change === "voice") is.voice = true; else is.on = false;
      sounds.update(HERE);
      expect(tones[0].stop, change).toHaveBeenCalledTimes(2);
    }
  });

  it("never piles up", () => {
    const { sounds, ctx } = setup();
    const three = [1, 2, 3, 4].map(() => sounds.play("bell", HERE));
    expect(three).toEqual([true, true, true, false]);
    ctx.currentTime = 5;
    expect(sounds.play("bell", HERE)).toBe(true);
  });

  it("uses the style chosen, and one turned off stays silent", () => {
    const { sounds, tones } = setup();
    sounds.choose((id) => ({ ...SOUND_DEFAULT, style: "B", on: id !== "door" }));
    expect(sounds.play("door", HERE)).toBe(false);
    sounds.play("bell", HERE);
    expect(pitches(tones)).toEqual([988, 784]);
  });
});

describe("a sample on a settings page", () => {
  it("plays the choice asked for, even where it is off, and replaces the one before", async () => {
    const { sounds, tones, is, ctx } = setup();
    is.on = false;
    sounds.sample("bell", { on: false, style: "B", loudness: "loud" });
    expect(pitches(tones)).toEqual([988, 784]);
    sounds.sample("visitor", SOUND_DEFAULT);
    expect(tones[0].stop).toHaveBeenCalledTimes(2);
    ctx.state = "suspended";
    const before = tones.length;
    sounds.sample("bell", SOUND_DEFAULT);
    await Promise.resolve();
    expect(tones.length).toBeGreaterThan(before);
  });
});

describe("moments", () => {
  it("take turns, wherever Koda is", () => {
    const { sounds, tones, ctx } = setup();
    sounds.moment("morning");
    sounds.moment("visitor");
    sounds.moment("visitor");
    sounds.update({ x: 90, z: 90 });
    expect(tones).toHaveLength(5);
    sounds.update(HERE);
    expect(tones).toHaveLength(5);
    ctx.currentTime = 4;
    sounds.update(HERE);
    expect(tones).toHaveLength(10);
    ctx.currentTime = 9;
    sounds.update(HERE);
    expect(tones).toHaveLength(10);
  });

  it("wait for a voice and for the first touch, but not for long", () => {
    vi.useFakeTimers();
    const { sounds, tones, ctx, is } = setup();
    ctx.state = "suspended";
    sounds.moment("perk");
    sounds.update(HERE);
    expect(ctx.resume).toHaveBeenCalled();
    ctx.state = "running";
    is.voice = true;
    sounds.update(HERE);
    expect(tones).toHaveLength(0);
    is.voice = false;
    sounds.update(HERE);
    expect(tones).toHaveLength(4);
    ctx.currentTime = 5;
    is.voice = true;
    sounds.moment("tonight");
    vi.advanceTimersByTime(HEARING.wait * 1000);
    is.voice = false;
    sounds.update(HERE);
    expect(tones).toHaveLength(4);
  });

  it("leaves nothing waiting after the child leaves", () => {
    const { sounds, tones } = setup();
    sounds.moment("morning");
    sounds.stop();
    sounds.update(HERE);
    expect(tones).toHaveLength(0);
  });
});
