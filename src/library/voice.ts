/**
 * Reading a story aloud, under the same rules as every skill.
 *
 * The rules come from the skill SDK, restated for a module that is not a skill:
 * yield while the live voice coach holds the floor; honour the learner's own
 * "Koda's Voice" switch; a recorded clip first; then the server's voice; then the
 * device's.
 *
 * Khmer is the exception and deliberately so. Neither the server voice nor most
 * devices can read Khmer, and a Khmer sentence read by an English voice is noise
 * a child will try to imitate. So Khmer is only spoken from a recording or a
 * device voice that is actually Khmer — and `canSpeak` says so up front, so a page
 * can leave out a speaker button rather than show one that stays silent.
 */

import { playClip, stopClip, voiceFloorHeld } from "../lib/voiceClips";
import { tutorHeaders } from "../lib/tutorApi";
import { isVoiceEnabled, playBase64Pcm, speakWebSpeech } from "../utils/audio";
import type { Language, Passage, Sentence } from "./data/passage";
import { cachedClipUrl, clipUrl } from "./clips";

const SERVER_TIMEOUT_MS = 4_000;

function deviceVoiceFor(lang: Language): SpeechSynthesisVoice | null {
  try {
    const want = lang === "km" ? "km" : "en";
    return window.speechSynthesis?.getVoices().find((v) => v.lang.toLowerCase().startsWith(want)) ?? null;
  } catch {
    return null;
  }
}

/**
 * Whether this language can be read aloud here, and if not, why — so a page can
 * say "Koda's voice is off" rather than blame the device for a switch the family
 * turned off themselves.
 */
export function voiceStatus(lang: Language): "ok" | "off" | "no-voice" {
  if (!isVoiceEnabled()) return "off";
  return lang === "en" || deviceVoiceFor("km") !== null ? "ok" : "no-voice";
}

/** Whether anything can read this language aloud on this device right now. */
export const canSpeak = (lang: Language): boolean => voiceStatus(lang) === "ok";

