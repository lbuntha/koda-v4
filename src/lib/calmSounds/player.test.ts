import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CALM_MIX, createCalmPlayer } from "./player";
import { CALM_SOUNDS, type CalmSoundId } from "./sounds";

/** Just enough of Web Audio to see what was asked of it. */
class FakeParam {
  value = 0;
  target = 0;
  setTargetAtTime(v: number) { this.target = v; }
  setValueAtTime(v: number) { this.value = v; }
  exponentialRampToValueAtTime() {}
}
class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  type = "";
  buffer: unknown = null;
  loop = false;
  loopEnd = 0;
  start = vi.fn();
  stop = vi.fn();
  connect = vi.fn();
}
class FakeContext {
  state = "running";
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  gains: FakeNode[] = [];
  sources: FakeNode[] = [];
  tones: FakeNode[] = [];
  resume = vi.fn(async () => void (this.state = "running"));
  suspend = vi.fn(async () => void (this.state = "suspended"));
  private made(list: FakeNode[]) { const n = new FakeNode(); list.push(n); return n; }
  createGain() { return this.made(this.gains); }
  createBufferSource() { return this.made(this.sources); }
  createOscillator() { return this.made(this.tones); }
  createBiquadFilter() { return new FakeNode(); }
  createBuffer(_: number, n: number) { const d = new Float32Array(n); return { getChannelData: () => d }; }
}

function setup(on = true) {
  const ctx = new FakeContext();
  const state = { on, voice: false, changed: () => {} };
  const context = vi.fn(() => ctx as unknown as AudioContext);
  const player = createCalmPlayer({
    context,
    speaking: () => state.voice,
    soundOn: () => state.on,
    onSoundSwitch: (cb) => ((state.changed = cb), () => (state.changed = () => {})),
  });
  /** The whole player's loudness: the first gain made. */
  const loud = () => ctx.gains[0].gain.target;
  return { ctx, state, context, player, loud };
}
const hide = (hidden: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
  document.dispatchEvent(new Event("visibilitychange"));
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  hide(false);
  vi.useRealTimers();
});

describe("the calm sound player", () => {
  it("makes no sound at all while the family's sound is off, and follows the switch", () => {
    const { ctx, state, context, player } = setup(false);
    player.play("rain");
    expect(context).not.toHaveBeenCalled();
    expect(player.sounding()).toBe("off");
    state.on = true;
    state.changed();
    expect(player.sounding()).toBe("rain");
    state.on = false;
    state.changed();
    expect(player.sounding()).toBe("off");
    expect(ctx.sources[0].stop).toHaveBeenCalled();
  });

  it.each(Object.keys(CALM_SOUNDS) as CalmSoundId[])("plays %s", (id) => {
    const { ctx, player } = setup();
    player.play(id);
    expect(player.sounding()).toBe(id);
    expect(ctx.sources.length + ctx.tones.length).toBeGreaterThan(0);
  });

  it("dips under a voice and comes back after it", () => {
    const { state, player, loud } = setup();
    player.setVolume(0.5);
    player.play("rain");
    const full = loud();
    state.voice = true;
    vi.advanceTimersByTime(300);
    expect(loud()).toBeCloseTo(full * CALM_MIX.underVoice);
    state.voice = false;
    vi.advanceTimersByTime(300);
    expect(loud()).toBeCloseTo(full);
  });

  it("fades the last sound out when another is chosen: one at a time", () => {
    const { ctx, player } = setup();
    player.play("rain");
    const rain = ctx.gains[1];
    player.play("hush");
    expect(rain.gain.target).toBe(0);
    expect(ctx.sources[0].stop).toHaveBeenCalled();
    expect(ctx.sources[1].stop).not.toHaveBeenCalled();
  });

  it("does not start over when the same sound is asked for twice", () => {
    const { ctx, player } = setup();
    player.play("rain");
    player.play("rain");
    expect(ctx.sources).toHaveLength(1);
  });

  it("stops on leaving, rests the phone's sound, and no touch wakes it", () => {
    const { ctx, player } = setup();
    player.play("beat");
    player.stop();
    const notes = ctx.tones.length;
    ctx.currentTime = 10;
    vi.advanceTimersByTime(5000);
    expect(ctx.tones).toHaveLength(notes);
    expect(ctx.state).toBe("suspended");
    window.dispatchEvent(new Event("pointerdown"));
    expect(ctx.state).toBe("suspended");
  });

  it("coming straight back keeps playing: the old goodbye does not silence it", () => {
    const { ctx, player } = setup();
    player.play("rain");
    player.stop();
    player.play("rain");
    vi.advanceTimersByTime(5000);
    expect(ctx.suspend).not.toHaveBeenCalled();
    expect(player.sounding()).toBe("rain");
  });

  it("pauses while the app is hidden, and starts on a touch when the browser waits for one", () => {
    const { ctx, player } = setup();
    player.play("rain");
    hide(true);
    expect(ctx.state).toBe("suspended");
    hide(false);
    expect(ctx.state).toBe("running");
    ctx.state = "suspended";
    window.dispatchEvent(new Event("pointerdown"));
    expect(ctx.state).toBe("running");
  });

  it("after a long hold-up carries on, never rushing the missed notes", () => {
    const { ctx, player } = setup();
    player.play("steps");
    const before = ctx.tones.length;
    ctx.currentTime = 60;
    vi.advanceTimersByTime(160);
    expect(ctx.tones.length - before).toBeLessThan(8);
  });
});
