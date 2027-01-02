import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Mic, Pencil, Play, Rocket, Wrench } from "lucide-react";
import { layoutBook, pagePicture, paginate } from "../bookLayout";
import { reviewBook, type BookSummary } from "../api";
import { playBookRecording, stop } from "../voice";
import { UIButton, UICard, UIFlashMessage, UIProgressBar } from "../../components/ui";
import { themeSystem } from "../../lib/themeSystem";
import { useT } from "../../lib/i18n";
import { BookQuestions, BookWords, wordsOf } from "./BookParts";
import { Back, Cover, SaveState, WithBook, fontOf, useGrade, useKeys } from "./desk";
import { PageSheet } from "./PageSheet";
import type { OpenBook } from "./useOpenBook";
import { linesOf, pageOfQuestion } from "./voiceLines";

/** Books to read one after another, and what was said about each. */
export interface Run { books: BookSummary[]; marks: Record<string, "right" | "work">; at: string }

/** The next book nobody has read, from this one on and then round again. */
export function nextUnread(run: Run): string | null {
  const i = run.books.findIndex((b) => b.id === run.at);
  return [...run.books.slice(i + 1), ...run.books.slice(0, i)].find((b) => !run.marks[b.id])?.id ?? null;
}

/**
 * Review: read each waiting book as a child sees it and say "Looks right" or
 * "Needs work". Publishing waits until the pile is read, then goes together.
 */
