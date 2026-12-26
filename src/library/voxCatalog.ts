import type { VoxVoice } from "./voxApi";

export const VOICE_ID = /^[A-Za-z0-9_-]{1,64}$/;

type Entry = Record<string, unknown>;

/** Retain only menu fields. Saved profiles can also contain private transcripts. */
export function voiceCatalog(ready: Entry[], saved: Entry[]): VoxVoice[] {
  const voices = new Map<string, VoxVoice>();
  for (const v of [...ready, ...saved]) {
    const id = v.voice_id ?? v.id;
    if (typeof id !== "string" || !VOICE_ID.test(id)) continue;
    const isSaved = !v.voice_id || !!Object.keys(v.settings ?? {}).length;
    const item = {
      id,
      name: String(v.name || id).slice(0, 80),
      description: String(v.description || "").slice(0, 240),
      category: String(v.category || "").slice(0, 80),
      group: isSaved ? "saved" : "ready",
    } as const;
    voices.set(id, item);
  }
  return [...voices.values()];
}

export async function savedProfiles(url: string, key: string) {
  const response = await fetch(url + "/api/studio/voices", {
    headers: { "X-API-Key": key }, redirect: "error", signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("Saved voices unavailable: " + response.status);
  const { voices } = await response.json();
  if (!Array.isArray(voices)) throw new Error("Invalid saved voice list");
  return voices as Entry[];
}
