import { useEffect, useRef, useState, type ReactNode } from "react";
import { Plus, Sparkles } from "lucide-react";
import { fetchStudioQuestions, type QuestionBook } from "../api";
import { BANDS, LEVELS, minimumQuestions, type Question, type QuestionCounts } from "../data/passage";
import { UIButton, UIFlashMessage, UIPagination, UISearchInput, UISpinner, UITabs } from "../../components/ui";
import { themeSystem } from "../../lib/themeSystem";
import { useT } from "../../lib/i18n";
import { AddQuestion, BookQuestions } from "./BookParts";
import { Back, Cover, SaveState, WithBook, fontOf, useGrade } from "./desk";
import { libraryDefault } from "./drafters";
import { QuestionLine } from "./QuestionRow";
import { savesSettled, type OpenBook } from "./useOpenBook";
import { useQuestionMaker } from "./useQuestionMaker";

type Show = "all" | "short" | "silent";
type Act = { open: string } | { add: true } | { make: true };
const PARTS = ["understand", "words", "spell", "match"] as const;
const KIND = { "": "", understand: "comprehension", words: "vocab", spell: "spell", match: "match" } as const;

/** "2 more Understand, 1 more Spell" — or that there are none at all. */
export function useShortText() {
  const { t } = useT();
  return (short: Partial<Record<keyof QuestionCounts, number>> | undefined, count: number) => {
    const parts = PARTS.flatMap((p) => (short?.[p] ? [t("studio.desk.moreOf", { count: short[p]!, part: t(`library.part.${p}`) })] : []));
    if (!parts.length) return "";
    return count ? t("studio.desk.toReachGoal", { list: parts.join(", ") }) : t("studio.desk.noQuestionsYet");
  };
}

/** Questions: every question of every book, changed where it stands. */
export function QuestionsPage({ account, show: first = "all", onHome, onOpen, onRecord }: {
  account?: string; show?: Show; onHome(): void; onOpen(id: string): void; onRecord(id: string, line: string): void;
}) {
  const { t } = useT();
  const grade = useGrade();
  const shortText = useShortText();
  const [q, setQ] = useState("");
  const [part, setPart] = useState<keyof typeof KIND>("");
  const [band, setBand] = useState("");
  const [show, setShow] = useState<Show>(first);
  const [page, setPage] = useState(1);
  const [got, setGot] = useState<Awaited<ReturnType<typeof fetchStudioQuestions>> | null>(null);
  const [problem, setProblem] = useState("");
  const [loading, setLoading] = useState(true);
  const [again, setAgain] = useState(0);
  // The one book being changed: loaded whole, saving itself.
  const [live, setLive] = useState<{ id: string; act: Act } | null>(null);

  useEffect(() => {
    const stop = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        await savesSettled();
        const next = await fetchStudioQuestions({ q: q.trim(), kind: KIND[part], band, show, page }, stop.signal);
        if (stop.signal.aborted) return;
        setProblem("");
        setGot(next);
        if (next.total && page > next.pages) setPage(next.pages);
      } catch (e) {
        if (!stop.signal.aborted) setProblem(e instanceof Error ? e.message : t("studio.error.load"));
      } finally {
        if (!stop.signal.aborted) setLoading(false);
      }
    }, q ? 300 : 0);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [q, part, band, show, page, again]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (fn: () => void) => { setLive(null); setPage(1); fn(); };
  const clear = () => pick(() => { setQ(""); setPart(""); setBand(""); setShow("all"); });

  return (
    <div className="grid gap-4">
      <div><Back label={t("studio.desk.allBooks")} onClick={onHome} /></div>
      <h1 className={themeSystem.typography("h1")}>{t("studio.desk.questions")}</h1>
      <div className="flex flex-col gap-2 sm:flex-row">
        <UISearchInput className="flex-1" label={t("studio.desk.searchQuestions")} placeholder={t("studio.desk.searchQuestionsHint")} value={q} onChange={(e) => pick(() => setQ(e.target.value))} />
        <select aria-label={t("studio.desk.grade")} value={band} onChange={(e) => pick(() => setBand(e.target.value))} className={themeSystem.field("lg", "sm:w-48")}>
          <option value="">{t("studio.desk.allGrades")}</option>
          {LEVELS.map((b) => <option key={b} value={b}>{grade(b)}</option>)}
        </select>
      </div>
      <UITabs label={t("studio.desk.kindOfQuestion")} value={part || "all"} onChange={(v) => pick(() => setPart(v === "all" ? "" : v))}
        items={[{ id: "all", label: t("studio.desk.all") }, ...PARTS.map((p) => ({ id: p, label: t(`library.part.${p}`) }))]} />
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "short", "silent"] as const).map((s) => <UIButton key={s} type="button" size="sm" variant={show === s ? "primary" : "secondary"} aria-pressed={show === s} onClick={() => pick(() => setShow(s))}>{t(`studio.desk.show.${s}`)}</UIButton>)}
        {got && <span className="text-sm text-muted" aria-live="polite">{t("studio.questions", { count: got.questions })} · {t("library.books", { count: got.total })}</span>}
      </div>
      {problem && <div className="flex items-center gap-3"><UIFlashMessage type="error" message={problem} /><UIButton type="button" size="sm" variant="secondary" onClick={() => setAgain((n) => n + 1)}>{t("studio.tryAgain")}</UIButton></div>}
      {!got && loading && <div className="grid place-items-center py-16"><UISpinner /></div>}
      {got && got.books.length === 0 && !loading && (
        <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed border-line p-10 text-center">
          <b className="text-ink">{t(show === "short" && !q && !part ? "studio.desk.allHaveEnough" : "studio.desk.noQuestionMatch")}</b>
          <UIButton type="button" variant="secondary" onClick={clear}>{t("studio.clearFilters")}</UIButton>
        </div>
      )}
      <div className={`grid gap-8 ${loading && got ? "opacity-60" : ""}`}>
        {got?.books.map((b) => {
          const act = (next: Act) => setLive({ id: b.id, act: next });
          const still = (
            <>
              <Head book={b} onAdd={() => act({ add: true })} onOpen={() => onOpen(b.id)} />
              {shortText(b.short, b.count) && <Short text={shortText(b.short, b.count)} onMake={() => act({ make: true })} />}
              <div className={GRID}>{b.questions.map(({ question, page: n }) => <QuestionLine key={question.id} q={question} language={b.language} page={n} onOpen={() => act({ open: question.id })} />)}</div>
            </>
          );
          return (
            <section key={b.id} className="grid gap-3" aria-label={b.title}>
              {live?.id === b.id ? (
                <WithBook key={b.id} id={b.id} account={account} waiting={<div className="grid gap-3 opacity-60" aria-busy="true">{still}</div>}>
                  {(book) => <LiveBook book={book} head={b} ids={b.questions.map((x) => x.question.id)} act={live.act} onOpen={() => onOpen(b.id)} onRecord={(line) => onRecord(b.id, line)}
                    onClosed={(changed) => { if (changed) setAgain((n) => n + 1); }} />}
                </WithBook>
              ) : still}
            </section>
          );
        })}
      </div>
      {got && <UIPagination page={page} pages={got.pages} disabled={loading} onPage={(n) => { setLive(null); setPage(n); window.scrollTo?.(0, 0); }} />}
    </div>
  );
}

