// Web Audio API Sound Synthesizer for gamified math interaction FX

import { PreferencesAPI } from "../lib/preferences";

// Sound is one of the family's synced preferences, not a private flag of the
// synthesiser — a parent turning the chimes off should have that hold on the
// tablet the child uses. This module keeps the audio API it always had and
// reads the answer from the store that owns it.
export function isSoundEnabled(): boolean {
  return PreferencesAPI.current().soundEnabled;
}

export function setSoundEnabled(enabled: boolean) {
  PreferencesAPI.update({ soundEnabled: enabled });
}

// Speech is a separate choice from chimes, and the two are separate switches in
// Settings. A parent who wants a silent room turns the effects off; a parent who
// wants nothing talking turns the voice off. Nothing spoken may read the chime
// preference — that is how a recorded "Nice work!" ended up muted by a switch
// labelled "Pops, chimes and fanfares".
export function isVoiceEnabled(): boolean {
  return PreferencesAPI.current().voiceEnabled;
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

/** How a pour goes, so it sounds like the one on screen. */
export interface PourShape {
  /** How long the liquid runs. */
  seconds: number;
  /** How full the receiving bottle is before and after, 0 to 1. */
  from: number;
  to: number;
}

/**
 * Liquid going from one bottle into another, built rather than recorded.
 *
 * Three things make it sound like water. The stream is soft broadband noise.
 * The bottle being filled rings: the air left above the liquid gets shorter, so
 * its note climbs — that rise is how an ear knows a bottle is nearly full. And
 * the bottle being emptied glugs, low and uneven, as air goes back in; a few
 * drips finish it.
 *
 * Kept quiet: a child hears it a hundred times a session.
 */
function pourSound(ctx: AudioContext, now: number, { seconds, from, to }: PourShape = { seconds: 0.62, from: 0.2, to: 0.7 }) {
  const end = now + seconds;
  const frames = Math.floor(ctx.sampleRate * (seconds + 0.1));
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const layer = (q: number, hz: number, hzEnd: number, level: number) => {
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = q;
    band.frequency.setValueAtTime(hz, now);
    band.frequency.exponentialRampToValueAtTime(hzEnd, end);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.08);
    gain.gain.setValueAtTime(level, end - 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.05);
    noise.connect(band);
    band.connect(gain);
    gain.connect(ctx.destination);
  };
  const ring = (fill: number) => 420 + 1100 * Math.min(1, Math.max(0, fill)) ** 1.4;
  layer(0.8, 1500, 1900, 0.035);
  layer(9, ring(from), ring(to), 0.16);
  noise.start(now);
  noise.stop(end + 0.08);

  const bubble = (at: number, hz: number, level: number, long: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(hz * 1.8, at + long);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + long + 0.01);
  };
  // Glugs, unevenly spaced: a metronome of bubbles sounds mechanical.
  for (let at = now + 0.05; at < end - 0.08; at += 0.1 + Math.random() * 0.06) {
    bubble(at, 170 + Math.random() * 90, 0.06, 0.08);
  }
  [0.05, 0.15].forEach((after, i) => bubble(end + after, 900 + i * 260, 0.03, 0.05));
}

