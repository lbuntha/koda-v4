import { tutorHeaders } from "../lib/tutorApi";
import { pcmToWav, uploadClip } from "../library/clips";

export async function geminiClip(text: string, language: string, sound?: { piece: string; written: boolean }): Promise<string> {
  const res = await fetch("/api/library/voice", { method: "POST", headers: await tutorHeaders(), body: JSON.stringify({ text, words: [text], language, character: "lila", sound }) });
  const body = (await res.json().catch(() => null)) as { audio?: string; error?: { message?: string } } | null;
  if (!res.ok || !body?.audio) throw new Error(body?.error?.message ?? "Gemini could not read it.");
  return (await uploadClip(pcmToWav(body.audio))).id;
}
