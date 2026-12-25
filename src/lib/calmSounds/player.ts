import { PreferencesAPI } from "../preferences";
import { voiceSpeaking } from "../voiceActivity";
import { CALM_SOUNDS, SHOP_TUNES, type Calls, type CalmPick, type CalmSound, type ShopTuneId, type Tune, type Wash } from "./sounds";

/** How the player behaves, in one place. */
export const CALM_MIX = {
  /** Seconds (time constant) to fade a sound in, and out. */
  fadeIn: 0.6,
  fadeOut: 0.4,
  /** How loud it stays under a voice, and how quickly it dips and comes back. */
  underVoice: 0.18,
  dip: 0.12,
  back: 0.5,
  /** The loudest the child's slider goes (slider 1). */
  loudest: 1.4,
} as const;

/** How often the player looks for a voice and lines up the next notes. */
const TICK_MS = 150;
/** Notes are lined up this far ahead (seconds), so a busy phone never drops one. */
const AHEAD = 0.6;
/** After a fade-out this long (seconds), the old sound's parts are let go. */
const GONE = 2.5;
const NOISE_SECONDS = 5;
const NOISE_SEAM = 3000;

export interface CalmPlayerDeps {
  /** A new audio context, or null where there is none. */
  context(): AudioContext | null;
  speaking(): boolean;
  /** The family's sound switch: off always wins. */
  soundOn(): boolean;
  onSoundSwitch(changed: () => void): () => void;
}

export interface CalmPlayer {
  /** Play this sound (one at a time; the last one fades out), or "off". */
  play(pick: CalmPick | ShopTuneId): void;
  /** Loudness, 0–1. */
  setVolume(volume: number): void;
  /** Leaving: fade out and let everything go. */
  stop(): void;
  /** What is really sounding now ("off" when the family's sound is off). */
  sounding(): Sounding;
}

type Sounding = Exclude<CalmPick, "music"> | ShopTuneId;

interface Layer {
  gain: GainNode;
  /** The next note or call, and what plays it. */
  steps: { next: number; every: number; play(at: number, n: number): void; n: number }[];
  sources: AudioScheduledSourceNode[];
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const between = ([from, to]: readonly [number, number]) => from + Math.random() * (to - from);

/** Soft brown-ish noise that loops with no click: its end is mixed into its start. */
function makeNoise(ctx: AudioContext): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * NOISE_SECONDS);
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) data[i] = last = 0.86 * last + 0.14 * (Math.random() * 2 - 1);
  for (let i = 0; i < NOISE_SEAM; i++) {
    const f = i / NOISE_SEAM;
    data[i] = data[i] * Math.sqrt(f) + data[n - NOISE_SEAM + i] * Math.sqrt(1 - f);
  }
  return buffer;
}