export function playSound(type: "pop" | "clink" | "success" | "hint" | "levelup" | "error" | "pour" | "page" | "thud" | "hop" | "bell", shape?: PourShape) {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    if (type === "pour") {
      pourSound(ctx, now, shape);
    } else if (type === "pop") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.08);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === "clink") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.12);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === "success") {
      // Arpeggio C5 E5 G5 C6
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = now + idx * 0.09;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.2, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.25);
      });
    } else if (type === "hint") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, now); // D5
      osc.frequency.setValueAtTime(880, now + 0.1); // A5
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === "levelup") {
      // Fanfare
      const notes = [440, 554.37, 659.25, 880, 1108.73];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = now + idx * 0.1;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.3, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.4);
      });
    } else if (type === "page") {
      /*
       * A page turning, built the same way "pour" is: paper is broadband noise,
       * not a tone. A flip is quick and bright rather than a slow whoosh, so
       * noise runs the whole short span through a highpass whose cutoff rises
       * then falls — the sound of one sheet passing close by and settling.
       */
      const seconds = 0.22;
      const frames = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const rustle = ctx.createBiquadFilter();
      rustle.type = "highpass";
      rustle.Q.value = 0.7;
      rustle.frequency.setValueAtTime(1200, now);
      rustle.frequency.linearRampToValueAtTime(3200, now + 0.08);
      rustle.frequency.linearRampToValueAtTime(1600, now + seconds);

      const sheet = ctx.createGain();
      sheet.gain.setValueAtTime(0.0001, now);
      sheet.gain.exponentialRampToValueAtTime(0.05, now + 0.03);
      sheet.gain.exponentialRampToValueAtTime(0.0001, now + seconds);

      noise.connect(rustle);
      rustle.connect(sheet);
      sheet.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + seconds);
    } else if (type === "thud") {
      /*
       * A cartoon fall: a quick whistle sliding down (tripping over), then a
       * soft thump of a round body landing on grass — funny, never harsh.
       */
      const slide = ctx.createOscillator();
      const slideGain = ctx.createGain();
      slide.type = "sine";
      slide.frequency.setValueAtTime(620, now);
      slide.frequency.exponentialRampToValueAtTime(140, now + 0.32);
      slideGain.gain.setValueAtTime(0.0001, now);
      slideGain.gain.exponentialRampToValueAtTime(0.09, now + 0.03);
      slideGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      slide.connect(slideGain);
      slideGain.connect(ctx.destination);
      slide.start(now);
      slide.stop(now + 0.35);

      const hit = now + 0.33;
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = "sine";
      body.frequency.setValueAtTime(140, hit);
      body.frequency.exponentialRampToValueAtTime(48, hit + 0.22);
      bodyGain.gain.setValueAtTime(0.0001, hit);
      bodyGain.gain.exponentialRampToValueAtTime(0.32, hit + 0.01);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, hit + 0.26);
      body.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      body.start(hit);
      body.stop(hit + 0.27);

      const frames = Math.floor(ctx.sampleRate * 0.12);
      const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
      const grass = ctx.createBufferSource();
      grass.buffer = buffer;
      const muffle = ctx.createBiquadFilter();
      muffle.type = "lowpass";
      muffle.frequency.value = 700;
      const grassGain = ctx.createGain();
      grassGain.gain.setValueAtTime(0.12, hit);
      grassGain.gain.exponentialRampToValueAtTime(0.0001, hit + 0.12);
      grass.connect(muffle);
      muffle.connect(grassGain);
      grassGain.connect(ctx.destination);
      grass.start(hit);
      grass.stop(hit + 0.12);
    } else if (type === "bell") {
      /* A scooter's bell: two quick, bright rings. */
      for (const [at, hz] of [[0, 1960], [0.17, 1960], [0.17, 2637]]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = hz;
        gain.gain.setValueAtTime(0.0001, now + at);
        gain.gain.exponentialRampToValueAtTime(0.06, now + at + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + at);
        osc.stop(now + at + 0.57);
      }
    } else if (type === "hop") {
      /* A light springy boing as feet leave the ground. */
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.13);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === "error") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.setValueAtTime(180, now + 0.1);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  } catch (e) {
    // AudioContext permission silent catch
  }
}

// Play base64 PCM / Audio from Gemini TTS
export function playBase64Pcm(base64Audio: string, sampleRate = 24000) {
  try {
    const ctx = getAudioContext();
    const binaryString = atob(base64Audio);
    const len = binaryString.length;
    const bytes = new Int16Array(len / 2);

    for (let i = 0; i < len; i += 2) {
      const low = binaryString.charCodeAt(i);
      const high = binaryString.charCodeAt(i + 1);
      bytes[i / 2] = (high << 8) | low;
    }

    const float32Data = new Float32Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      float32Data[i] = bytes[i] / 32768.0;
    }

    const buffer = ctx.createBuffer(1, float32Data.length, sampleRate);
    buffer.getChannelData(0).set(float32Data);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    return source;
  } catch (err) {
    console.error("Failed to play PCM audio:", err);
  }
}

// Fallback browser speech synthesis
export function speakWebSpeech(text: string, rateOrOnEnd?: number | (() => void), onEndCallback?: () => void) {
  let rate = 1.0;
  let onEnd = onEndCallback;
  if (typeof rateOrOnEnd === "number") {
    rate = rateOrOnEnd;
  } else if (typeof rateOrOnEnd === "function") {
    onEnd = rateOrOnEnd;
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = Math.max(0.6, Math.min(1.6, rate));
      utterance.pitch = 1.1; // Cheerful friendly pitch
      if (onEnd) {
        utterance.onend = onEnd;
        utterance.onerror = onEnd;
      }
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      onEnd?.();
      return false;
    }
  }
  onEnd?.();
  return false;
}

/** Whether a line is written in Khmer script. */
export const isKhmerText = (text: string): boolean => /[ក-៿]/.test(text);

/**
 * Say a Khmer line with a Khmer voice on this device, or not at all.
 *
 * Neither the server voice nor an English device voice can read Khmer, and a
 * Khmer sentence read by one is noise a child will try to imitate — the same
 * rule the Library follows. Calls `onEnd` either way, so a caller waiting on
 * the line is never left hanging; returns whether anything spoke.
 */
export function speakKhmer(text: string, rate = 1, onEnd?: () => void): boolean {
  try {
    const voice = window.speechSynthesis?.getVoices().find((v) => v.lang.toLowerCase().startsWith("km"));
    if (!voice) {
      onEnd?.();
      return false;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = Math.max(0.6, Math.min(1.6, rate));
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}
