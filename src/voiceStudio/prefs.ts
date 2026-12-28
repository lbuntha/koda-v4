import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { availableLanguages, BASE_LANGUAGE } from '../lib/i18n';
import { COMMON_VOICE } from '../lib/voiceClips';
import { GEMINI_VOICES, type GeminiVoice } from './api';

/**
 * Voice Studio's choices — language, Gemini voice, which grades get a voice,
 * auto-approve — shared by every place it appears (the overview, Common, a
 * skill's Voice tab), and kept on this device.
 */

const KEY = 'koda_voice_studio_v1';
/** "Make voice for": up to this grade. 12 is every grade. */
export const GRADE_CAPS = [1, 2, 3, 4, 5, 6, 12] as const;
export const DEFAULT_GRADE_CAP = 3;

export interface VoicePrefs {
  lang: string;
  voice: GeminiVoice;
  autoApprove: boolean;
  upToGrade: number;
}

/** A skill's English ships in the app; only the shared voice also takes English recordings. */
export const voiceLanguages = (skillId?: string) => {
  const all = availableLanguages();
  const others = all.filter((l) => l.code !== BASE_LANGUAGE);
  return skillId === COMMON_VOICE
    ? [...others, ...all.filter((l) => l.code === BASE_LANGUAGE)]
    : others;
};

/** The chosen language, or the first one this voice can be recorded in. */
export const voiceLanguageFor = (lang: string, skillId?: string): string => {
  const languages = voiceLanguages(skillId);
  return languages.some((l) => l.code === lang)
    ? lang
    : (languages[0]?.code ?? lang);
};

function read(): VoicePrefs {
  let raw: Partial<VoicePrefs> = {};
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<VoicePrefs>;
  } catch {
    /* defaults */
  }
  return {
    lang: voiceLanguageFor(raw.lang ?? 'km', COMMON_VOICE),
    voice: GEMINI_VOICES.includes(raw.voice as GeminiVoice)
      ? (raw.voice as GeminiVoice)
      : 'lila',
    autoApprove: Boolean(raw.autoApprove),
    upToGrade: GRADE_CAPS.includes(raw.upToGrade as (typeof GRADE_CAPS)[number])
      ? (raw.upToGrade as number)
      : DEFAULT_GRADE_CAP,
  };
}

const listeners = new Set<() => void>();
let current: VoicePrefs | null = null;
const snapshot = () => (current ??= read());
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useVoicePrefs(): [
  VoicePrefs,
  (patch: Partial<VoicePrefs>) => void,
] {
  const prefs = useSyncExternalStore(subscribe, snapshot, snapshot);
  const set = useCallback((patch: Partial<VoicePrefs>) => {
    current = { ...snapshot(), ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(current));
    } catch {
      /* preferences only */
    }
    listeners.forEach((cb) => cb());
  }, []);
  return [prefs, set];
}

/** For tests: forget the cached choices so the next read sees localStorage. */
export const resetVoicePrefs = () => {
  current = null;
};

/** One sound at a time across Voice Studio. */
const sound = { audio: null as HTMLAudioElement | null, id: '' };

export function usePlayer() {
  const [playing, setPlaying] = useState('');
  const stop = useCallback(() => {
    sound.audio?.pause();
    sound.audio = null;
    sound.id = '';
    setPlaying('');
  }, []);
  const play = useCallback(
    (id: string, url: string | null | undefined) => {
      stop();
      if (!url) return;
      const audio = new Audio(url);
      sound.audio = audio;
      sound.id = id;
      setPlaying(id);
      const done = () => {
        if (sound.audio === audio) stop();
      };
      audio.addEventListener('ended', done);
      audio.addEventListener('error', done);
      void audio.play().catch(done);
    },
    [stop],
  );
  useEffect(() => stop, [stop]);
  return { playing, play, stop };
}
