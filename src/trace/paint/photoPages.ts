/**
 * A colouring page of the child's own: a printed page or a tracing they
 * photographed, read straight in on the device. No AI, and nothing is sent.
 *
 * Kept on this device beside their paintings, so My pictures can open it again.
 */

import { activeLearnerId } from "../../lib/learning";
import type { PaintStep, TraceItem } from "../geometry/types";
import { labelAreas } from "./areas";
import { SPECK } from "./grid";
import { DEFAULT_GAP, DEFAULT_STRENGTH, fittedPixels, insidePoints, loadImage, pictureFrom, readFile } from "./picture";

/** Page ids start with this, so a painting in My pictures knows where its page lives. */
export const PHOTO_PREFIX = "photo-";
export const isPhotoPage = (itemId: string) => itemId.startsWith(PHOTO_PREFIX);

/** The page → a colouring item: its lines, and one step holding every part. Canvas; browser only. */
export async function pageItem(page: string, title: string, instruction: string): Promise<TraceItem> {
  const picture = pictureFrom(fittedPixels(await loadImage(page)), DEFAULT_STRENGTH, DEFAULT_GAP);
  const base: TraceItem = {
    id: `${PHOTO_PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    rev: 1,
    title,
    kind: "drawing",
    grid: "none",
    strokes: [],
    sensitivity: "relaxed",
    activity: "color",
    paint: { steps: [], picture },
  };
  const areas = labelAreas(base);
  const parts = areas.sizes.flatMap((size, label) => (size >= SPECK ? [label] : []));
  const seeds = [...insidePoints(areas, parts).values()];
  const step: PaintStep = { id: "all", color: "sky", seeds, instruction };
  return { ...base, paint: { steps: seeds.length ? [step] : [], picture } };
}

/** A colouring page the child already has → a new colouring item, kept for this child. */
export async function addOwnPage(file: File, title: string, instruction: string): Promise<TraceItem> {
  const item = await pageItem(await readFile(file), title, instruction);
  await PhotoPages.save(item);
  return item;
}

/* ------------------------------------------------------------- storage */

const DB_NAME = "koda_photo_pages";
const STORE = "pages";

interface Row {
  /** `${learnerId}|${itemId}`. */
  key: string;
  learnerId: string;
  item: TraceItem;
  madeAt: number;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

const keyOf = (learnerId: string, itemId: string) => `${learnerId}|${itemId}`;

export const PhotoPages = {
  async save(item: TraceItem, learnerId = activeLearnerId()): Promise<void> {
    await run("readwrite", (s) => s.put({ key: keyOf(learnerId, item.id), learnerId, item, madeAt: Date.now() } satisfies Row));
  },
  /** The page, if it was made on this device. */
  async get(itemId: string, learnerId = activeLearnerId()): Promise<TraceItem | null> {
    try {
      const row = (await run("readonly", (s) => s.get(keyOf(learnerId, itemId)))) as Row | undefined;
      return row?.item ?? null;
    } catch {
      return null;
    }
  },
  async remove(itemId: string, learnerId = activeLearnerId()): Promise<void> {
    try {
      await run("readwrite", (s) => s.delete(keyOf(learnerId, itemId)));
    } catch {
      /* nothing kept */
    }
  },
};
