import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Loader2, Mic, Play, Square, Trash2 } from "lucide-react";
import { layoutBook, pagePicture } from "../bookLayout";
import type { BookSummary } from "../api";
import { asStandardAudio, uploadClip } from "../clips";
import { playBookRecording, stop } from "../voice";
import { Picture } from "../Picture";
import { UIButton, UICard, UIFlashMessage, UIProgressBar } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { Back, Cover, SaveState, WithBook, fontOf, useKeys } from "./desk";
import { bookFont } from "./PageSheet";
import { useRecorder } from "./recorder";
import type { OpenBook } from "./useOpenBook";
import { linesOf, sectionOf, type Line } from "./voiceLines";
import { VoiceStep } from "./VoiceStep";

/**
 * Record: one line at a time. Press, read, press. The take is kept and the next
 * line without a voice opens while the last one is still being saved.
 */
export function RecordRun({ books, at, line, account, backLabel, onAt, onBack }: {
  books: ReadonlyArray<Pick<BookSummary, "id" | "title" | "language">>; at: number;
  /** Open on this line (see `linesOf` keys). */
  line?: string;
  account?: string; backLabel: string; onAt(i: number): void; onBack(): void;
}) {
  const next = books[at + 1];
  return (
    <WithBook key={books[at].id} id={books[at].id} account={account}>
      {(book) => <Recorder book={book} start={line} place={books.length > 1 ? { at: at + 1, total: books.length } : undefined} next={next} backLabel={backLabel} onBack={onBack} onNext={next ? () => onAt(at + 1) : undefined} />}
    </WithBook>
  );
}

/** The next line with no voice after this one, going round to the start. */
export function nextSilent(lines: readonly Line[], from: number, busy: ReadonlySet<string>): number {
  const free = (l: Line) => !l.audio && !busy.has(l.key);
  const after = lines.findIndex((l, i) => i > from && free(l));
  return after >= 0 ? after : lines.findIndex(free);
}