async function serverVoice(text: string, controller: AbortController): Promise<string | null> {
  const timer = setTimeout(() => controller.abort(), SERVER_TIMEOUT_MS);
  try {
    const res = await fetch("/api/tutor/speech", {
      method: "POST",
      headers: await tutorHeaders(),
      body: JSON.stringify({ text, voice: "Kore" }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { audio?: string };
    return data.audio ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let playing: HTMLAudioElement | null = null;
let playingFrame: number | null = null;
let audioElement: HTMLAudioElement | null = null;
let finishPlaying: ((played: boolean) => void) | null = null;
let cancelServerSpeech: (() => void) | null = null;
let recordingRun = 0;

/** One configured media element is reused so iOS keeps playback permission between sentences. */
function recordingPlayer(): HTMLAudioElement {
  const player = audioElement ?? (audioElement = new Audio());
  player.preload = "auto";
  player.setAttribute("playsinline", "");
  return player;
}

/** Play a book recording. Resolves true when it played to the end, false if it could not play. */
async function playRecording(clipId: string, onTime?: (elapsedMs: number | null, durationMs?: number) => void): Promise<boolean> {
  const run = recordingRun;
  // Keep the actual play call synchronous after a user taps the reader control
  // whenever prefetch has already prepared the clip. This matters on Safari and
  // mobile browsers, which reject playback after a late network await.
  const url = cachedClipUrl(clipId) ?? await clipUrl(clipId);
  if (!url || run !== recordingRun) return false;
  return new Promise<boolean>((resolve) => {
    try {
      // Mobile Safari is much more reliable when a reader reuses one media
      // element for a sequence of clips instead of creating one per sentence.
      const a = recordingPlayer();
      a.pause();
      a.src = url;
      a.currentTime = 0;
      a.load();
      playing = a;
      let settled = false;
      const finish = (played: boolean) => {
        if (settled) return;
        settled = true;
        if (finishPlaying === finish) finishPlaying = null;
        if (playing === a) playing = null;
        if (playingFrame !== null) cancelAnimationFrame(playingFrame);
        playingFrame = null;
        onTime?.(null);
        resolve(played);
      };
      finishPlaying = finish;
      const follow = () => {
        onTime?.(a.currentTime * 1000, Number.isFinite(a.duration) ? a.duration * 1000 : undefined);
        if (!a.paused && !a.ended) playingFrame = requestAnimationFrame(follow);
      };
      a.onended = () => finish(true);
      a.onerror = () => finish(false);
      // A clip that reaches its end pauses *before* it says it has ended — so a
      // pause at the end is the end, and only a pause anywhere else is playback
      // cut short. Reading this one as a failure is what stopped a page after
      // its first sentence.
      a.onpause = () => finish(a.ended || (a.duration > 0 && a.currentTime >= a.duration - 0.05));
      void a.play().then(follow).catch(() => finish(false));
    } catch {
      resolve(false);
    }
  });
}

/** Play a saved book clip without falling back to generated speech. */
export async function playBookRecording(clipId: string): Promise<boolean> {
  if (voiceFloorHeld()) return false;
  stop();
  return playRecording(clipId);
}

/** Whether this sentence can be read aloud here: its own recording, or a voice for its language. */
export const sentenceSpeaks = (book: Pick<Passage, "language">, s: Pick<Sentence, "audio">): boolean =>
  !!s.audio || (isVoiceEnabled() && canSpeak(book.language));

/**
 * Say `text`. A book's own recording comes first when `clipId` is given; then the
 * voices below. Resolves when it has been said, or at once if it will not be.
 * Never rejects.
 *
 * Resolves `true` only when something actually played. A browser that refuses
 * the recording — the tap came too late to count as a gesture, or the device
 * will not play audio at all — hands back `false`, and so does a language this
 * device has no voice for. Silence is the one thing a reader cannot see, so a
 * page that asked to be read aloud and got nothing has to be able to say so.
 */
export async function say(text: string, lang: Language, clipId?: string, onTime?: (elapsedMs: number | null, durationMs?: number) => void): Promise<boolean> {
  if (!text || voiceFloorHeld()) return false;
  stop();
  const run = recordingRun;
  if (clipId && (await playRecording(clipId, onTime))) return true;
  if (run !== recordingRun) return false;
  if (!isVoiceEnabled()) return false;

  let done!: () => void;
  const finished = new Promise<void>((resolve) => (done = resolve));
  if (playClip(text, 1, done)) return finished.then(() => true);

  if (lang === "km") {
    const v = deviceVoiceFor("km");
    if (!v) return false;
    return new Promise<boolean>((resolve) => {
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.voice = v;
        u.lang = v.lang;
        u.onend = () => resolve(true);
        u.onerror = () => resolve(false);
        window.speechSynthesis.speak(u);
      } catch {
        resolve(false);
      }
    });
  }

  const request = new AbortController();
  const cancelRequest = () => request.abort();
  cancelServerSpeech = cancelRequest;
  const audio = await serverVoice(text, request);
  if (cancelServerSpeech !== cancelRequest) return false;
  cancelServerSpeech = null;
  if (audio) {
    const source = playBase64Pcm(audio);
    if (source) return new Promise<boolean>((resolve) => {
      cancelServerSpeech = () => {
        source.onended = null;
        source.stop();
        resolve(false);
      };
      source.onended = () => {
        cancelServerSpeech = null;
        resolve(true);
      };
    });
  }
  return new Promise<boolean>((resolve) => {
    speakWebSpeech(text, 0.95, () => resolve(true));
  });
}

export function stop() {
  recordingRun++;
  const cancel = cancelServerSpeech;
  cancelServerSpeech = null;
  cancel?.();
  if (playingFrame !== null) cancelAnimationFrame(playingFrame);
  playingFrame = null;
  const current = playing;
  const finish = finishPlaying;
  finishPlaying = null;
  finish?.(false);
  try {
    current?.pause();
  } catch {
    /* already stopped */
  }
  playing = null;
  stopClip();
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* no speech engine */
  }
}

/** A device voice for any language code (fr, ar, zh …), or none. */
function anyDeviceVoice(lang: string): SpeechSynthesisVoice | null {
  try {
    const want = lang.toLowerCase();
    return window.speechSynthesis?.getVoices().find((v) => v.lang.toLowerCase().startsWith(want)) ?? null;
  } catch {
    return null;
  }
}

/** Whether this device can read a language course's text aloud without a recording. */
export function canSpeakAny(lang: string): boolean {
  if (lang === "en" || lang === "km") return canSpeak(lang);
  return isVoiceEnabled() && anyDeviceVoice(lang) !== null;
}

/**
 * Say `text` in any course's language: its recording first; English and Khmer
 * as `say` does; another language only with this device's voice for it, never
 * an English voice reading French. Resolves `true` when something played.
 */
export async function sayAny(text: string, lang: string, clipId?: string): Promise<boolean> {
  if (lang === "en" || lang === "km") return say(text, lang, clipId);
  if (!text || voiceFloorHeld()) return false;
  stop();
  if (clipId && (await playRecording(clipId))) return true;
  if (!isVoiceEnabled()) return false;
  const v = anyDeviceVoice(lang);
  if (!v) return false;
  return new Promise<boolean>((resolve) => {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v;
      u.lang = v.lang;
      u.onend = () => resolve(true);
      u.onerror = () => resolve(false);
      window.speechSynthesis.speak(u);
    } catch {
      resolve(false);
    }
  });
}