export function ReviewRun({ run, account, onRun, onHome, onEdit, onRecord, onPublish }: {
  run: Run; account?: string; onRun(run: Run): void; onHome(): void; onEdit(id: string): void; onRecord(id: string, line?: string): void;
  onPublish(ids: string[]): Promise<void>;
}) {
  const { t } = useT();
  const read = run.books.filter((b) => run.marks[b.id]).length;
  const [publishing, setPublishing] = useState(false);

  if (read === run.books.length) {
    const right = run.books.filter((b) => run.marks[b.id] === "right");
    const work = run.books.filter((b) => run.marks[b.id] === "work");
    return (
      <div className="mx-auto grid max-w-xl justify-items-center gap-4 py-16 text-center">
        <span className="flex gap-2" aria-hidden="true">{(right.length ? right : work).slice(0, 5).map((b) => <Cover key={b.id} picture={b.picture} className="h-20 w-16" />)}</span>
        <h1 className={themeSystem.typography("h1")}>{[right.length && t("studio.desk.readyCount", { count: right.length }), work.length && t("studio.desk.fixCount", { count: work.length })].filter(Boolean).join(", ")}</h1>
        <p className="text-muted">{t(right.length ? "studio.desk.nothingYetPublic" : "studio.desk.fixThenPublish")}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <UIButton type="button" variant="secondary" onClick={onHome}>{t("studio.desk.allBooks")}</UIButton>
          {work.length > 0 && <UIButton type="button" variant="secondary" icon={<Wrench aria-hidden="true" />} onClick={() => onEdit(work[0].id)}>{t("studio.desk.fixFirst")}</UIButton>}
          {right.length > 0 && <UIButton type="button" icon={<Rocket aria-hidden="true" />} isLoading={publishing} onClick={async () => { setPublishing(true); await onPublish(right.map((b) => b.id)); setPublishing(false); }}>{t("studio.desk.publishBooks", { count: right.length })}</UIButton>}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <Back label={t("studio.desk.allBooks")} onClick={onHome} />
        <span className="text-sm text-muted">{t("studio.desk.readOf", { done: read, total: run.books.length })}</span>
      </div>
      <UIProgressBar value={read} max={run.books.length} label={t("studio.desk.readOf", { done: read, total: run.books.length })} size="sm" />
      <nav aria-label={t("studio.desk.toRead")} className="no-scrollbar flex gap-2 overflow-x-auto p-1">
        {run.books.map((b) => (
          <button key={b.id} type="button" aria-label={b.title} title={b.title} aria-current={b.id === run.at || undefined} onClick={() => { stop(); onRun({ ...run, at: b.id }); }}
            ref={b.id === run.at ? (el) => el?.scrollIntoView?.({ block: "nearest", inline: "center" }) : undefined}
            className={`relative shrink-0 rounded-xl ${b.id === run.at ? "ring-2 ring-indigo-600" : "opacity-80 hover:opacity-100"}`}>
            <Cover picture={b.picture} className="h-16 w-14" />
            {run.marks[b.id] && (
              <span className={`absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full text-white ${run.marks[b.id] === "right" ? "bg-emerald-600" : "bg-slate-600"}`}>
                {run.marks[b.id] === "right" ? <Check className="h-3 w-3" aria-hidden="true" /> : <Wrench className="h-3 w-3" aria-hidden="true" />}
              </span>
            )}
          </button>
        ))}
      </nav>
      <WithBook key={run.at} id={run.at} account={account}>
        {(book) => (
          <Reading book={book} onEdit={() => onEdit(book.id)} onRecord={(line) => onRecord(book.id, line)}
            onMark={(mark) => {
              const next = { ...run, marks: { ...run.marks, [book.id]: mark } };
              stop();
              onRun({ ...next, at: nextUnread(next) ?? run.at });
              window.scrollTo?.(0, 0);
            }} />
        )}
      </WithBook>
    </div>
  );
}

function Fact({ name, value, good }: { name: string; value: string; good?: boolean }) {
  return <div className="flex justify-between gap-3 border-b border-line py-1.5 text-sm"><dt className="text-muted">{name}</dt><dd className={`text-right font-semibold ${good ? "text-emerald-700 dark:text-emerald-400" : "text-ink"}`}>{value}</dd></div>;
}

function Reading({ book, onEdit, onRecord, onMark }: { book: OpenBook; onEdit(): void; onRecord(line?: string): void; onMark(mark: "right" | "work"): void }) {
  const { t } = useT();
  const grade = useGrade();
  const { draft, verdict } = book;
  const [page, setPage] = useState(0);
  const [openQ, setOpenQ] = useState<string | null>(null);
  const [busy, setBusy] = useState<"" | "right" | "work">("");
  const [problem, setProblem] = useState("");
  const pages = paginate(draft);
  const story = layoutBook(draft).story;
  const at = Math.min(page, pages.length);
  const go = (n: number) => { stop(); setOpenQ(null); setPage(Math.max(0, Math.min(pages.length, n))); };
  const lines = linesOf(draft);
  const silent = lines.filter((l) => !l.audio).length;
  const bare = story.filter((p) => !pagePicture(p, draft).key).length;
  const asked = at ? draft.questions.filter((q) => pageOfQuestion(draft, q, pages) === at) : draft.questions;
  const words = at ? wordsOf(draft, pages[at - 1]).filter((w) => w in (draft.wordNotes ?? {})) : [];
  const voiced = at ? pages[at - 1].filter((s) => s.audio) : [];
  const listen = async () => { stop(); for (const s of voiced) if (!(await playBookRecording(s.audio!))) return; };

  const mark = async (say: "right" | "work") => {
    if (busy) return;
    setBusy(say);
    setProblem("");
    try {
      if (!(await book.flush())) throw new Error(book.problem || t("studio.error.save"));
      await reviewBook(book.id, say, book.version());
      onMark(say);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : t("studio.error.save"));
      setBusy("");
    }
  };
  useKeys((e) => {
    if (e.key === "ArrowRight") go(at + 1);
    else if (e.key === "ArrowLeft") go(at - 1);
    else if (e.key.toLowerCase() === "f") void mark("work");
    else if (e.key === "Enter" && !(e.target as Element).closest?.("button,a")) void mark("right");
  });

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid gap-3">
        <PageSheet draft={draft} page={at} />
        <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 grid gap-2 rounded-2xl border border-line bg-surface p-2 shadow-lg rail:bottom-3">
          <div className="flex items-center justify-between gap-2">
            <UIButton type="button" variant="secondary" size="sm" disabled={at === 0} icon={<ChevronLeft aria-hidden="true" />} onClick={() => go(at - 1)}>{t("studio.desk.backPage")}</UIButton>
            <b className="text-sm text-ink">{at ? t("studio.desk.pageOf", { page: at, pages: pages.length }) : t("reader.cover")}</b>
            <UIButton type="button" variant={at < pages.length ? "primary" : "secondary"} size="sm" disabled={at >= pages.length} onClick={() => go(at + 1)}>{t("studio.desk.turnPage")}<ChevronRight aria-hidden="true" /></UIButton>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <UIButton type="button" variant="secondary" icon={<Wrench aria-hidden="true" />} isLoading={busy === "work"} disabled={busy !== ""} onClick={() => void mark("work")}>{t("studio.desk.needsWork")}</UIButton>
            <UIButton type="button" variant="success" icon={<Check aria-hidden="true" />} isLoading={busy === "right"} disabled={busy !== ""} onClick={() => void mark("right")}>{t("studio.desk.looksRight")}</UIButton>
          </div>
        </div>
        {problem && <UIFlashMessage type="error" message={problem} />}
      </div>
      <UICard className="grid gap-4 p-4">
        <div>
          <h2 lang={draft.language} className={`text-xl font-bold text-ink ${fontOf(draft.language)}`}>{draft.title}</h2>
          <p className="flex flex-wrap justify-between gap-x-3 text-sm text-muted">{[grade(draft.band), draft.category].filter(Boolean).join(" · ")}<SaveState book={book} /></p>
        </div>
        <dl>
          <Fact name={t("studio.desk.checks")} value={t(verdict.publishable ? "studio.desk.allPassed" : "studio.desk.someFailed")} good={verdict.publishable} />
          <Fact name={t("studio.summary.images")} value={bare ? t("studio.desk.pagesWith", { have: pages.length - bare, total: pages.length }) : t("studio.desk.everyPage")} />
          <Fact name={t("studio.summary.voices")} value={silent === 0 ? t("studio.desk.allAloud") : silent === lines.length ? t("studio.desk.noneYet") : t("studio.desk.linesMissing", { count: silent })} />
          <Fact name={t("studio.desk.questions")} value={String(draft.questions.length)} />
        </dl>
        <div className="flex flex-wrap gap-2">
          {voiced.length > 0 && <UIButton type="button" size="sm" variant="secondary" icon={<Play aria-hidden="true" />} onClick={() => void listen()}>{t("studio.desk.listen")}</UIButton>}
          <UIButton type="button" size="sm" variant="secondary" icon={<Mic aria-hidden="true" />} onClick={() => onRecord()}>{t(silent ? "studio.desk.record" : "studio.desk.recordAgain")}</UIButton>
          <UIButton type="button" size="sm" variant="secondary" icon={<Pencil aria-hidden="true" />} onClick={onEdit}>{t("studio.desk.editBook")}</UIButton>
        </div>
        <section className="grid gap-2">
          <h3 className="font-bold text-ink">{at ? t(asked.length ? "studio.desk.askedHere" : "studio.desk.nothingAsked") : t("studio.desk.questions")}</h3>
          <BookQuestions book={book} questions={asked} open={openQ} onOpen={setOpenQ} onRecord={onRecord} />
        </section>
        {words.length > 0 && <section className="grid gap-2"><h3 className="font-bold text-ink">{t("studio.desk.wordsHere")}</h3><BookWords book={book} words={words} /></section>}
        <p className="hidden text-sm text-muted rail:block">{t("studio.desk.reviewKeys")}</p>
      </UICard>
    </div>
  );
}
