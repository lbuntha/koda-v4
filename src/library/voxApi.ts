import { tutorHeaders } from "../lib/tutorApi";
import type { Language } from "./data/passage";
import { translate } from "../lib/i18n";
import type { VoxStyle } from "./voxSpeech";

/**
 * Koda Voice (tts.learnwithkoda.tech), another source of voices for a book.
 *
 * Gemini has a handful of characters and no Khmer voice worth the name; Koda Voice is a
 * self-hosted service with the voices an author makes for themselves — a Khmer
 * reader, a teacher's cloned voice. The browser never talks to it and never
 * holds its key: it asks this app's own server, which is the process that does.
 */

export interface VoxVoice {
  group?: "ready" | "saved";
  id: string;
  name: string;
  category: string;
  description: string;
}

/** What the browser is told when the server cannot help, in the server's own words. */
async function voiceError(res: Response, fallback: string): Promise<Error> {
  const body = (await res.json().catch(() => null)) as { error?: { message?: string; code?: string } } | null;
  if (body?.error?.code === "own_key_required") return new VoxKeyRequired(translate("studio.voice.voxSetup"));
  return new Error(body?.error?.message ?? fallback);
}

export class VoxKeyRequired extends Error {}

export interface VoxReaders {
  voices: VoxVoice[];
  styles: VoxStyle[];
}

export async function fetchVoxReaders(): Promise<VoxReaders> {
  const res = await fetch("/api/library/voices", { cache: "no-store", headers: await tutorHeaders() });
  if (!res.ok) throw await voiceError(res, translate("studio.voice.voxLoadFailed"));
  const body = (await res.json()) as Partial<VoxReaders>;
  return { voices: body.voices ?? [], styles: body.styles ?? [] };
}

/** One line read in a Koda Voice voice and style, as a WAV. Throws the server's reason when it cannot. */
export async function voxVoice(text: string, voiceId: string, style?: string, signal?: AbortSignal): Promise<Blob> {
  const res = await fetch("/api/library/voice/vox", {
    method: "POST",
    signal,
    headers: await tutorHeaders(),
    body: JSON.stringify({ text, voiceId, style }),
  });
  if (!res.ok) throw await voiceError(res, translate("studio.voice.voxUnreachable"));
  const blob = await res.blob();
  if (!blob.size || (blob.type && !/^(audio\/|application\/octet-stream\b)/i.test(blob.type))) throw new Error(translate("studio.voice.noAudio"));
  return blob;
}

/**
 * The language a voice is named for, when its name says so ("Pitou_kh",
 * "Maya_Narrator_EN"). A hint for ordering the list, never a filter: a voice
 * with no tag may read anything, and the author is the one who can hear it.
 */
export function voiceLanguage(name: string): Language | null {
  if (/(?:^|[\s_-])kh$/i.test(name)) return "km";
  if (/(?:^|[\s_-])en$/i.test(name)) return "en";
  return null;
}

/** The voices best suited to a book's language first, the rest after, each group by name. */
export function orderedFor(voices: readonly VoxVoice[], language: Language): VoxVoice[] {
  const rank = (v: VoxVoice) => {
    const tag = voiceLanguage(v.name);
    return tag === language ? 0 : tag === null ? 1 : 2;
  };
  return [...voices].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
