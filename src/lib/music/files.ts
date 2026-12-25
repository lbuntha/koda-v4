import { API_BASE } from "../sync/api";
import { accessToken } from "../sync/session";
import type { Track } from "./tracks";

/**
 * Songs kept on this device. A song is downloaded once and then plays with no
 * internet. The cache has a size limit: what was heard longest ago goes first,
 * and a song the owner took away goes at once.
 */

const CACHE = "koda-learning-music-v1";
const USED_KEY = "koda_music_used_v1";
export const CACHE_LIMIT = 40 * 1024 * 1024;
/** A song is about 1 to 3 MB; a phone on a weak link gets this long, then tries another day. */
const TIMEOUT_MS = 90_000;

interface Used { at: number; bytes: number }

const keyOf = (file: string) => `/learning-music/${file}`;
const readUsed = (): Record<string, Used> => {
  try {
    return (JSON.parse(localStorage.getItem(USED_KEY) ?? "{}") as Record<string, Used> | null) ?? {};
  } catch {
    return {};
  }
};
const writeUsed = (used: Record<string, Used>) => {
  try {
    localStorage.setItem(USED_KEY, JSON.stringify(used));
  } catch {
    /* only the order of clearing out is lost */
  }
};

/** What must go so the rest fits: songs no longer offered, then those heard longest ago. Never `keep`. */
export function toClear(used: Record<string, Used>, offered: ReadonlySet<string>, keep: string, limit = CACHE_LIMIT): string[] {
  const gone = Object.keys(used).filter((file) => !offered.has(file) && file !== keep);
  const rest = Object.entries(used).filter(([file]) => !gone.includes(file)).sort(([, a], [, b]) => a.at - b.at);
  let total = rest.reduce((sum, [, u]) => sum + u.bytes, 0);
  for (const [file, { bytes }] of rest) {
    if (total <= limit) break;
    if (file === keep) continue;
    gone.push(file);
    total -= bytes;
  }
  return gone;
}

interface Connection { type?: string; saveData?: boolean }

/**
 * Whether a song may be downloaded now: never when the phone asks to save data,
 * and on mobile data only where a parent allowed it. Many browsers (every
 * iPhone) do not say which connection they are on; those count as Wi-Fi.
 */
export function mayDownload(mobileData: boolean): boolean {
  if (navigator.onLine === false) return false;
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  if (connection?.saveData) return false;
  return connection?.type !== "cellular" || mobileData;
}

const store = async () => (typeof caches === "undefined" ? null : caches.open(CACHE).catch(() => null));

export async function isKept(file: string): Promise<boolean> {
  return Boolean(await (await store())?.match(keyOf(file)).catch(() => undefined));
}

const inFlight = new Map<string, Promise<Blob | null>>();

async function download(track: Track, offered: readonly Track[]): Promise<Blob | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const token = await accessToken();
    const res = await fetch(`${API_BASE}/music/files/${track.file}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: controller.signal });
    if (!res.ok) return null;
    const blob = await res.blob();
    /* Half a song is no song. */
    if (blob.size !== track.bytes) return null;
    const cache = await store();
    if (cache) {
      const used = { ...readUsed(), [track.file]: { at: Date.now(), bytes: blob.size } };
      for (const file of toClear(used, new Set(offered.map((t) => t.file)), track.file)) {
        await cache.delete(keyOf(file));
        delete used[file];
      }
      await cache.put(keyOf(track.file), new Response(blob, { headers: { "Content-Type": blob.type } }));
      writeUsed(used);
    }
    return blob;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The song from this device, or downloaded when allowed; null when neither. */
export async function songBlob(track: Track, offered: readonly Track[], mobileData: boolean): Promise<Blob | null> {
  const kept = await (await store())?.match(keyOf(track.file)).catch(() => undefined);
  if (kept) {
    const used = readUsed();
    writeUsed({ ...used, [track.file]: { at: Date.now(), bytes: track.bytes } });
    return kept.blob();
  }
  if (!mayDownload(mobileData)) return null;
  const running = inFlight.get(track.file);
  if (running) return running;
  const job = download(track, offered).finally(() => inFlight.delete(track.file));
  inFlight.set(track.file, job);
  return job;
}

/**
 * The next song: any but the last one. One already on the device plays at once,
 * and the one picked is fetched meanwhile, so a slow connection is never a wait.
 */
export async function nextSong(tracks: readonly Track[], offered: readonly Track[], last: string | null, mobileData: boolean, random = Math.random): Promise<{ track: Track; blob: Blob } | null> {
  const fresh = tracks.length > 1 ? tracks.filter((t) => t.id !== last) : [...tracks];
  const order = fresh.map((track) => ({ track, key: random() })).sort((a, b) => a.key - b.key).map((x) => x.track);
  if (!order.length) return null;
  const kept: Track[] = [];
  for (const track of order) if (await isKept(track.file)) kept.push(track);
  const [pick] = order;
  if (kept.length && !kept.includes(pick)) void songBlob(pick, offered, mobileData);
  for (const track of kept.length ? kept : order) {
    const blob = await songBlob(track, offered, mobileData);
    if (blob) return { track, blob };
  }
  /* Only the last song is here: better again than silence. */
  const again = tracks.find((t) => t.id === last);
  const blob = again && (await songBlob(again, offered, mobileData));
  return again && blob ? { track: again, blob } : null;
}
