import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, BookOpen } from "lucide-react";
import { fetchDraft, fetchReports, type BookReport, type BookRow } from "../api";
import { BANDS, type Band, type Language } from "../data/passage";
import { Picture } from "../Picture";
import { gradeName } from "../../lib/grades";
import { useT } from "../../lib/i18n";
import { UIButton, UIFlashMessage, UISpinner, UIUndoToast } from "../../components/ui";
import { KHMER, type Draft } from "./questions/shared";
import { savesSettled, useOpenBook, type OpenBook } from "./useOpenBook";

/** Small parts every page of the Book Studio uses. */

export const fontOf = (language: Language) => (language === "km" ? KHMER : "");

export function useGrade() {
  const { t } = useT();
  return (band: string) => gradeName(t, BANDS[band as Band]?.grade ?? 1);
}

export function Cover({ picture, className = "" }: { picture?: string | null; className?: string }) {
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-xl bg-play-sky ${className}`} aria-hidden="true">
      {picture ? <Picture name={picture} className="p-1" whole /> : <BookOpen className="absolute inset-0 m-auto h-6 w-6 text-indigo-600" />}
    </span>
  );
}

export function Back({ label, onClick, disabled }: { label: string; onClick(): void; disabled?: boolean }) {
  return <UIButton type="button" variant="ghost" size="sm" disabled={disabled} icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />} onClick={onClick}>{label}</UIButton>;
}

/* ---- what just happened, with Undo: it outlives the page it was said on */

type Notify = (message: string, undo?: () => unknown) => void;
const Said = createContext<Notify>(() => undefined);
export const useNotify = () => useContext(Said);

export function NotifyProvider({ children }: { children: ReactNode }) {
  const { t } = useT();
  const [said, setSaid] = useState<{ message: string; undo?: () => unknown } | null>(null);
  const notify = useCallback<Notify>((message, undo) => setSaid({ message, undo }), []);
  return (
    <Said.Provider value={notify}>
      {children}
      {said && <UIUndoToast message={said.message} actionLabel={t("studio.desk.undo")} onDone={() => setSaid(null)}
        onAction={said.undo ? () => { const undo = said.undo!; setSaid(null); void undo(); } : undefined} />}
    </Said.Provider>
  );
}

/* ---- a book, opened */

interface Opened { row: BookRow & { draft: Draft }; reports: BookReport[] }

/** Loads a whole book and hands it over, saving itself. Mount it with the book's id as its key. */
export function WithBook({ id, account, waiting, children }: {
  id: string; account?: string;
  /** Shown while it loads, in place of a spinner. */
  waiting?: ReactNode;
  children(book: OpenBook, reports: BookReport[], row: BookRow): ReactNode;
}) {
  const { t } = useT();
  const [got, setGot] = useState<Opened | null>(null);
  const [problem, setProblem] = useState("");
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setProblem("");
    void (async () => {
      try {
        await savesSettled();
        const [row, reports] = await Promise.all([fetchDraft(id), fetchReports(id).catch(() => [] as BookReport[])]);
        if (!live) return;
        if (!row.draft) throw new Error(t("studio.error.unknown"));
        setGot({ row: row as Opened["row"], reports });
      } catch (e) {
        if (live) setProblem(e instanceof Error ? e.message : t("studio.error.unknown"));
      }
    })();
    return () => { live = false; };
  }, [id, tries]); // eslint-disable-line react-hooks/exhaustive-deps
  if (problem) return (
    <div className="grid justify-items-start gap-3 py-6">
      <UIFlashMessage type="error" message={problem} />
      <UIButton type="button" variant="secondary" onClick={() => setTries((n) => n + 1)}>{t("studio.tryAgain")}</UIButton>
    </div>
  );
  if (!got) return <>{waiting ?? <div className="grid place-items-center py-20"><UISpinner /></div>}</>;
  return <Opened got={got} account={account}>{children}</Opened>;
}

function Opened({ got, account, children }: { got: Opened; account?: string; children(book: OpenBook, reports: BookReport[], row: BookRow): ReactNode }) {
  const book = useOpenBook(got.row, account);
  return <>{children(book, got.reports, got.row)}</>;
}

/** Whether the work is safe, in a word. A refused save says why and what to do. */
/** How many, in a bubble of its own: "Grade 1 18" would read as grade 118. */
export const Count = ({ n }: { n: number }) => <span className="ml-1 rounded-full bg-current/15 px-1.5 py-0.5 text-xs leading-none tabular-nums"><span className="text-current">{n.toLocaleString()}</span></span>;

export function SaveState({ book }: { book: OpenBook }) {
  const { t } = useT();
  const bad = book.state === "failed" || book.state === "conflict";
  return (
    <span role="status" className={`text-sm ${bad ? "font-semibold text-rose-700 dark:text-rose-300" : "text-muted"}`}>
      {t(`studio.desk.save.${book.state}`)}
      {book.state === "failed" && <UIButton type="button" size="sm" variant="ghost" className="ml-2" onClick={() => void book.flush()}>{t("studio.tryAgain")}</UIButton>}
    </span>
  );
}

/** Keys that work anywhere on the page except while writing, or under an open window. */
export function useKeys(onKey: (e: KeyboardEvent) => void, on = true) {
  const fn = useRef(onKey);
  fn.current = onKey;
  useEffect(() => {
    if (!on) return;
    const listen = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if ((e.target as Element | null)?.closest?.("input,textarea,select,summary,[role=tab]") || document.querySelector('[aria-modal="true"]')) return;
      fn.current(e);
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, [on]);
}