function Recorder({ book, start, place, next, backLabel, onBack, onNext }: {
  book: OpenBook; start?: string; place?: { at: number; total: number }; next?: Pick<BookSummary, "title" | "language">; backLabel: string; onBack(): void; onNext?(): void;
}) {
  const { t } = useT();
  const { draft } = book;
  const lines = linesOf(draft);
  const [key, setKey] = useState(() => (start && lines.some((l) => l.key === start) ? start : lines[Math.max(0, nextSilent(lines, -1, new Set()))]?.key ?? ""));
  // Someone who chose a line, or opened a finished book to listen, is shown the line rather than "all done".
  const [looking, setLooking] = useState(Boolean(start));
  const [last, setLast] = useState<string | null>(null);
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [ai, setAi] = useState(false);
  const uploads = useRef(new Set<Promise<void>>());
  const recorder = useRecorder();
  const starting = useRef(false);
  const font = bookFont(draft.language);
  const at = Math.max(0, lines.findIndex((l) => l.key === key));
  const line = lines[at];
  const done = lines.filter((l) => l.audio).length;
  const recording = recorder.recording !== null;
  const canRecord = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  useEffect(() => () => stop(), []);

  const put = (l: Line, audio: string | undefined, source = draft) => {
    if (l.kind === "question") book.setQuestionAudio(l.question, sectionOf(l.question), source, audio);
    // The words may have been changed while the take was on its way: then it no longer says them.
    else book.edit((d) => ({ ...d, sentences: d.sentences.map((s) => (s.id === l.id && s.text === l.say ? { ...s, audio, audioCues: undefined } : s)) }));
  };
  const keep = (l: Line, blob: Blob, source: typeof draft) => {
    const job = (async () => {
      try {
        put(l, (await uploadClip(asStandardAudio(blob))).id, source);
      } catch (e) {
        setFailed((f) => ({ ...f, [l.key]: e instanceof Error ? e.message : t("studio.voice.saveFailed") }));
      } finally {
        setSaving((s) => { const n = new Set(s); n.delete(l.key); return n; });
      }
    })();
    uploads.current.add(job);
    void job.then(() => uploads.current.delete(job));
  };
  const press = async () => {
    if (!line || leaving) return;
    if (recording) return recorder.stop();
    if (starting.current) return;
    starting.current = true;
    stop();
    setProblem("");
    const l = line;
    const source = draft;
    try {
      await recorder.start(l.key, (blob) => {
        if (!blob.size) return setProblem(t("studio.voice.emptyTake"));
        const busy = new Set([...saving, l.key]);
        setSaving((s) => new Set([...s, l.key]));
        setFailed(({ [l.key]: _was, ...rest }) => rest);
        keep(l, blob, source);
        setLast(l.key);
        setLooking(false);
        const n = nextSilent(lines, lines.indexOf(l), busy);
        if (n >= 0) setKey(lines[n].key);
      });
    } catch {
      setProblem(t("studio.voice.micFailed"));
    } finally {
      starting.current = false;
    }
  };
  const look = (i: number) => {
    if (recording || i < 0 || i >= lines.length) return;
    stop();
    setLooking(true);
    setKey(lines[i].key);
  };
  const leave = async (go: () => void) => {
    setLeaving(true);
    while (uploads.current.size) await Promise.all([...uploads.current]);
    go();
  };
  useKeys((e) => {
    if (e.key === " " && !(e.target as Element).closest?.("button:not([data-rec])")) { e.preventDefault(); void press(); }
    else if (e.key === "ArrowRight") look(at + 1);
    else if (e.key === "ArrowLeft") look(at - 1);
  }, !ai);
  const listen = async (l: Line) => { stop(); if (l.audio && !(await playBookRecording(l.audio))) setProblem(t("studio.voice.playFailed")); };

  const head = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Back label={ai ? t("studio.desk.backToRecording") : backLabel} disabled={recording || leaving} onClick={() => (ai ? setAi(false) : void leave(onBack))} />
      <span className="flex items-center gap-3 text-sm text-muted"><SaveState book={book} />{place && t("studio.desk.bookOf", place)}</span>
    </div>
  );
  if (ai) return <div className="grid gap-4">{head}<VoiceStep draft={draft} onEdit={book.edit} onQuestionAudio={book.setQuestionAudio} target={null} /></div>;
  if (!lines.length || !line) return <div className="grid gap-4">{head}<p className="py-16 text-center text-muted">{t("studio.desk.noLines")}</p></div>;

  const before = last && last !== line.key ? lines.find((l) => l.key === last) : null;
  const finished = done === lines.length && !looking && !recording && saving.size === 0;
  const page = line.page ? layoutBook(draft).story[line.page - 1] : undefined;
  const picture = page && pagePicture(page, draft).key;
  return (
    <div className="grid gap-4">
      {head}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 lang={draft.language} className={`text-2xl font-bold text-ink ${fontOf(draft.language)}`}>{draft.title}</h1>
          <p className="text-sm text-muted">{t("studio.desk.recordedOf", { done, total: lines.length })}</p>
        </div>
        {next && onNext && !finished && <UIButton type="button" size="sm" variant="secondary" disabled={recording || leaving} onClick={() => void leave(onNext)}>{t("studio.desk.nextBook")}: <span className={fontOf(next.language)}>{next.title}</span></UIButton>}
      </div>
      <UIProgressBar value={done} max={lines.length} label={t("studio.desk.recordedOf", { done, total: lines.length })} tone="emerald" />
      {problem && <UIFlashMessage type="error" message={problem} />}
      {!canRecord && <UIFlashMessage type="error" message={t("studio.desk.noMic")} />}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <UICard className={`grid gap-5 p-5 text-center ${recording ? "!border-rose-500" : ""}`}>
          {finished ? (
            <div className="grid justify-items-center gap-4 py-8">
              <Cover picture={draft.picture} className="h-28 w-24" />
              <h2 className="text-2xl font-bold text-ink">{t("studio.desk.allRecorded", { count: lines.length })}</h2>
              <div className="flex flex-wrap justify-center gap-2">
                <UIButton type="button" variant="secondary" onClick={() => look(0)}>{t("studio.desk.listenOrChange")}</UIButton>
                <UIButton type="button" isLoading={leaving} onClick={() => void leave(onNext ?? onBack)}>{t(onNext ? "studio.desk.nextBook" : "studio.desk.done")}</UIButton>
              </div>
            </div>
          ) : (
            <>
              <div className="grid justify-items-center gap-3">
                <span className="relative block h-32 w-52 overflow-hidden rounded-2xl bg-play-sky">{picture && <Picture name={picture} className="p-2" whole />}</span>
                <p className="text-sm text-muted">{line.kind === "question" ? t("studio.desk.questionOf", { n: line.n, total: draft.questions.length, part: t(`library.part.${sectionOf(line.question)}`) }) : t("studio.desk.pageLine", { page: line.page, n: line.n })}</p>
                <p lang={draft.language} aria-live="polite" className={`max-w-2xl text-3xl text-ink [overflow-wrap:anywhere] ${font}`}>{line.say}</p>
                {line.more.length > 0 && <div className="grid gap-1"><p className="text-sm text-muted">{t("studio.desk.readTheseToo")}</p>{line.more.map((m, i) => <p key={i} lang={draft.language} className={`text-xl text-ink ${font}`}>{m}</p>)}</div>}
              </div>
              <div className="flex items-center justify-center gap-5">
                <UIButton type="button" size="icon" variant="secondary" disabled={at === 0 || recording} aria-label={t("studio.desk.lineBefore")} icon={<ChevronLeft aria-hidden="true" />} onClick={() => look(at - 1)} />
                <button type="button" data-rec disabled={!canRecord || leaving || saving.has(line.key)} onClick={() => void press()} aria-label={t(recording ? "studio.desk.stopAndKeep" : "studio.desk.recordLine")}
                  className={`grid h-24 w-24 place-items-center rounded-full text-white shadow-lg transition-transform active:scale-95 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-indigo-400 disabled:opacity-50 ${recording ? "animate-pulse bg-rose-600 motion-reduce:animate-none" : "bg-indigo-600 hover:bg-indigo-700"}`}>
                  {recording ? <Square className="h-9 w-9" aria-hidden="true" /> : <Mic className="h-10 w-10" aria-hidden="true" />}
                </button>
                <UIButton type="button" size="icon" variant="secondary" disabled={at >= lines.length - 1 || recording} aria-label={t("studio.desk.lineAfter")} icon={<ChevronRight aria-hidden="true" />} onClick={() => look(at + 1)} />
              </div>
              <p className="text-sm text-muted">{t(recording ? "studio.desk.pressAgain" : line.audio ? "studio.desk.pressReplace" : "studio.desk.pressRead")}</p>
              {failed[line.key] && <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">{t("studio.desk.takeLost")} {failed[line.key]}</p>}
              {line.audio && !recording && (
                <div className="flex justify-center gap-2">
                  <UIButton type="button" size="sm" variant="secondary" icon={<Play aria-hidden="true" />} onClick={() => void listen(line)}>{t("studio.desk.listen")}</UIButton>
                  <UIButton type="button" size="sm" variant="ghost" className="!text-rose-700 dark:!text-rose-300" icon={<Trash2 aria-hidden="true" />} onClick={() => { stop(); setLooking(true); put(line, undefined); }}>{t("studio.desk.removeTake")}</UIButton>
                </div>
              )}
              {before && !recording && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-left text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
                  <span lang={draft.language} className={`min-w-40 flex-1 [overflow-wrap:anywhere] ${fontOf(draft.language)}`}><b className="font-sans">{t(saving.has(before.key) ? "studio.desk.save.saving" : before.audio ? "studio.desk.kept" : "studio.desk.takeLost")}</b> {before.say}</span>
                  {before.audio && <UIButton type="button" size="sm" variant="secondary" icon={<Play aria-hidden="true" />} onClick={() => void listen(before)}>{t("studio.desk.listen")}</UIButton>}
                  <UIButton type="button" size="sm" variant="secondary" onClick={() => look(lines.indexOf(before))}>{t("studio.desk.readAgain")}</UIButton>
                </div>
              )}
            </>
          )}
        </UICard>
        <UICard className="grid max-h-[70vh] gap-1 overflow-y-auto p-3">
          {lines.map((l, i) => {
            const first = l.kind === "question" ? lines[i - 1]?.kind !== "question" : l.n === 1;
            return (
              <div key={l.key}>
                {first && <h3 className="px-2 pb-1 pt-2 text-sm font-bold text-muted">{l.kind === "question" ? t("studio.desk.questions") : t("studio.pages.page", { n: l.page })}</h3>}
                <button type="button" disabled={recording} aria-current={i === at || undefined} onClick={() => look(i)}
                  className={`flex w-full items-start gap-2 rounded-xl px-2 py-1.5 text-left text-sm text-ink ${i === at ? "bg-indigo-50 font-semibold dark:bg-indigo-950" : "hover:bg-surface-muted"}`}>
                  <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${l.audio ? "border-emerald-600 bg-emerald-600 text-white" : failed[l.key] ? "border-rose-600" : "border-line"}`}>
                    {saving.has(l.key) ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : l.audio && <Check className="h-3 w-3" aria-hidden="true" />}
                  </span>
                  <span lang={draft.language} className={`min-w-0 [overflow-wrap:anywhere] ${fontOf(draft.language)}`}>{l.say}</span>
                  <span className="sr-only">{t(l.audio ? "studio.desk.recorded" : "studio.desk.noVoice")}</span>
                </button>
              </div>
            );
          })}
        </UICard>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4 text-sm text-muted">
        <UIButton type="button" size="sm" variant="secondary" disabled={recording || saving.size > 0} onClick={() => { stop(); setAi(true); }}>{t("studio.desk.useAiVoice")}</UIButton>
        <span className="min-w-52 flex-1">{t("studio.desk.aiVoiceNote")}</span>
      </div>
    </div>
  );
}
