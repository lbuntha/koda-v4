import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bookAges, type Question } from "../data/passage";
import { readingLexiconFor } from "../data/readingLexicon";
import { verifyPassage, type Verdict } from "../data/verifyPassage";
import { publishBook, saveDraft, unpublishBook, type BookRow } from "../api";
import { BookStore } from "../bookStore";
import type { Draft } from "./questions/shared";
import { oppositeBoards, sameQuestionVoice, type VoiceSection } from "./voiceLines";

/**
 * A book someone is working on, whichever page they work on it from.
 *
 * It saves by itself a moment after each change, one save at a time, each
 * carrying the version it started from, so a book changed somewhere else is
 * refused rather than covered. Work the server has not taken yet is kept on
 * this device, and comes back when the book is opened again.
 */

export const SAVE_AFTER_MS = 900;
export type SaveState = "saved" | "waiting" | "saving" | "failed" | "conflict";

export interface OpenBook {
  id: string;
  draft: Draft;
  /** The draft as of now, for work that finishes later than it started. */
  current(): Draft;
  confirmed: boolean;
  verdict: Verdict;
  rev: number;
  live: boolean;
  /** Live, with edits children do not have yet. */
  changed: boolean;
  state: SaveState;
  /** Why the last save was refused. */
  problem: string;
  /** Unsaved work from an earlier visit was brought back, or was too old to use. */
  recovery: "" | "back" | "stale";
  version(): number;
  /** Change the book. A question whose words changed loses its recording. */
  edit(next: Draft | ((now: Draft) => Draft)): void;
  /** Put an earlier draft back exactly as it was, recordings too. */
  restore(draft: Draft, confirmed?: boolean): void;
  setConfirmed(on: boolean): void;
  setQuestionAudio(question: Question, section: VoiceSection, source: Draft, audio: string | undefined): void;
  /** Save now. True when the server has everything. */
  flush(): Promise<boolean>;
  publish(): Promise<string | null>;
  unpublish(): Promise<string | null>;
}

/** Saves still on their way, so a list or a book opened next reads what was just written. */
const onTheWay = new Set<Promise<unknown>>();
export const savesSettled = async () => { while (onTheWay.size) await Promise.allSettled([...onTheWay]); };

const print = (draft: unknown) => JSON.stringify(draft ?? null);
/** Field order is the server's, so two books are compared with their fields in one order. */
const sorted = (x: unknown): unknown =>
  Array.isArray(x) ? x.map(sorted)
  : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)]))
  : x;
const sameBook = (a: object | null | undefined, b: object | null | undefined) => {
  const bare = (x: object | null | undefined) => print(sorted({ ...x, rev: 0 }));
  return bare(a) === bare(b);
};

/** The draft with every recording that no longer says its words taken away. */
function withoutStaleVoice(now: Draft, next: Draft): Draft {
  const before = next.oppositeAudio ? oppositeBoards(now) : [];
  const oppositeAudio = next.oppositeAudio ? Object.fromEntries(oppositeBoards(next).flatMap((board) => {
    const old = before.find((b) => b.id === board.id);
    return old && board.audio && now.language === next.language && sameQuestionVoice(board, old, next, now) ? [[board.id, board.audio]] : [];
  })) : undefined;
  return {
    ...next,
    oppositeAudio,
    questions: next.questions.map((q) => {
      if (!q.audio) return q;
      const old = now.questions.find((x) => x.id === q.id);
      return old && (now.language !== next.language || !sameQuestionVoice(q, old, next, now)) ? { ...q, audio: undefined } : q;
    }),
  };
}

export const recoveryKeyOf = (account: string | undefined, id: string) => (account ? `koda-studio-recovery:${account}:book:${id}` : null);

interface Kept { draft?: Draft | null; confirmed?: boolean; dirty?: boolean; base?: string }

/** Work left on this device, when it still starts from the draft the server has. */
function recover(key: string | null, base: string): { kept: Kept | null; stale: boolean } {
  if (!key) return { kept: null, stale: false };
  try {
    const raw = localStorage.getItem(key);
    const saved = JSON.parse(raw ?? "null") as Kept | null;
    if (!raw || !saved?.dirty || !saved.draft) return { kept: null, stale: false };
    if (saved.base === base) return { kept: saved, stale: false };
    // The draft moved on without it: set aside, never laid over the newer one.
    localStorage.setItem(`${key}-backup-${Date.now()}`, raw);
    localStorage.removeItem(key);
    return { kept: null, stale: true };
  } catch {
    return { kept: null, stale: false };
  }
}

