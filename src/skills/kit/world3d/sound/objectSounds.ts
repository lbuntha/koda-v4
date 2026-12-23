import { PreferencesAPI } from "../../../../lib/preferences";
import { voiceSpeaking } from "../../../../lib/voiceActivity";
import { lengthOf, WORLD_SOUNDS, type Recipe, type SoundStyle, type WorldSoundId } from "./worldSounds";

/** A spot on the ground. */
export interface Spot { x: number; z: number }

/** How sounds behave in a world, in one place. Distances are in scene units. */
export const HEARING = {
  /** This near, a thing is at its full loudness; this far, it is silent. */
  full: 4,
  gone: 16,
  /** No more than this many at once: a busy street stays calm. */
  atOnce: 3,
  /** Quiet between two moments (seconds), and how long a moment may wait for its turn. */
  gap: 0.4,
  wait: 20,
  /** Seconds (time constant) to hush everything when somebody speaks. */
  hush: 0.06,
} as const;

export const LOUDNESS = { soft: 0.5, medium: 1, loud: 1.7 } as const;
export type Loudness = keyof typeof LOUDNESS;

export interface SoundChoice { on: boolean; style: SoundStyle; loudness: Loudness }
export const SOUND_DEFAULT: SoundChoice = { on: true, style: "A", loudness: "soft" };

/** 1 beside a thing … 0 too far to hear it. */
export function heardFrom(at: Spot, ear: Spot): number {
  const far = Math.hypot(at.x - ear.x, at.z - ear.z);
  const k = Math.max(0, Math.min(1, (HEARING.gone - far) / (HEARING.gone - HEARING.full)));
  return k * k;
}

export interface ObjectSoundsDeps {
  /** A new audio context, or null where there is none. */
  context(): AudioContext | null;
  speaking(): boolean;
  /** The family's sound switch: off always wins. */
  soundOn(): boolean;
}

export interface ObjectSounds {
  /** Wake browser audio from a user gesture. */
  unlock(): void;
  /** What this family chose for each sound; none = the default. */
  choose(choice: (id: WorldSoundId) => SoundChoice): void;
  /** A thing makes its sound where it stands: louder as the listener comes near. Too far, or somebody speaking: nothing. */
  play(id: WorldSoundId, at: Spot): boolean;
  /** Something for the child to notice, wherever Koda is. Moments take turns, and wait for a voice to finish. */
  moment(id: WorldSoundId): void;
  /** Hear one now, as a settings page's play button: whatever is chosen, and even with the sound switch off. Call it from a tap. */
  sample(id: WorldSoundId, choice: SoundChoice): void;
  /** Every frame, with where the listener stands. */
  update(ear: Spot): void;
  /** Stop one sound, or silence the player and clear its queue on leaving. */
  stop(id?: WorldSoundId): void;
}

interface Playing {
  id: WorldSoundId;
  gain: GainNode;
  loud: number;
  at?: Spot;
  ends: number;
  sources: AudioScheduledSourceNode[];
}

