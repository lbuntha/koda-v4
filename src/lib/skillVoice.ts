import { API_BASE } from "./sync";
import { accessToken } from "./sync/session";
import { BASE_LANGUAGE, skillLanguage } from "./i18n";
import { registerLanguageVoice, type LanguageLine } from "./voiceClips";
import { clipUrl } from "../library/clips";

/**
 * A skill's voice, brought onto the device.
 *
 * Some skills ship their English inside the app. Everything else, in Khmer,
 * English or any later language, is recorded in Studio and served by `/skill-voice/{skill}/{lang}` — a list of approved lines,
 * each naming a clip in the Library's audio store. This fetches that list,
 * keeps a copy for the next visit, pulls every clip through the Library's
 * clip cache (Cache Storage, deadlines, retries), and registers what arrived.
 *
 * Offline-first, because the connection this is for drops constantly:
 *  - the list has a deadline and a local copy, so a dead network still yields
 *    the last list this device saw;
 *  - clips come from the device's cache first, so a skill opened on the bus
 *    speaks Khmer as long as it spoke Khmer once at home;
 *  - nothing here throws. A line that is not on the device falls back to the
 *    voice the app used before — slower, never silent, never broken.
 */

/** How long the list may take before the device uses its own copy. */
const LIST_TIMEOUT_MS = 6_000;
const STORE = "koda_skill_voice_v1";

interface VoiceList {
  updatedAt: string | null;
  lines: { text: string; clipId: string; group?: string | null }[];
}

const storeKey = (skillId: string, lang: string) => `${STORE}:${skillId}:${lang}`;

const remembered = (skillId: string, lang: string): VoiceList | null => {
  try {
    const raw = localStorage.getItem(storeKey(skillId, lang));
    return raw ? (JSON.parse(raw) as VoiceList) : null;
  } catch {
    return null;
  }
};

const remember = (skillId: string, lang: string, list: VoiceList) => {
  try {
    localStorage.setItem(storeKey(skillId, lang), JSON.stringify(list));
  } catch {
    /* Storage full: it plays this visit, and asks again next time. */
  }
};

async function fetchList(skillId: string, lang: string): Promise<VoiceList | null> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LIST_TIMEOUT_MS);
  try {
    const token = await accessToken();
    if (!token) return null;
    const res = await fetch(`${API_BASE}/skill-voice/${encodeURIComponent(skillId)}/${encodeURIComponent(lang)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const body = (await res.json()) as Partial<VoiceList>;
    return Array.isArray(body.lines) ? { updatedAt: body.updatedAt ?? null, lines: body.lines } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface SkillVoiceResult {
  /** Lines the approved list holds. */
  total: number;
  /** Lines whose recording is on the device and registered. */
  ready: number;
}

const loading = new Map<string, Promise<SkillVoiceResult>>();
/** Resolves once the first usable list (saved, or else fresh) is registered. */
const firstPass = new Map<string, Promise<void>>();

/**
 * Bring one skill's voice in `lang` onto the device and register it. A skill
 * with no words in `lang` brings its English. Concurrent calls share one load.
 */
export function loadSkillVoice(skillId: string, learner: string): Promise<SkillVoiceResult> {
  if (!learner) return Promise.resolve({ total: 0, ready: 0 });
  const lang = skillLanguage(skillId, learner);
  const id = `${skillId}:${lang}`;
  const inflight = loading.get(id);
  if (inflight) return inflight;
  let firstDone!: () => void;
  if (!firstPass.has(id)) firstPass.set(id, new Promise<void>((resolve) => (firstDone = resolve)));
  else firstDone = () => undefined;
  const job = (async (): Promise<SkillVoiceResult> => {
    const saved = remembered(skillId, lang);
    // Register what is already on the device straight away, so a slow list
    // request never delays a clip this device already holds.
    if (saved) {
      await register(skillId, lang, saved);
      firstDone();
    }
    const fresh = await fetchList(skillId, lang);
    if (fresh) {
      remember(skillId, lang, fresh);
      return register(skillId, lang, fresh);
    }
    return saved ? register(skillId, lang, saved) : { total: 0, ready: 0 };
  })()
    .catch(() => ({ total: 0, ready: 0 }))
    .finally(() => {
      firstDone();
      loading.delete(id);
    });
  loading.set(id, job);
  return job;
}

async function register(skillId: string, lang: string, list: VoiceList): Promise<SkillVoiceResult> {
  const ready: LanguageLine[] = [];
  // A few at a time, as the Library does: a weak link does worse with more.
  const queue = [...list.lines];
  await Promise.all(
    Array.from({ length: Math.min(3, queue.length) }, async () => {
      for (let line = queue.shift(); line; line = queue.shift()) {
        const url = await clipUrl(line.clipId);
        if (url) ready.push({ text: line.text, url, group: line.group ?? null });
      }
    }),
  );
  registerLanguageVoice(lang, skillId, ready);
  return { total: list.lines.length, ready: ready.length };
}

/**
 * Whether a round should wait for its clips. English waits only for recordings
 * this device already holds: many skills ship theirs, and most have none yet.
 */
export const waitsForVoice = (skillId: string, learner: string): boolean => {
  const lang = skillLanguage(skillId, learner);
  return lang !== BASE_LANGUAGE || Boolean(remembered(skillId, lang)?.lines.length);
};

/**
 * Wait — briefly — until the skill can speak `lang` from this device.
 *
 * A round says its intro the moment it opens, so a lesson opened before the
 * clips are registered says its first line in the fallback voice. Reading the
 * device's own copy takes milliseconds; the cap is for the first visit on a bad
 * connection, where opening the lesson matters more than its first sentence.
 */
export function whenSkillVoiceReady(skillId: string, lang: string, capMs = 1_500): Promise<void> {
  if (!lang) return Promise.resolve();
  const waits = waitsForVoice(skillId, lang);
  void loadSkillVoice(skillId, lang);
  if (!waits) return Promise.resolve();
  const ready = firstPass.get(`${skillId}:${skillLanguage(skillId, lang)}`) ?? Promise.resolve();
  return Promise.race([ready, new Promise<void>((resolve) => setTimeout(resolve, capMs))]);
}
