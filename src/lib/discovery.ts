import { useMemo, useSyncExternalStore } from "react";
import { System } from "./sync/system";
import { SUBJECT_TONES, type SubjectTone } from "./subjects";

/**
 * The Discovery page as an owner arranged it: the tiles' order, which are
 * hidden, and a name, picture or colour where one was changed.
 *
 * One setting for the deployment (`learning.discovery`), edited on Admin →
 * Discovery. It lists only what the owner placed: a tile it does not name — a
 * subject, course or game added later — follows in the app's own order, so
 * something new is never lost for want of being placed.
 */
export const DISCOVERY_SETTING = "learning.discovery";

export interface DiscoveryItem {
  /** The tile's id: `books`, `trace`, `subject:…`, `course:…`, `game:…`. */
  id: string;
  hidden?: boolean;
  /** A name per language; a language with none keeps the app's wording. */
  labels?: Record<string, string>;
  /** An Art library id, or an uploaded photo's key (`photo-…`). */
  picture?: string;
  tone?: SubjectTone;
}

export interface DiscoveryLayout {
  items: DiscoveryItem[];
}

export const EMPTY_LAYOUT: DiscoveryLayout = { items: [] };

const TILE_ID = /^(books|trace|(subject|course|game):[A-Za-z0-9_.-]{1,64})$/;
const PICTURE = /^([a-z0-9-]{1,80}|photo-[A-Za-z0-9_.-]{1,200})$/;

/** What a stored value says, keeping each item that is well formed and dropping the rest. */
export function parseDiscovery(value: unknown): DiscoveryLayout {
  try {
    const parsed = JSON.parse(String(value)) as { items?: unknown };
    if (!Array.isArray(parsed.items)) return EMPTY_LAYOUT;
    const seen = new Set<string>();
    const items: DiscoveryItem[] = [];
    for (const raw of parsed.items as Partial<DiscoveryItem>[]) {
      if (!raw || typeof raw.id !== "string" || !TILE_ID.test(raw.id) || seen.has(raw.id)) continue;
      seen.add(raw.id);
      const labels = Object.fromEntries(
        Object.entries(raw.labels ?? {}).filter(([, label]) => typeof label === "string" && label.trim()).map(([lang, label]) => [lang, label.trim()]),
      );
      items.push({
        id: raw.id,
        ...(raw.hidden ? { hidden: true } : {}),
        ...(Object.keys(labels).length ? { labels } : {}),
        ...(typeof raw.picture === "string" && PICTURE.test(raw.picture) ? { picture: raw.picture } : {}),
        ...(raw.tone && (SUBJECT_TONES as readonly string[]).includes(raw.tone) ? { tone: raw.tone } : {}),
      });
    }
    return { items };
  } catch {
    return EMPTY_LAYOUT;
  }
}

export function useDiscovery(): DiscoveryLayout {
  const settings = useSyncExternalStore(System.subscribe, System.snapshot);
  return useMemo(() => parseDiscovery(settings[DISCOVERY_SETTING]), [settings]);
}

/**
 * The tiles in the owner's order: placed ones first as listed, then the rest
 * in the app's order. Places that no longer exist are skipped, hidden ones
 * dropped unless asked for (the admin list shows them), and each tile takes
 * the owner's name in this language, picture and colour where set.
 */
export function arrangeTiles<T extends { id: string; label: string; tone: string }>(
  tiles: readonly T[],
  layout: DiscoveryLayout,
  language: string,
  { keepHidden = false } = {},
): (T & { hidden: boolean; customPicture?: string })[] {
  const byId = new Map(tiles.map((tile) => [tile.id, tile]));
  const placed = layout.items.filter((item) => byId.has(item.id));
  const placedIds = new Set(placed.map((item) => item.id));
  const ordered = [
    ...placed.map((item) => ({ tile: byId.get(item.id)!, item })),
    ...tiles.filter((tile) => !placedIds.has(tile.id)).map((tile) => ({ tile, item: undefined as DiscoveryItem | undefined })),
  ];
  return ordered
    .map(({ tile, item }) => ({
      ...tile,
      label: item?.labels?.[language] || tile.label,
      tone: (item?.tone ?? tile.tone) as T["tone"],
      hidden: Boolean(item?.hidden),
      ...(item?.picture ? { customPicture: item.picture } : {}),
    }))
    .filter((tile) => keepHidden || !tile.hidden);
}