/** Lets things in a 3D world make sounds (SC13-08a). It knows nothing of any one place. */
export function createObjectSounds(deps: ObjectSoundsDeps): ObjectSounds {
  let ctx: AudioContext | null = null;
  let out: GainNode;
  let chosen: (id: WorldSoundId) => SoundChoice = () => SOUND_DEFAULT;
  let ear: Spot = { x: 0, z: 0 };
  let freeAt = 0;
  let playing: Playing[] = [];
  let waiting: { id: WorldSoundId; since: number }[] = [];

  /** The sound hardware, awake; null when it cannot play yet (a browser waits for the first touch). */
  const ready = (): AudioContext | null => {
    try {
      if (!ctx) {
        ctx = deps.context();
        if (!ctx) return null;
        out = ctx.createGain();
        out.connect(ctx.destination);
      }
      if (ctx.state !== "running") {
        void ctx.resume().catch(() => undefined);
        return null;
      }
      return ctx;
    } catch {
      return null;
    }
  };

  const allowed = (id: WorldSoundId) => deps.soundOn() && chosen(id).on && !document.hidden;

  const quiet = (p: Playing) => {
    const now = ctx!.currentTime;
    p.gain.gain.setTargetAtTime(0, now, HEARING.hush);
    for (const source of p.sources) source.stop(now + HEARING.hush * 6);
  };
  const quietAll = () => {
    playing.forEach(quiet);
    playing = [];
  };

  const envelope = (c: AudioContext, to: AudioNode, start: number, seconds: number, gain: number) => {
    const env = c.createGain();
    /* A long sound swells in and out; a short one speaks at once. */
    const long = seconds > 2;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(gain, start + (long ? 0.4 : 0.012));
    if (long) env.gain.setValueAtTime(gain, start + seconds - 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    env.connect(to);
    return env;
  };

  const sound = (c: AudioContext, id: WorldSoundId, at?: Spot, { style, loudness }: SoundChoice = chosen(id)) => {
    const recipe: Recipe = WORLD_SOUNDS[id][style];
    const start = c.currentTime + 0.03;
    const loud = LOUDNESS[loudness];
    const gain = c.createGain();
    gain.gain.value = loud * (at ? heardFrom(at, ear) : 1);
    gain.connect(out);
    const sources: AudioScheduledSourceNode[] = [];
    for (const n of recipe.notes) {
      const osc = c.createOscillator();
      osc.type = n.wave ?? "sine";
      osc.frequency.setValueAtTime(n.hz, start + n.at);
      if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, start + n.at + n.seconds);
      osc.connect(envelope(c, gain, start + n.at, n.seconds, n.gain));
      osc.start(start + n.at);
      osc.stop(start + n.at + n.seconds + 0.02);
      sources.push(osc);
    }
    for (const h of recipe.hiss ?? []) {
      const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * h.seconds), c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = c.createBufferSource();
      const filter = c.createBiquadFilter();
      source.buffer = buffer;
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(h.hz, start + h.at);
      filter.frequency.linearRampToValueAtTime(h.to, start + h.at + h.seconds);
      source.connect(filter);
      filter.connect(envelope(c, gain, start + h.at, h.seconds, h.gain));
      source.start(start + h.at);
      sources.push(source);
    }
    const ends = start + lengthOf(recipe);
    playing.push({ id, gain, loud, at, ends, sources });
    return ends;
  };

  const tidy = (now: number) => {
    playing = playing.filter((p) => {
      if (p.ends > now) return true;
      p.gain.disconnect();
      return false;
    });
  };

  return {
    unlock() {
      if (deps.soundOn() && !document.hidden) ready();
    },
    choose(choice) {
      chosen = choice;
    },
    play(id, at) {
      if (!allowed(id) || deps.speaking() || heardFrom(at, ear) < 0.01) return false;
      const c = ready();
      if (!c) return false;
      tidy(c.currentTime);
      if (playing.length >= HEARING.atOnce) return false;
      sound(c, id, at);
      return true;
    },
    moment(id) {
      if (!allowed(id) || waiting.some((w) => w.id === id)) return;
      waiting.push({ id, since: Date.now() });
    },
    sample(id, choice) {
      ready();
      const c = ctx;
      if (!c) return;
      const go = () => {
        quietAll();
        sound(c, id, undefined, choice);
      };
      if (c.state === "running") go();
      else void c.resume().then(go).catch(() => undefined);
    },
    update(next) {
      ear = { x: next.x, z: next.z };
      if (!playing.length && !waiting.length) return;
      if (!deps.soundOn() || document.hidden) {
        quietAll();
        waiting = [];
        return;
      }
      const voice = deps.speaking();
      if (voice) quietAll();
      waiting = waiting.filter((w) => Date.now() - w.since < HEARING.wait * 1000 && chosen(w.id).on);
      if (ctx) {
        const now = ctx.currentTime;
        tidy(now);
        for (const p of playing) if (p.at) p.gain.gain.setTargetAtTime(p.loud * heardFrom(p.at, ear), now, 0.1);
      }
      if (!waiting.length || voice) return;
      const c = ready();
      if (!c || c.currentTime < freeAt) return;
      freeAt = sound(c, waiting.shift()!.id) + HEARING.gap;
    },
    stop(id) {
      if (id !== undefined) {
        for (const p of playing) if (p.id === id) quiet(p);
        playing = playing.filter((p) => p.id !== id);
        waiting = waiting.filter((w) => w.id !== id);
        return;
      }
      if (ctx) quietAll();
      waiting = [];
      freeAt = 0;
    },
  };
}

/** The app's one player for things in a world. */
export const objectSounds = createObjectSounds({
  context() {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return Context ? new Context() : null;
  },
  speaking: voiceSpeaking,
  soundOn: () => PreferencesAPI.current().soundEnabled,
});
