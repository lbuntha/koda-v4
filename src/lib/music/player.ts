import type { Mood } from "./scenes";
import type { Track } from "./tracks";

/** How the music behaves, in one place. */
export const MUSIC_MIX = {
  /** Seconds (time constant) to come in, and to go out. */
  fadeIn: 1.2,
  fadeOut: 0.35,
  /** How loud it stays under a voice, and how quickly it dips and comes back. */
  underVoice: 0.15,
  dip: 0.12,
  back: 0.8,
  /** The loudest the slider goes: always under voices and taps. */
  loudest: 0.55,
} as const;

const TICK_MS = 150;
/** After a fade-out this long (ms), the song is really stopped. */
const GONE_MS = 1400;
/** Nothing could be played (offline, nothing kept): look again after this long. */
const RETRY_MS = 60_000;

export interface MusicOutput {
  element: HTMLAudioElement;
  context: AudioContext;
  gain: GainNode;
}

export interface MusicPlayerDeps {
  /** A new way to play, or null where there is none. An iPhone ignores an element's own volume, so loudness is a gain. */
  open(): MusicOutput | null;
  speaking(): boolean;
  next(mood: Mood, last: string | null): Promise<{ track: Track; blob: Blob } | null>;
}

export interface MusicPlayer {
  /** Play songs of this mood, one after another; null fades out. The same mood again changes nothing. */
  play(mood: Mood | null): void;
  /** Loudness, 0–1. */
  setVolume(volume: number): void;
  /** Songs changed, or the internet is back: try again if it is quiet. */
  retry(): void;
  /** The song playing now. */
  sounding(): Track | null;
}

export function createMusicPlayer(deps: MusicPlayerDeps): MusicPlayer {
  let out: MusicOutput | null = null;
  let mood: Mood | null = null;
  let volume = 0.5;
  let dipped = false;
  let playing: Track | null = null;
  let last: string | null = null;
  let url: string | null = null;
  /** Goes up on every change, so a slow answer for the place before is dropped. */
  let turn = 0;
  let looking = false;
  let ticking: ReturnType<typeof setInterval> | undefined;
  let later: ReturnType<typeof setTimeout> | undefined;

  const mix = (seconds: number) => {
    if (!out) return;
    const level = mood && playing ? volume * MUSIC_MIX.loudest * (dipped ? MUSIC_MIX.underVoice : 1) : 0;
    out.gain.gain.setTargetAtTime(level, out.context.currentTime, seconds);
  };

  /** A browser may only start sound on a touch: tried again on each one. Never while hidden. */
  const wake = () => {
    if (!out || !mood || !playing || document.hidden) return;
    if (out.context.state !== "running") void out.context.resume().catch(() => undefined);
    if (out.element.paused) void out.element.play().catch(() => undefined);
  };

  const letGo = () => {
    playing = null;
    out?.element.pause();
    if (url) URL.revokeObjectURL(url);
    url = null;
  };

  const start = async () => {
    const mine = ++turn;
    clearTimeout(later);
    if (!mood) return;
    looking = true;
    const song = await deps.next(mood, last).catch(() => null);
    if (mine !== turn) return;
    looking = false;
    if (!song) {
      later = setTimeout(() => void start(), RETRY_MS);
      return;
    }
    out ??= deps.open();
    if (!out) return;
    out.element.onended = () => { letGo(); void start(); };
    out.element.onerror = () => {
      if (!playing) return;
      letGo();
      later = setTimeout(() => void start(), RETRY_MS);
    };
    letGo();
    url = URL.createObjectURL(song.blob);
    out.element.src = url;
    playing = song.track;
    last = song.track.id;
    dipped = deps.speaking();
    out.gain.gain.setValueAtTime(0, out.context.currentTime);
    mix(MUSIC_MIX.fadeIn);
    wake();
  };

  const tick = () => {
    const voice = deps.speaking();
    if (voice === dipped) return;
    dipped = voice;
    mix(voice ? MUSIC_MIX.dip : MUSIC_MIX.back);
  };

  const visible = () => {
    if (document.hidden) {
      out?.element.pause();
      void out?.context.suspend().catch(() => undefined);
    } else wake();
  };
  const touches = ["pointerdown", "pointerup", "keydown"] as const;
  const listen = (on: boolean) => {
    if (on === (ticking !== undefined)) return;
    if (on) ticking = setInterval(tick, TICK_MS);
    else {
      clearInterval(ticking);
      ticking = undefined;
    }
    const change = on ? "addEventListener" : "removeEventListener";
    document[change]("visibilitychange", visible);
    for (const type of touches) window[change](type, wake, true);
  };

  return {
    play(next) {
      if (next === mood) return;
      const fading = playing !== null;
      mood = next;
      looking = false;
      const mine = ++turn;
      clearTimeout(later);
      listen(next !== null);
      if (!fading) return void (next && start());
      out!.gain.gain.setTargetAtTime(0, out!.context.currentTime, MUSIC_MIX.fadeOut);
      later = setTimeout(() => {
        if (mine !== turn) return;
        letGo();
        if (mood) void start();
        else void out?.context.suspend().catch(() => undefined);
      }, GONE_MS);
    },
    setVolume(next) {
      volume = Math.max(0, Math.min(1, next));
      mix(0.1);
    },
    retry() {
      if (mood && !playing && !looking) void start();
    },
    sounding: () => playing,
  };
}

/** Plays through the browser's own audio element, so a long song is never unpacked into memory. */
export function openOutput(): MusicOutput | null {
  const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return null;
  try {
    const context = new Context();
    const element = new Audio();
    element.setAttribute("playsinline", "");
    const gain = context.createGain();
    gain.gain.value = 0;
    context.createMediaElementSource(element).connect(gain);
    gain.connect(context.destination);
    return { element, context, gain };
  } catch {
    return null;
  }
}
