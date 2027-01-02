import { useEffect, useRef, useState } from "react";
import { Mic, Play, Sparkles, Square } from "lucide-react";
import { BANDS, type Band, type Language } from "../data/passage";
import { requestAiMeanings, type WordBook } from "../api";
import { asStandardAudio, uploadClip } from "../clips";
import { playBookRecording, stop } from "../voice";
import { gradeName } from "../../lib/grades";
import { UIButton, UIInput, UITextarea } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { KHMER } from "./questions/shared";
import { libraryDefault, providerOf } from "./drafters";
import { useRecorder } from "./recorder";

/** What is written about a word. */
export interface Note { meaning: string; reading: string; opposite: string }

/** The sentence with the word marked in it. English matches whole words; Khmer has no spaces to match by. */
export function Marked({ text, word, language }: { text: string; word: string; language: Language }) {
  const safe = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hit = new RegExp(language === "km" ? safe : `(?<![\\p{L}\\p{N}])${safe}(?![\\p{L}\\p{N}])`, "iu").exec(text);
  if (!hit) return <>{text}</>;
  return <>{text.slice(0, hit.index)}<mark className="rounded bg-indigo-100 px-0.5 text-indigo-900 dark:bg-indigo-900 dark:text-indigo-50">{hit[0]}</mark>{text.slice(hit.index + hit[0].length)}</>;
}

/** What a child sees when they tap the word. */
export function WordBubble({ word, note, language }: { word: string; note: Note; language: Language }) {
  const { t } = useT();
  const font = language === "km" ? KHMER : "";
  return (
    <div lang={language} className={`grid gap-1 rounded-2xl border border-indigo-200 bg-surface p-4 text-ink shadow-md dark:border-indigo-800 ${font}`}>
      <b className="text-xl">{word}</b>
      {note.reading.trim() && <span className="text-sm">{t("library.word.readAs", { word })} <b>{note.reading}</b></span>}
      {note.opposite.trim() && <span className="text-sm">{t("library.word.opposite")} <b>{note.opposite}</b></span>}
      <span className={`[overflow-wrap:anywhere] ${note.meaning.trim() ? "" : "text-sm text-muted"}`}>{note.meaning.trim() || t("reader.noExplanation")}</span>
    </div>
  );
}

/** Where a word's writing starts: the meaning shown, and the books it should go to. */
export function startOf(books: readonly WordBook[], self?: string): { note: Note; ids: string[] } {
  const own = books.find((b) => b.id === self);
  const first = (k: "meaning" | "reading" | "opposite") => own?.[k] || books.map((b) => b[k]).find(Boolean) || "";
  const meaning = first("meaning");
  // A book with a meaning of its own is left alone unless someone ticks it.
  return { note: { meaning, reading: first("reading"), opposite: first("opposite") }, ids: books.filter((b) => b.id === self || !b.meaning || b.meaning === meaning).map((b) => b.id) };
}

/**
 * A word's meaning, written once for every ticked book. The child's view is
 * beside it, and each book shows the sentence the word is in, so a word that
 * means something else there is easy to see and untick.
 */