const GRID = "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";

function Head({ book, onAdd, onOpen, children }: { book: QuestionBook; onAdd(): void; onOpen(): void; children?: ReactNode }) {
  const { t } = useT();
  const grade = useGrade();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Cover picture={book.picture} className="h-14 w-12" />
      <div className="min-w-0 flex-1">
        <h2 lang={book.language} className={`text-lg font-bold text-ink [overflow-wrap:anywhere] ${fontOf(book.language)}`}>{book.title}</h2>
        <p className="text-sm text-muted">{grade(book.band)} · {t("studio.questions", { count: book.count })} {children}</p>
      </div>
      <UIButton type="button" size="sm" variant="secondary" icon={<Plus aria-hidden="true" />} onClick={onAdd}>{t("studio.desk.add")}</UIButton>
      <UIButton type="button" size="sm" variant="secondary" onClick={onOpen}>{t("studio.desk.open")}</UIButton>
    </div>
  );
}

export function Short({ text, busy, onMake }: { text: string; busy?: boolean; onMake(): void }) {
  const { t } = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-indigo-50 p-3 text-sm font-semibold text-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-100">
      <span>{text}</span>
      <UIButton type="button" size="sm" variant="secondary" icon={<Sparkles aria-hidden="true" />} isLoading={busy} onClick={onMake}>{t("studio.desk.writeMissing")}</UIButton>
    </div>
  );
}

function LiveBook({ book, head, ids, act, onOpen, onRecord, onClosed }: {
  book: OpenBook; head: QuestionBook; ids: string[]; act: Act; onOpen(): void; onRecord(line: string): void; onClosed(changed: boolean): void;
}) {
  const maker = useQuestionMaker(book, libraryDefault());
  const shortText = useShortText();
  const { draft } = book;
  const [open, setOpen] = useState<string | null>("open" in act ? act.open : null);
  const [adding, setAdding] = useState("add" in act);
  const start = useRef(draft.questions);
  // Pressing something else in the same book arrives here as a new act.
  const did = useRef<Act | null>(null);
  useEffect(() => {
    if (did.current === act) return;
    did.current = act;
    if ("open" in act) setOpen(act.open);
    else if ("add" in act) setAdding(true);
    else void maker.makeMissing();
  }, [act]); // eslint-disable-line react-hooks/exhaustive-deps
  const latest = useRef(draft.questions);
  latest.current = draft.questions;
  const closed = useRef(onClosed);
  closed.current = onClosed;
  useEffect(() => () => closed.current(latest.current !== start.current), []);

  const had = new Set(start.current.map((q) => q.id));
  // The ones that were found, and any written since.
  const shown: Question[] = draft.questions.filter((q) => ids.includes(q.id) || !had.has(q.id));
  const short = shortOf(draft);
  return (
    <>
      <Head book={{ ...head, title: draft.title, count: draft.questions.length }} onAdd={() => setAdding(true)} onOpen={onOpen}><SaveState book={book} /></Head>
      {shortText(short, draft.questions.length) && <Short text={shortText(short, draft.questions.length)} busy={maker.making !== null} onMake={() => void maker.makeMissing()} />}
      <AddQuestion book={book} maker={maker} isOpen={adding} onClose={() => setAdding(false)} onAdded={setOpen} />
      <div className={GRID}><BookQuestions book={book} questions={shown} open={open} onOpen={setOpen} onRecord={(line) => void book.flush().then(() => onRecord(line))} /></div>
    </>
  );
}

/** How many of each kind a book still needs before it can be published. */
export function shortOf(draft: OpenBook["draft"]): Partial<Record<keyof QuestionCounts, number>> {
  const need = draft.questionCounts ?? BANDS[draft.band];
  return Object.fromEntries(PARTS.flatMap((p) => {
    const want = need[p] ?? 0;
    const have = draft.questions.filter((q) => q.kind === KIND[p]).length;
    return have < minimumQuestions(want) ? [[p, want - have]] : [];
  }));
}
