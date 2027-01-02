/**
 * Trace Studio drafts. A draft is an item, its writing-step plan, and the
 * author's test results — each tied to the exact strokes it tested, so
 * changing a stroke asks for a new test.
 *
 * Saved on this device first (so editing never waits for the network and
 * survives going offline), then sent to the server a moment later. Opening
 * the Studio pulls the server's copy: the server wins unless this device has
 * an edit it has not sent yet.
 */

import { deleteStudioItem, fetchStudioItems, saveStudioItem } from "../data/api";
import type { StepId, TraceItem } from "../geometry/types";
import type { StepPlan } from "../progress/ladder";
import { defaultPlan } from "../progress/ladder";

/** One step test-written: by the Studio itself (`auto`), or by the author's hand. */
export interface StepTest {
  score: number;
  accepted: boolean;
  strokes: string;
  auto?: true;
  /** Why the Studio's own writing did not pass: right writing refused, wrong writing let through, or taken for another letter. */
  why?: "refused" | "loose" | "mixed";
}

/** `looked`: someone watched the letter being written and said it is right (`accepted`) or needs fixing — on these strokes. */
export type DraftTests = Partial<Record<StepId, StepTest>> & { looked?: { accepted: boolean; strokes: string } };

export interface TraceDraft {
  item: TraceItem;
  plan: StepPlan;
  /** The test score of each step, and the stroke fingerprint it was made on. */
  tests: DraftTests;
  updatedAt: number;
  /** Changed here and not yet on the server. */
  dirty?: boolean;
}

export type SyncState = "saved" | "saving" | "offline";

const KEY = "koda_trace_drafts_v1";
const GONE_KEY = "koda_trace_drafts_deleted_v1";
/** Drafts sent to the server at the same time by `flush`. */
const SENDING = 4;
const listeners = new Set<() => void>();
let version = 0;
let sync: SyncState = "saved";
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function setSync(next: SyncState) {
  if (sync === next) return;
  sync = next;
  version++;
  listeners.forEach((l) => l());
}

