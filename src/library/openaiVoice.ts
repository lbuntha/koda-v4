import { translate } from "../lib/i18n";
import { tutorHeaders } from "../lib/tutorApi";
import type { Language } from "./data/passage";

/** What the browser is told when the server cannot help, in the server's own words. */
async function reasonFrom(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return body?.error?.message ?? fallback;
}

/**
 * The voices ChatGPT offers. The server
 * refuses a name that is not on this list, so the list here is the same list.
 */
export const OPENAI_VOICES: ReadonlyArray<{ id: string; tone: string }> = [
  { id: "marin", tone: "Clear and natural" },
  { id: "cedar", tone: "Warm and steady" },
  { id: "coral", tone: "Friendly and bright" },
  { id: "shimmer", tone: "Soft and gentle" },
  { id: "nova", tone: "Lively and young" },
  { id: "sage", tone: "Calm and wise" },
  { id: "alloy", tone: "Neutral" },
  { id: "ash", tone: "Low and calm" },
  { id: "ballad", tone: "Expressive" },
  { id: "echo", tone: "Even" },
  { id: "fable", tone: "Storyteller" },
  { id: "onyx", tone: "Deep" },
  { id: "verse", tone: "Dramatic" },
];

/** One line read in a ChatGPT voice, as a WAV. Throws the server's reason when it cannot. */
export async function openaiVoice(text: string, voice: string, language: Language): Promise<Blob> {
  const res = await fetch("/api/library/voice/openai", {
    method: "POST",
    headers: await tutorHeaders(),
    body: JSON.stringify({ text, voice, language }),
  });
  if (!res.ok) throw new Error(await reasonFrom(res, "ChatGPT could not be reached. Record your own voice instead."));
  const blob = await res.blob();
  if (!blob.size) throw new Error(translate("studio.voice.noAudio"));
  return blob;
}
