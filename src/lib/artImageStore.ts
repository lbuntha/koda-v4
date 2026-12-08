/**
 * Image Studio's WebP pictures: what exists, never the pixels.
 *
 * The list (`/art-images`) is a few numbers per picture, kept on the device so
 * a cold start offline still knows which ids are pictures. The pixels come
 * from `url(id)`, an immutable address per revision that the browser caches,
 * so a picture downloads once, when it is first on screen.
 */
import { API_BASE, request } from "./sync/api";
import { accessToken, withFreshToken } from "./sync/session";

export interface ArtImage {
  id: string;
  category: string;
  w: number;
  h: number;
  bytes: number;
  rev: number;
  modified: number;
  editable?: boolean;
}

const KEY = "koda_art_images_v1";
const listeners = new Set<() => void>();
let images = new Map<string, ArtImage>();
let version = 0;
let loading: Promise<void> | null = null;

const emit = () => {
  version += 1;
  for (const l of listeners) l();
};

const valid = (r: unknown): r is ArtImage =>
  !!r && typeof r === "object" && typeof (r as ArtImage).id === "string" && typeof (r as ArtImage).rev === "number" && typeof (r as ArtImage).category === "string";

function hydrate(): void {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    if (!raw) return;
    const list = JSON.parse(raw) as unknown[];
    images = new Map(list.filter(valid).map((r) => [r.id, r]));
  } catch {
    /* a broken cache is an empty one */
  }
}
hydrate();

function keep(list: ArtImage[]): void {
  images = new Map(list.map((r) => [r.id, r]));
  try {
    localStorage.setItem(KEY, JSON.stringify(list.map(({ editable: _e, ...r }) => r)));
  } catch {
    /* storage full or private mode: the next start fetches again */
  }
  emit();
}

export const ArtImageStore = {
  /** Fetches the list once per session (and again after `refresh`). Offline keeps the cached one. */
  load(): Promise<void> {
    if (loading) return loading;
    loading = (async () => {
      try {
        if (!(await accessToken())) return;
        const body = await withFreshToken((token) => request<{ images: ArtImage[] }>("/art-images", { token, timeoutMs: 15_000 }));
        keep((body.images ?? []).filter(valid));
      } catch {
        loading = null; // try again next time something asks
      }
    })();
    return loading;
  },
  /** Forget the session's fetch and load again: after an upload, move or delete. */
  refresh(): Promise<void> {
    loading = null;
    return this.load();
  },
  /** Applies a saved or changed picture at once, without waiting for the list. */
  put(image: ArtImage): void {
    keep([...[...images.values()].filter((i) => i.id !== image.id), image].sort((a, b) => a.id.localeCompare(b.id)));
  },
  drop(ids: readonly string[]): void {
    const gone = new Set(ids);
    keep([...images.values()].filter((i) => !gone.has(i.id)));
  },
  get: (id: string): ArtImage | undefined => images.get(id),
  all: (): ArtImage[] => [...images.values()],
  /** The picture's address: a new revision is a new URL, so a replaced picture is never stale. */
  url: (image: Pick<ArtImage, "id" | "rev">): string => `${API_BASE}/art-images/${encodeURIComponent(image.id)}.webp?v=${image.rev}`,
  version: (): number => version,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** Tests only. */
  _reset(list: ArtImage[] = []): void {
    loading = null;
    images = new Map(list.map((r) => [r.id, r]));
    emit();
  },
};