function readGone(): string[] {
  try {
    const raw = localStorage.getItem(GONE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGone(ids: string[]) {
  try {
    localStorage.setItem(GONE_KEY, JSON.stringify(ids));
  } catch {
    /* retried next time the Studio opens */
  }
}

/** The server has these: clear their flag, unless one changed (or was deleted) while it was on its way. */
function settle(sent: Array<[TraceDraft, string | undefined]>) {
  const now = read();
  for (const [d, at] of sent) {
    const cur = now[d.item.id];
    if (cur && cur.updatedAt === d.updatedAt) now[d.item.id] = { ...cur, updatedAt: Date.parse(at ?? "") || d.updatedAt, dirty: false };
  }
  write(now);
}

/** Send one draft to the server, a moment after the last edit. */
function schedulePush(id: string) {
  const old = timers.get(id);
  if (old) clearTimeout(old);
  setSync("saving");
  timers.set(
    id,
    setTimeout(async () => {
      timers.delete(id);
      const d = read()[id];
      if (!d) return;
      try {
        const saved = await saveStudioItem(d);
        settle([[d, saved.updatedAt]]);
        if (timers.size === 0) setSync("saved");
      } catch {
        setSync("offline");
      }
    }, 800),
  );
}

/*
 * Storage. Drafts live in memory and are kept in IndexedDB, which has room
 * for pictures. They used to sit in one localStorage key, whose ~5 MB filled
 * up with guide pictures: a new picture then failed to save at all, and so
 * never reached the server either. That key is read once, moved over, and
 * removed. Each draft has its own record, so saving one never rewrites the
 * hundreds beside it. Without IndexedDB (tests, very old browsers)
 * localStorage is used.
 */

const DB_NAME = "koda_trace_studio";
const DB_STORE = "drafts";
/** Every draft in one record: how they were kept before each had its own. */
const DB_ALL = "all";
const keyOf = (id: string) => `d:${id}`;

let cache: Record<string, TraceDraft> | null = null;
/** False once the device refused to keep the drafts (shown in the Studio); the server copy still goes. */
let stored = true;

function readLegacy(): Record<string, TraceDraft> {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

const hasIdb = () => typeof indexedDB !== "undefined";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idb<T = void>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(DB_STORE, mode);
    const req = fn(tx.objectStore(DB_STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req ? req.result : (undefined as T));
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

/** Put the changed drafts and drop the removed ones, in one go. */
const keep = (changed: TraceDraft[], removed: string[] = [], old = false) =>
  idb("readwrite", (st) => {
    for (const d of changed) st.put(d, keyOf(d.item.id));
    for (const id of removed) st.delete(keyOf(id));
    if (old) st.delete(DB_ALL);
  });

function notify() {
  version++;
  listeners.forEach((l) => l());
}

/** Newer wins, per draft: what this device changed while the database was still opening is not lost. */
function merge(a: Record<string, TraceDraft>, b: Record<string, TraceDraft>): Record<string, TraceDraft> {
  const out = { ...a };
  for (const [id, d] of Object.entries(b)) if (!out[id] || (d.updatedAt ?? 0) > (out[id].updatedAt ?? 0)) out[id] = d;
  return out;
}

/** Read the database once, moving the old localStorage drafts into it. Ready when this settles. */
const loaded: Promise<void> = (async () => {
  if (!hasIdb()) return;
  try {
    const [rows, all] = await Promise.all([
      idb("readonly", (st) => st.getAll(IDBKeyRange.bound("d:", "d:\uffff")) as IDBRequest<TraceDraft[]>),
      idb("readonly", (st) => st.get(DB_ALL) as IDBRequest<Record<string, TraceDraft> | undefined>),
    ]);
    const saved = Object.fromEntries(rows.map((d) => [d.item.id, d]));
    const legacy = readLegacy();
    const old = merge(all ?? {}, legacy);
    cache = merge(merge(saved, old), cache ?? {});
    if (all || Object.keys(legacy).length) await keep(Object.values(cache), [], true);
    // Moved: free the small store for everything else that lives there.
    if (Object.keys(legacy).length) localStorage.removeItem(KEY);
    notify();
  } catch {
    /* no database here: keep using localStorage */
  }
})();

function read(): Record<string, TraceDraft> {
  if (!cache) cache = readLegacy();
  return { ...cache };
}

let saving: Promise<void> = Promise.resolve();

/** Keep the drafts: in memory now, on the device a moment later. Only what changed is written; writes go one after another. */
function write(all: Record<string, TraceDraft>): boolean {
  const before = cache ?? {};
  const changed = Object.values(all).filter((d) => before[d.item.id] !== d);
  const removed = Object.keys(before).filter((id) => !all[id]);
  if (cache && !changed.length && !removed.length) return stored;
  cache = { ...all };
  if (hasIdb()) {
    saving = saving
      .then(() => loaded)
      .then(() => keep(changed, removed))
      .then(
        () => {
          if (!stored) {
            stored = true;
            notify();
          }
        },
        () => {
          stored = false;
          notify();
        },
      );
  } else {
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
      stored = true;
    } catch {
      stored = false; // full or blocked
    }
  }
  notify();
  return stored;
}

/** The newest save this device has from the server: the next visit asks only for what came after it. */
const SINCE_KEY = "koda_trace_studio_since_v1";
const since = {
  read(): string | undefined {
    try {
      return localStorage.getItem(SINCE_KEY) ?? undefined;
    } catch {
      return undefined;
    }
  },
  /** Moved on only once the drafts it speaks for are really on the device. */
  async write(at: string | undefined) {
    if (!at || !hasIdb()) return;
    await saving;
    try {
      if (stored) localStorage.setItem(SINCE_KEY, at);
    } catch {
      /* the next visit downloads everything again */
    }
  },
};

/** A fingerprint of the strokes: a test is valid only for the strokes it was made on. */
export function strokesPrint(item: TraceItem): string {
  // Only what changes how a stroke is written: moving a number or editing an instruction needs no new test.
  const json = JSON.stringify(item.strokes.map(({ badge: _b, instruction: _i, ...rest }) => rest));
  let h = 2166136261;
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/** An empty item. Given `like`, it keeps that item's kind, script and settings — a new item in a set of line drawings starts as a line drawing. */
export function blankItem(id: string, like?: TraceItem): TraceItem {
  return {
    id,
    rev: 1,
    title: "",
    ...(like?.activity === "color" ? { activity: "color" as const, paint: { steps: [] } } : {}),
    kind: like?.kind ?? "letter",
    script: like?.script ?? "khmer",
    ...(like?.numerals ? { numerals: like.numerals } : {}),
    ...(like?.look ? { look: { ...like.look } } : {}),
    grid: like?.grid ?? "4x3-moeys",
    strokes: [],
    sensitivity: like?.sensitivity ?? "balanced",
    guide: { glyph: { text: "", size: 720, x: 500, y: 780 } },
  };
}

export function newDraft(item: TraceItem): TraceDraft {
  return { item, plan: defaultPlan(item), tests: {}, updatedAt: Date.now() };
}

export const TraceDrafts = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  version: () => version,
  list(): TraceDraft[] {
    return Object.values(read()).sort((a, b) => b.updatedAt - a.updatedAt);
  },
  get(id: string): TraceDraft | undefined {
    return (cache ?? read())[id];
  },
  /** Returns false when the device refused to store it (usually a picture too large). */
  save(draft: TraceDraft): boolean {
    const all = read();
    const prev = all[draft.item.id];
    // Unchanged content (the editor re-saving on open) is not an edit.
    if (prev && JSON.stringify({ ...prev, updatedAt: 0, dirty: false }) === JSON.stringify({ ...draft, updatedAt: 0, dirty: false })) return true;
    all[draft.item.id] = { ...draft, updatedAt: Date.now(), dirty: true };
    const ok = write(all);
    schedulePush(draft.item.id);
    return ok;
  },
  /** Many at once (a file of pictures): kept together here; `flush` sends them. */
  saveAll(drafts: readonly TraceDraft[]): boolean {
    const all = read();
    for (const d of drafts) all[d.item.id] = { ...d, updatedAt: Date.now(), dirty: true };
    return write(all);
  },
  remove(id: string) {
    const all = read();
    delete all[id];
    write(all);
    writeGone([...new Set([...readGone(), id])]);
    deleteStudioItem(id)
      .then(() => writeGone(readGone().filter((x) => x !== id)))
      .catch(() => setSync("offline"));
  },
  syncState: () => sync,
  /** False when this device could not keep the drafts (they still go to the server). */
  storedHere: () => stored,
  /** Settles once the drafts saved on this device have been read. */
  ready: () => loaded,
  /** Tests: forget the drafts in memory, as a fresh page would. */
  resetForTests() {
    cache = null;
    stored = true;
  },

  /** Send every unsent draft now (before publishing). Throws if the server can't be reached. */
  async flush(): Promise<void> {
    for (const t of timers.values()) clearTimeout(t);
    timers.clear();
    const waiting = Object.values(read()).filter((d) => d.dirty !== false);
    setSync("saving");
    const sent: Array<[TraceDraft, string | undefined]> = [];
    const send = async () => {
      for (let d = waiting.shift(); d; d = waiting.shift()) sent.push([d, (await saveStudioItem(d)).updatedAt]);
    };
    try {
      // A few at a time: a whole set takes seconds, and a weak connection is not flooded.
      await Promise.all(Array.from({ length: SENDING }, send));
      setSync("saved");
    } catch (e) {
      waiting.length = 0;
      setSync("offline");
      throw e;
    } finally {
      settle(sent);
    }
  },

  /**
   * Bring this device and the server together: take the server's copy of
   * every draft this device has not changed, send the ones it has, finish
   * deletes made offline, and drop drafts deleted elsewhere. Never throws.
   */
  pull(): Promise<void> {
    pulling ??= pullNow().finally(() => (pulling = null));
    return pulling;
  },
};

/** One visit asks once, however many parts of the Studio want the drafts fresh. */
let pulling: Promise<void> | null = null;

async function pullNow(): Promise<void> {
  await loaded;
  let rows;
  let ids: string[];
  try {
    const have = cache ?? {};
    const from = hasIdb() ? since.read() : undefined;
    let got = await fetchStudioItems(from);
    // Something this device should have is not here (another account, a cleared store): take everything.
    if (from && got.ids.some((id) => !have[id] && !got.items.some((r) => r.id === id))) got = await fetchStudioItems();
    rows = got.items;
    ids = got.ids;
  } catch {
    setSync("offline");
    return;
  }
  const gone = new Set(readGone());
  const onServer = new Set(ids);
  for (const id of gone) {
    // Deleted there already: nothing left to say, now or on the next visit.
    if (!onServer.has(id)) {
      gone.delete(id);
      continue;
    }
    try {
      await deleteStudioItem(id);
      gone.delete(id);
    } catch {
      /* still offline: tried again next time */
    }
  }
  const removed = new Set(readGone());
  writeGone([...gone]);
  const all = read();
  for (const r of rows) {
    if (removed.has(r.id)) continue;
    const local = all[r.id];
    // A draft from before syncing existed has no flag: treat it as unsent, never as stale.
    const at = Date.parse(r.updatedAt);
    if (local?.dirty === false && local.updatedAt === at) continue;
    if (!local || local.dirty === false) all[r.id] = { item: r.item, plan: r.plan, tests: r.tests ?? {}, updatedAt: Date.parse(r.updatedAt) || Date.now(), dirty: false };
  }
  for (const [id, d] of Object.entries(all)) {
    if (d.dirty !== false) schedulePush(id);
    else if (!onServer.has(id)) delete all[id];
  }
  write(all);
  void since.write(rows.reduce<string | undefined>((newest, r) => (!newest || r.updatedAt > newest ? r.updatedAt : newest), undefined));
  if (timers.size === 0) setSync("saved");
}
