/** SC14 · Music Studio's calls to the server. Staff only, never cached, never quiet: a failed action must be seen. */
import type { Texts } from "../lib/contentLanguages";
import { SCENES_SETTING, type Mood, type SceneMoods } from "../lib/music";
import { accessToken, API_BASE, ApiError, request } from "../lib/sync";
import { cacheSystemSetting } from "../lib/sync/system";

export const LICENCES = ["own", "bought", "free", "koda"] as const;
export type Licence = (typeof LICENCES)[number];
export type SongStatus = "draft" | "published" | "off";

export interface Song {
  id: string;
  name: Texts;
  mood: Mood;
  licence: Licence | null;
  owner: string;
  file: string;
  seconds: number;
  bytes: number;
  status: SongStatus;
  issues: ("name" | "licence")[];
  publishedAt?: string;
  seeded?: boolean;
}

/** The server's own limit (`music_store.MAX_UPLOAD`), said before a long upload rather than after it. */
export const MAX_UPLOAD = 20 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 5 * 60_000;

const call = async <T,>(path: string, method: "GET" | "POST" | "PATCH" | "DELETE" = "GET", body?: unknown) =>
  request<T>(path, { method, token: await accessToken(), ...(body === undefined ? {} : { body }) });
const song = (id: string) => `/music/studio/${encodeURIComponent(id)}`;

/** A file name as a first name for the song: no ending, no dashes. */
export const nameFrom = (file: string) => file.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

export const MusicStudioAPI = {
  list: () => call<{ tracks: Song[]; canPublish: boolean }>("/music/studio"),
  save: ({ id, name, mood, licence, owner }: Song) => call<Song>(song(id), "PATCH", { name, mood, licence, owner }),
  status: (id: string, status: SongStatus, rights = false) => call<Song>(`${song(id)}/status`, "POST", { status, rights }),
  remove: (id: string) => call<void>(song(id), "DELETE"),
  /** The file goes as it is: the server makes it the right kind, size and loudness. */
  async upload(file: File, mood: Mood): Promise<Song> {
    const token = await accessToken();
    const query = new URLSearchParams({ title: nameFrom(file.name), mood });
    const res = await fetch(`${API_BASE}/music/studio?${query}`, {
      method: "POST", body: file, signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
      headers: { "Content-Type": file.type || "application/octet-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    const body = (await res.json().catch(() => null)) as (Song & { error?: { code?: string; message?: string } }) | null;
    if (!res.ok || !body?.id) throw new ApiError(res.status, body?.error?.code ?? "unknown", body?.error?.message ?? "", Boolean(body?.error?.code));
    return body;
  },
  async file(id: string): Promise<Blob> {
    const token = await accessToken();
    const res = await fetch(`${API_BASE}/music/files/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(String(res.status));
    return res.blob();
  },
  async saveScenes(moods: SceneMoods): Promise<void> {
    const result = await call<{ value: string }>(`/system/settings/${SCENES_SETTING}`, "PATCH", { value: JSON.stringify(moods) });
    cacheSystemSetting(SCENES_SETTING, result.value);
  },
};
