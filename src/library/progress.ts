/**
 * Which books a learner has opened and finished, kept on this device.
 *
 * Per learner, because a family shares a tablet: one child finishing a book must
 * not mark it finished for their sister. Per revision, because a book an admin
 * republishes with new questions is, for a child, a new book to finish.
 *
 * Reading and writing never throw. A private window or a full disk gives an empty
 * shelf, never a broken page.
 */

import { activeLearnerId } from "../lib/learning";

export type Stage = "read" | "quiz" | "done";

export interface BookProgress {
  stage: Stage;
  rev: number;
  /** Set when finished: questions right first time, and how many there were. */
  firstTry?: number;
  total?: number;
  stars?: number;
  /** While reading: the page they were on (0 = the cover), to open there again. */
  page?: number;
  /** The story pages read so far, so a book read over two days is still a book read. */
  read?: number[];
  /** The story picture they liked best, for their shelf. */
  favourite?: string;
  updatedAt: number;
}

type Store = Record<string, Record<string, BookProgress>>;

const KEY = "koda_library_progress_v1";
const listeners = new Set<() => void>();
let version = 0;

function read(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Store) : {};
  } catch {
    return {};
  }
}

function write(store: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage full or blocked: progress is a convenience, the book still plays */
  }
  version++;
  listeners.forEach((l) => l());
}

export const LibraryProgress = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  version: () => version,

  /** A book's progress for the current learner, or null if it is new to them — or was republished since. */
  get(bookId: string, rev: number, learner = activeLearnerId()): BookProgress | null {
    const p = read()[learner]?.[bookId];
    return p && p.rev === rev ? p : null;
  },

  set(bookId: string, patch: Omit<BookProgress, "updatedAt">, learner = activeLearnerId()) {
    const store = read();
    const mine = store[learner] ?? {};
    const prev = mine[bookId];
    // Never move a finished book backwards by opening it again.
    if (prev && prev.rev === patch.rev && prev.stage === "done" && patch.stage !== "done") return;
    // Opening it again keeps their place; moving on to the questions, or finishing, lets it go.
    const open = patch.stage === "read" && prev?.rev === patch.rev && prev.stage === "read" ? prev : undefined;
    const favourite = prev?.rev === patch.rev ? prev.favourite : undefined;
    store[learner] = { ...mine, [bookId]: { ...(favourite ? { favourite } : {}), ...(open?.page ? { page: open.page } : {}), ...(open?.read ? { read: open.read } : {}), ...patch, updatedAt: Date.now() } };
    write(store);
  },

  /** The picture a child liked best in a book they finished. */
  setFavourite(bookId: string, rev: number, favourite: string, learner = activeLearnerId()) {
    const store = read();
    const now = store[learner]?.[bookId];
    if (!now || now.rev !== rev || now.stage !== "done") return;
    store[learner][bookId] = { ...now, favourite };
    write(store);
  },

  /** Keep the page a child is on. Quiet: no screen redraws for a page turn. */
  keepPage(bookId: string, rev: number, page: number, learner = activeLearnerId(), pagesRead?: readonly number[]) {
    const store = read();
    const now = store[learner]?.[bookId];
    if (!now || now.rev !== rev || now.stage !== "read") return;
    store[learner][bookId] = { ...now, page, ...(pagesRead ? { read: [...pagesRead] } : {}), updatedAt: Date.now() };
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      /* a kept page is a convenience */
    }
  },

  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing to clear */
    }
    version++;
    listeners.forEach((l) => l());
  },
};
