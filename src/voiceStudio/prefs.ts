import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { availableLanguages, BASE_LANGUAGE, skillLanguage } from '../lib/i18n';
import { GEMINI_VOICES, type GeminiVoice } from './api';

/**
 * Voice Studio's choices — language, Gemini voice, which grades get a voice,
 * auto-approve — shared by every place it appears (the overview, Common, a
 * skill's Voice tab), and kept on this device.
 */

const KEY = 'koda_voice_studio_v1';
/** "Make voice for": up to this grade. 12 is every grade. */
export const GRADE_CAPS = [-1, 0, 1, 2, 3, 4, 5, 6, 12] as const;
export const DEFAULT_GRADE_CAP = 3;

export interface VoicePrefs {
  lang: string;
  /** Who speaks each language. */
  actors: Record<string, GeminiVoice>;
  /** The Koda Voice reader of each language, and how they speak. */
  voxVoices: Record<string, string>;
  voxStyle: string;
  /** Which AI voice reads: chosen once for every skill. */
  source: 'gemini' | 'vox';
  autoApprove: boolean;
  upToGrade: number;
}

/** Khmer and any later language, then English. A skill that teaches English has only English. */
export const voiceLanguages = (skillId?: string) => {
  const all = availableLanguages().filter(
    (l) => !skillId || skillLanguage(skillId, l.code) === l.code,
  );
  const english = (l: { code: string }) => l.code === BASE_LANGUAGE;
  return [...all.filter((l) => !english(l)), ...all.filter(english)];
};

/** The voice actor chosen for a language. */
export const actorFor = (prefs: VoicePrefs, lang: string): GeminiVoice =>
  prefs.actors[lang] ?? GEMINI_VOICES[0];

/** The chosen language, or the first one this voice can be recorded in. */
export const voiceLanguageFor = (lang: string, skillId?: string): string => {
  const languages = voiceLanguages(skillId);
  return languages.some((l) => l.code === lang)
    ? lang
    : (languages[0]?.code ?? lang);
};

function read(): VoicePrefs {
  let raw: Partial<VoicePrefs> & { voice?: string } = {};
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as typeof raw;
  } catch {
    /* defaults */
  }
  return {
    lang: voiceLanguageFor(raw.lang ?? 'km'),
    // `voice` was one actor for every language.
    actors: Object.fromEntries(
      availableLanguages().flatMap(({ code }) => {
        const actor = raw.actors?.[code] ?? raw.voice;
        return GEMINI_VOICES.includes(actor as GeminiVoice)
          ? [[code, actor as GeminiVoice]]
          : [];
      }),
    ),
    voxVoices: { ...raw.voxVoices },
    voxStyle: typeof raw.voxStyle === 'string' ? raw.voxStyle : '',
    source: raw.source === 'vox' ? 'vox' : 'gemini',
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