export function createCalmPlayer(deps: CalmPlayerDeps): CalmPlayer {
  let ctx: AudioContext | null = null;
  let out: GainNode;
  let noise: AudioBuffer;
  let layer: Layer | null = null;
  let wanted: Sounding = "off";
  let current: Sounding = "off";
  let volume = 0.6;
  let dipped = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let resting: ReturnType<typeof setTimeout> | undefined;
  let unlisten: (() => void) | undefined;

  const open = (): AudioContext | null => {
    if (ctx) return ctx;
    try {
      ctx = deps.context();
      if (!ctx) return null;
      out = ctx.createGain();
      out.gain.value = 0;
      out.connect(ctx.destination);
      noise = makeNoise(ctx);
    } catch {
      ctx = null;
    }
    return ctx;
  };

  /** A browser may only start sound on a touch: tried again on each one. Never while hidden. */
  const wake = () => {
    if (ctx && current !== "off" && !document.hidden && ctx.state !== "running") void ctx.resume().catch(() => undefined);
  };

  const mix = (seconds: number) => {
    if (!ctx) return;
    out.gain.setTargetAtTime(volume * CALM_MIX.loudest * (dipped ? CALM_MIX.underVoice : 1), ctx.currentTime, seconds);
  };

  const tone = (to: AudioNode, at: number, hz: number, seconds: number, gain: number, wave: OscillatorType = "sine", slideTo?: number) => {
    if (!ctx || !hz) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + seconds);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + Math.min(seconds * 0.3, seconds > 5 ? 1.6 : 0.09));
    env.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(env);
    env.connect(to);
    osc.start(at);
    osc.stop(at + seconds + 0.02);
  };

  const addWash = (l: Layer, wash: Wash) => {
    const c = ctx!;
    const source = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    source.buffer = noise;
    source.loop = true;
    source.loopEnd = NOISE_SECONDS - NOISE_SEAM / c.sampleRate;
    filter.type = wash.filter;
    filter.frequency.value = wash.hz;
    gain.gain.value = wash.gain;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(l.gain);
    if (wash.drift) {
      const drift = c.createOscillator();
      const depth = c.createGain();
      drift.frequency.value = 0.13;
      depth.gain.value = wash.drift;
      drift.connect(depth);
      depth.connect(filter.frequency);
      drift.start();
      l.sources.push(drift);
    }
    source.start();
    l.sources.push(source);
  };

  const call = (to: AudioNode, calls: Calls, at: number) => {
    const first = between(calls.hz);
    const count = Math.round(between(calls.count));
    for (let i = 0; i < count; i++) {
      tone(to, at + (i * calls.gapMs) / 1000, first * (1 + i * (calls.climb ?? 0)), calls.seconds, calls.gain, "sine", first * calls.slide);
    }
  };

  const note = (to: AudioNode, tune: Tune, at: number, n: number) => {
    tone(to, at, tune.notes[n % tune.notes.length], tune.seconds, tune.gain, tune.wave);
    if (n % 4 === 0) {
      const low = tune.low[(n / 4) % tune.low.length];
      const seconds = (tune.stepMs * 4.4) / 1000;
      tone(to, at, low * 2, seconds, tune.gain * 0.5);
      tone(to, at, low * 3, seconds, tune.gain * 0.35);
      if (tune.beat) tone(to, at, 150, 0.16, 0.16, "sine", 62);
    }
    if (tune.beat && n % 4 === 2) tone(to, at, 2400, 0.04, 0.012);
  };

  const fadeAway = () => {
    const old = layer;
    layer = null;
    if (!old || !ctx) return;
    const now = ctx.currentTime;
    old.gain.gain.setTargetAtTime(0, now, CALM_MIX.fadeOut);
    for (const source of old.sources) source.stop(now + GONE);
  };

  const begin = (sound: CalmSound) => {
    const c = ctx!;
    const now = c.currentTime;
    const l: Layer = { gain: c.createGain(), steps: [], sources: [] };
    l.gain.gain.value = 0;
    l.gain.gain.setTargetAtTime(sound.level, now, CALM_MIX.fadeIn);
    l.gain.connect(out);
    for (const wash of sound.washes ?? []) addWash(l, wash);
    const { calls, tune } = sound;
    if (calls) l.steps.push({ next: now + 0.1, every: calls.everyMs / 1000, n: 0, play: (at) => call(l.gain, calls, at) });
    if (tune) l.steps.push({ next: now + 0.1, every: tune.stepMs / 1000, n: 0, play: (at, n) => note(l.gain, tune, at, n) });
    layer = l;
  };

  const tick = () => {
    if (!ctx) return;
    const voice = deps.speaking();
    if (voice !== dipped) {
      dipped = voice;
      mix(voice ? CALM_MIX.dip : CALM_MIX.back);
    }
    const now = ctx.currentTime;
    for (const step of layer?.steps ?? []) {
      /* Held up (a page loading): carry on from now rather than rushing the missed notes. */
      if (step.next < now) step.next = now + 0.05;
      while (step.next < now + AHEAD) {
        step.play(step.next, step.n++);
        step.next += step.every;
      }
    }
  };

  const listen = () => {
    if (unlisten) return;
    const visible = () => {
      if (!ctx) return;
      if (document.hidden) void ctx.suspend().catch(() => undefined);
      else wake();
    };
    const touches = ["pointerdown", "pointerup", "keydown"] as const;
    document.addEventListener("visibilitychange", visible);
    for (const type of touches) window.addEventListener(type, wake, true);
    const offSwitch = deps.onSoundSwitch(apply);
    unlisten = () => {
      document.removeEventListener("visibilitychange", visible);
      for (const type of touches) window.removeEventListener(type, wake, true);
      offSwitch();
    };
  };

  /** Fade out, then let the phone's sound hardware rest. */
  const rest = () => {
    fadeAway();
    clearInterval(timer);
    timer = undefined;
    clearTimeout(resting);
    resting = setTimeout(() => void ctx?.suspend().catch(() => undefined), GONE * 1000);
  };

  function apply() {
    const next = deps.soundOn() ? wanted : "off";
    if (next === current) return;
    if (next === "off") {
      current = "off";
      rest();
      return;
    }
    if (!open()) return;
    clearTimeout(resting);
    current = next;
    fadeAway();
    wake();
    dipped = deps.speaking();
    mix(0.05);
    begin({ ...CALM_SOUNDS, ...SHOP_TUNES }[next]);
    tick();
    timer ??= setInterval(tick, TICK_MS);
  }

  return {
    play(pick) {
      /* Songs are the music player's: this one stays quiet under them. */
      wanted = pick === "music" ? "off" : pick;
      listen();
      apply();
    },
    setVolume(next) {
      volume = clamp01(next);
      mix(0.1);
    },
    stop() {
      wanted = "off";
      apply();
      unlisten?.();
      unlisten = undefined;
    },
    sounding: () => current,
  };
}

/** The app's one calm-sound player: two can never play over each other. */
export const calmPlayer = createCalmPlayer({
  context() {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return Context ? new Context() : null;
  },
  speaking: voiceSpeaking,
  soundOn: () => PreferencesAPI.current().soundEnabled,
  onSoundSwitch: (changed) => PreferencesAPI.subscribe(changed),
});