export function useOpenBook(row: BookRow & { draft: Draft }, account?: string): OpenBook {
  const key = recoveryKeyOf(account, row.id);
  const [start] = useState((): { draft: Draft; confirmed: boolean; recovery: OpenBook["recovery"] } => {
    const { kept, stale } = recover(key, print(row.draft));
    // A book saved before ages were required starts from its level's, so it can be published as it was.
    const draft = kept?.draft ?? row.draft;
    return { draft: { ...draft, id: row.id, ages: bookAges(draft) }, confirmed: kept ? Boolean(kept.confirmed) : row.confirmedSplit, recovery: kept ? "back" : stale ? "stale" : "" };
  });
  const [draft, setDraft] = useState<Draft>(start.draft);
  const [confirmed, setConfirmedState] = useState(start.confirmed);
  const [state, setState] = useState<SaveState>(start.recovery === "back" ? "waiting" : "saved");
  const [problem, setProblem] = useState("");
  const [shelf, setShelf] = useState({ rev: row.rev, live: row.status === "published", changed: row.status === "published" && !sameBook(row.draft, row.published) });

  // What a save reads: never a render's own copy, which may be older than the last change.
  const now = useRef({ draft: start.draft, confirmed: start.confirmed });
  const version = useRef(row.draftVersion ?? 0);
  const base = useRef(print(row.draft));
  const edits = useRef(start.recovery === "back" ? 1 : 0);
  const savedEdits = useRef(0);
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const here = useRef(true);
  const refused = useRef(false);

  const keep = useCallback(() => {
    if (!key) return;
    try {
      if (edits.current === savedEdits.current) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify({ ...now.current, dirty: true, base: base.current }));
    } catch { /* the server still has the last save */ }
  }, [key]);

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    while (running.current) await running.current;
    if (edits.current === savedEdits.current) return true;
    if (refused.current) return false;
    const job = (async () => {
      const at = edits.current;
      const { draft, confirmed } = now.current;
      if (here.current) setState("saving");
      try {
        const { id, ...passage } = draft;
        const saved = await saveDraft(id, passage, confirmed, row.provider ?? undefined, version.current);
        version.current = saved.draftVersion ?? version.current + 1;
        base.current = print(saved.draft ?? draft);
        savedEdits.current = at;
        keep();
        if (here.current) {
          setProblem("");
          setState(edits.current === at ? "saved" : "waiting");
        }
        return true;
      } catch (e) {
        refused.current = (e as { code?: string } | null)?.code === "draft_conflict";
        if (here.current) {
          setProblem(e instanceof Error ? e.message : "");
          setState(refused.current ? "conflict" : "failed");
        }
        return false;
      }
    })();
    running.current = job;
    onTheWay.add(job);
    const ok = await job;
    onTheWay.delete(job);
    running.current = null;
    // Something changed while this was on its way.
    return ok && edits.current !== savedEdits.current ? flush() : ok;
  }, [keep, row.provider]);

  const changedNow = useCallback(() => {
    edits.current += 1;
    keep();
    setState((s) => (s === "conflict" || s === "saving" ? s : "waiting"));
    setShelf((s) => (s.live && !s.changed ? { ...s, changed: true } : s));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_AFTER_MS);
  }, [flush, keep]);

  const put = useCallback((next: Draft) => {
    now.current = { ...now.current, draft: next };
    setDraft(next);
    changedNow();
  }, [changedNow]);

  // Work recovered from an earlier visit goes to the server without waiting for another change.
  useEffect(() => {
    here.current = true;
    if (edits.current !== savedEdits.current) timer.current = setTimeout(() => void flush(), SAVE_AFTER_MS);
    const leaving = (e: BeforeUnloadEvent) => { if (edits.current !== savedEdits.current) e.preventDefault(); };
    window.addEventListener("beforeunload", leaving);
    return () => {
      here.current = false;
      window.removeEventListener("beforeunload", leaving);
      void flush();
    };
  }, [flush]);

  const verdict = useMemo(
    () => verifyPassage({ ...draft, rev: 1 }, { confirmedSplit: confirmed, lexicon: readingLexiconFor(draft.band, draft.language, draft.ages) }),
    [draft, confirmed],
  );

  const actions = useMemo(() => ({
    current: () => now.current.draft,
    version: () => version.current,
    edit: (next: Draft | ((d: Draft) => Draft)) => {
      const before = now.current.draft;
      const after = typeof next === "function" ? next(before) : next;
      if (after !== before) put(withoutStaleVoice(before, after));
    },
    restore: (d: Draft, sure?: boolean) => {
      if (sure !== undefined) {
        now.current = { ...now.current, confirmed: sure };
        setConfirmedState(sure);
      }
      put(d);
    },
    setConfirmed: (on: boolean) => {
      if (now.current.confirmed === on) return;
      now.current = { ...now.current, confirmed: on };
      setConfirmedState(on);
      changedNow();
    },
    setQuestionAudio: (question: Question, section: VoiceSection, source: Draft, audio: string | undefined) => {
      const d = now.current.draft;
      if (d.language !== source.language) return;
      if (section === "opposite") {
        const board = oppositeBoards(d).find((q) => q.id === question.id);
        if (!board || !sameQuestionVoice(question, board, source, d)) return;
        const { [board.id]: _old, ...rest } = d.oppositeAudio ?? {};
        put({ ...d, oppositeAudio: audio ? { ...rest, [board.id]: audio } : rest });
        return;
      }
      put({ ...d, questions: d.questions.map((q) => (q.id === question.id && sameQuestionVoice(question, q, source, d) ? { ...q, audio } : q)) });
    },
    flush,
    publish: async (): Promise<string | null> => {
      // Ages filled in from the level are part of what is published, so they are saved first.
      if (!row.draft.ages && edits.current === 0) edits.current += 1;
      if (!(await flush())) return "unsaved";
      try {
        const out = await publishBook(row.id, version.current);
        if (here.current) setShelf({ rev: out.rev, live: true, changed: edits.current !== savedEdits.current });
        void BookStore.refresh();
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "";
      }
    },
    unpublish: async (): Promise<string | null> => {
      try {
        const out = await unpublishBook(row.id);
        if (here.current) setShelf({ rev: out.rev, live: false, changed: false });
        void BookStore.refresh();
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "";
      }
    },
  }), [changedNow, flush, put, row.draft.ages, row.id]);

  return { id: row.id, draft, confirmed, verdict, ...shelf, state, problem, recovery: start.recovery, ...actions };
}