export function WordEditor({ word, language, books, self, suggested, saveLabel, onSave, onAudio, onClose, onRemove }: {
  word: string;
  language: Language;
  books: readonly WordBook[];
  /** The book being worked on, when the word was opened from inside one: always ticked. */
  self?: string;
  /** A drafted meaning nobody has read yet. */
  suggested?: string;
  saveLabel: string;
  /** Resolves to a problem, or nothing when it is saved. */
  onSave(patch: Partial<Note>, ids: string[]): Promise<string | void>;
  onAudio(clip: string, ids: string[]): Promise<string | void>;
  onClose(): void;
  /** Take the word off this book's list. */
  onRemove?(): void;
}) {
  const { t } = useT();
  const start = useRef(startOf(books, self));
  const [note, setNote] = useState<Note>(() => ({ ...start.current.note, meaning: start.current.note.meaning || suggested || "" }));
  const [ids, setIds] = useState<string[]>(start.current.ids);
  const [busy, setBusy] = useState<"" | "save" | "ai" | "audio">("");
  const [drafted, setDrafted] = useState(Boolean(suggested && !start.current.note.meaning));
  const [problem, setProblem] = useState("");
  const recorder = useRecorder();
  const canRecord = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  const clip = books.find((b) => b.id === self)?.audio ?? books.find((b) => b.audio)?.audio;
  const font = language === "km" ? KHMER : "";
  const first = useRef<HTMLTextAreaElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  // The other books arrive a moment after a word opened inside one: they join the list as it would have started.
  const known = useRef(new Set(books.map((b) => b.id)));
  const written = useRef("");
  written.current = note.meaning.trim();
  useEffect(() => {
    const fresh = books.filter((b) => !known.current.has(b.id));
    if (!fresh.length) return;
    fresh.forEach((b) => known.current.add(b.id));
    const from = startOf(books, self);
    // What is already written here wins: a late book that says something else stays unticked.
    const meaning = written.current || from.note.meaning;
    setIds((now) => [...now, ...fresh.filter((b) => !b.meaning || b.meaning === meaning).map((b) => b.id)]);
    setNote((n) => ({ meaning: n.meaning || from.note.meaning, reading: n.reading || from.note.reading, opposite: n.opposite || from.note.opposite }));
  }, [books, self]);

  const save = async () => {
    setProblem("");
    if (!note.meaning.trim() && !start.current.note.meaning && !note.reading.trim() && !note.opposite.trim()) return setProblem(t("studio.desk.writeMeaning"));
    if (!ids.length) return setProblem(t("studio.desk.tickABook"));
    const was = start.current.note;
    // A part left empty from the start says nothing about the other books, so it is not sent.
    const patch = Object.fromEntries((["meaning", "reading", "opposite"] as const).flatMap((k) => (note[k].trim() || was[k] ? [[k, note[k].trim()]] : []))) as Partial<Note>;
    setBusy("save");
    const bad = await onSave(patch, ids);
    setBusy("");
    if (bad) setProblem(bad);
  };
  const suggest = async () => {
    setBusy("ai");
    setProblem("");
    try {
      const got = await requestAiMeanings({ provider: providerOf(libraryDefault()), language, band: books[0]?.band ?? "A", words: [word], sentences: books.filter((b) => ids.includes(b.id) && b.sentence).map((b) => b.sentence!).slice(0, 8) });
      if (!got[0]) throw new Error(t("studio.notes.aiNothing"));
      setNote((n) => ({ ...n, meaning: got[0].meaning }));
      setDrafted(true);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : t("studio.notes.aiFailed"));
    } finally {
      setBusy("");
    }
  };
  const record = async () => {
    if (recorder.recording) return recorder.stop();
    stop();
    setProblem("");
    try {
      await recorder.start(word, (blob) => {
        setBusy("audio");
        void (async () => {
          try {
            const bad = blob.size ? await onAudio((await uploadClip(asStandardAudio(blob))).id, ids) : t("studio.voice.emptyTake");
            if (bad) setProblem(bad);
          } catch (e) {
            setProblem(e instanceof Error ? e.message : t("studio.voice.saveFailed"));
          } finally {
            setBusy("");
          }
        })();
      });
    } catch {
      setProblem(t("studio.voice.micFailed"));
    }
  };

  return (
    <section aria-label={word} className="col-span-full grid gap-4 rounded-2xl border-2 border-indigo-400 bg-surface p-4">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="grid content-start gap-3">
          <b lang={language} className={`text-2xl text-ink ${font}`}>{word}</b>
          <label className="grid gap-1 text-sm font-semibold text-ink">
            {t("studio.desk.meaningLabel")}
            <UITextarea ref={first} rows={2} maxLength={200} lang={language} className={font} value={note.meaning} onChange={(e) => { setNote({ ...note, meaning: e.target.value }); setDrafted(false); }} />
          </label>
          {drafted && <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{t("studio.desk.aiDraftRead")}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.notes.reading")}
              <UIInput lang={language} className={font} value={note.reading} placeholder={t(language === "km" ? "studio.notes.readingHintKm" : "studio.notes.readingHintEn")} onChange={(e) => setNote({ ...note, reading: e.target.value })} /></label>
            <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.notes.opposite")}
              <UIInput lang={language} className={font} value={note.opposite} placeholder={t(language === "km" ? "studio.notes.oppositeHintKm" : "studio.notes.oppositeHintEn")} onChange={(e) => setNote({ ...note, opposite: e.target.value })} /></label>
          </div>
        </div>
        <div className="grid content-start gap-2">
          <p className="text-sm text-muted">{t("studio.desk.childSees")}</p>
          <WordBubble word={word} note={note} language={language} />
        </div>
      </div>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1 text-sm font-bold text-ink">{books.length > 1 ? t("studio.desk.useInBooks", { count: books.length }) : t("studio.desk.inStory")}</legend>
        {books.map((b) => {
          const own = b.meaning && b.meaning !== note.meaning.trim() && books.length > 1;
          return (
            <label key={b.id} className="flex items-start gap-3 rounded-xl px-2 py-1.5 hover:bg-surface-muted">
              {books.length > 1 && <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-indigo-600" disabled={b.id === self} checked={ids.includes(b.id)}
                onChange={(e) => setIds(e.target.checked ? [...ids, b.id] : ids.filter((id) => id !== b.id))} />}
              <span className="grid min-w-0 gap-0.5 text-ink">
                <span className={`text-sm text-muted ${font}`}>{b.title} · {gradeName(t, BANDS[b.band as Band]?.grade ?? 1)}</span>
                <span lang={language} className={`[overflow-wrap:anywhere] ${font}`}>{b.sentence ? <Marked text={b.sentence} word={word} language={language} /> : t("studio.desk.onlyInQuestions")}</span>
                {own && <span className={`text-sm font-semibold text-sky-700 dark:text-sky-300 ${font}`}>{t("studio.desk.hasOwn", { meaning: b.meaning! })}</span>}
              </span>
            </label>
          );
        })}
        {books.length > 1 && <p className="px-2 text-sm text-muted">{t("studio.desk.untickNote")}</p>}
      </fieldset>
      {problem && <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">{problem}</p>}
      <div className="flex flex-wrap gap-2">
        <UIButton type="button" size="sm" isLoading={busy === "save"} disabled={busy !== "" || !!recorder.recording} onClick={() => void save()}>{saveLabel}</UIButton>
        <UIButton type="button" size="sm" variant="secondary" onClick={onClose}>{t("common.close")}</UIButton>
        <UIButton type="button" size="sm" variant="secondary" icon={<Sparkles aria-hidden="true" />} isLoading={busy === "ai"} disabled={busy !== ""} onClick={() => void suggest()}>{t("studio.desk.suggest")}</UIButton>
        {canRecord && <UIButton type="button" size="sm" variant={recorder.recording ? "danger" : "secondary"} icon={recorder.recording ? <Square aria-hidden="true" /> : <Mic aria-hidden="true" />} isLoading={busy === "audio"} disabled={busy !== "" || !ids.length} onClick={() => void record()}>{t(recorder.recording ? "studio.voice.stop" : clip ? "studio.desk.recordAgain" : "studio.desk.recordWord")}</UIButton>}
        {clip && !recorder.recording && <UIButton type="button" size="sm" variant="secondary" icon={<Play aria-hidden="true" />} onClick={() => void playBookRecording(clip)}>{t("studio.desk.listen")}</UIButton>}
        {onRemove && <UIButton type="button" size="sm" variant="ghost" className="!text-rose-700 dark:!text-rose-300" onClick={onRemove}>{t("studio.desk.removeWord")}</UIButton>}
      </div>
    </section>
  );
}

/** A word folded to a line: its meaning, or the sentence that shows one is wanted. */
export function WordLine({ word, language, books, suggested, onOpen }: { word: string; language: Language; books: readonly WordBook[]; suggested?: string; onOpen(): void }) {
  const { t } = useT();
  const meanings = [...new Set(books.map((b) => b.meaning).filter(Boolean))];
  const missing = books.filter((b) => !b.meaning).length;
  const sentence = books.find((b) => b.sentence)?.sentence;
  const font = language === "km" ? KHMER : "";
  return (
    <button type="button" onClick={onOpen} className="grid w-full content-start gap-1 rounded-2xl border border-line bg-surface p-3 text-left transition-colors hover:border-indigo-400">
      <span className="flex items-baseline justify-between gap-2">
        <b lang={language} className={`text-lg text-ink [overflow-wrap:anywhere] ${font}`}>{word}</b>
        {books.length > 1 && <span className="shrink-0 text-xs text-muted">{t("library.books", { count: books.length })}</span>}
      </span>
      {meanings.length > 0 ? <span lang={language} className={`text-sm text-ink [overflow-wrap:anywhere] ${font}`}>{meanings[0]}</span>
        : suggested ? <span lang={language} className={`text-sm text-indigo-700 dark:text-indigo-300 ${font}`}>{suggested}</span>
        : <span className="text-sm font-semibold text-rose-700 dark:text-rose-300">{t("studio.desk.noMeaning")}</span>}
      {!meanings.length && suggested && <span className="text-xs font-semibold text-muted">{t("studio.desk.aiDraft")}</span>}
      {!meanings.length && !suggested && sentence && <span lang={language} className={`text-sm text-muted [overflow-wrap:anywhere] ${font}`}><Marked text={sentence} word={word} language={language} /></span>}
      {meanings.length > 1 && <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">{t("studio.desk.differentCount", { count: meanings.length })}</span>}
      {meanings.length > 0 && missing > 0 && <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">{t("studio.desk.missingIn", { count: missing })}</span>}
    </button>
  );
}
