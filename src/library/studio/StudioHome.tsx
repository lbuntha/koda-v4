import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, CircleHelp, Languages, Mic, Plus, RefreshCw, Rocket, Trash2, X } from "lucide-react";
import {
  changeMany, deleteBook, fetchStudioBooks, fetchStudioJobs,
  type BandCount, type BookSummary, type OneResult, type StudioJobs, type StudioMeta, type StudioPage, type StudioQuery, type StudioStatus, type Waiting,
} from "../api";
import { LEVELS, type Band } from "../data/passage";
import { isAgeRange } from "../../lib/ages";
import { UIAgePicker, UIBadge, UIButton, UIDialog, UIFlashMessage, UIFloatingBar, UIModal, UIPageHeader, UIPagination, UISearchInput, UISelect, UISpinner, UITabs, UIInput } from "../../components/ui";
import { themeSystem } from "../../lib/themeSystem";
import { usePermissions } from "../../lib/sync";
import { currentLanguage, useT } from "../../lib/i18n";
import { Count, Cover, fontOf, useGrade, useNotify } from "./desk";
import { savesSettled } from "./useOpenBook";

/**
 * The Book Studio's first page: the four jobs with what waits in each, then
 * every book. Search, filters, sort and paging run on the server, so the page
 * stays quick with thousands of books and never downloads a story to list it.
 *
 * The view is remembered on this device; the search box is not, so nobody is
 * puzzled by a filter they cannot see.
 */

const VIEW_KEY = "koda_library_studio_view_v1";
const PAGE_SIZE = 24;
const FILTERS = ["all", "published", "draft", "changed", "bare", "silent", "short", "fix", "reported"] as const satisfies ReadonlyArray<"all" | StudioStatus>;
/** Filters only reached from a card above: shown while they are on. */
type Filter = "all" | StudioStatus;
interface View { tab: Filter; language: string; band: string; category: string; sort: string }

const PLAIN: View = { tab: "all", language: "", band: "", category: "", sort: "updated" };
function readView(): View {
  try {
    return { ...PLAIN, ...(JSON.parse(localStorage.getItem(VIEW_KEY) ?? "null") as Partial<View> | null) };
  } catch {
    return PLAIN;
  }
}

/** Every book of a list, a hundred at a time. */
export async function allBooks(query: StudioQuery): Promise<BookSummary[]> {
  const books: BookSummary[] = [];
  for (let page = 1; ; page++) {
    const got = await fetchStudioBooks({ ...query, page, pageSize: 100 });
    books.push(...got.books);
    if (page >= got.pages || !got.books.length) return books;
  }
}

/** Publishes books together and says what happened to each. Undo takes back the ones that were not live before. */
export function usePublish() {
  const { t } = useT();
  const notify = useNotify();
  return async (books: ReadonlyArray<{ id: string; title: string; live?: boolean }>, done?: () => void) => {
    let results: OneResult[];
    try {
      results = await changeMany(books.map((b) => b.id), { do: "publish" });
    } catch (e) {
      notify(e instanceof Error ? e.message : t("studio.error.generic"));
      return;
    }
    const ok = new Set(results.filter((r) => r.ok).map((r) => r.id));
    const left = results.filter((r) => !r.ok && r.code !== "already_live");
    const name = (r: OneResult) => books.find((b) => b.id === r.id)?.title ?? r.id;
    const fresh = books.filter((b) => ok.has(b.id));
    notify(
      [ok.size ? t("studio.desk.nowLive", { count: ok.size }) : left.length ? "" : t("studio.desk.nothingToPublish"), left.length ? `${t("studio.desk.leftAsWere", { count: left.length })} ${name(left[0])}: ${left[0].reason ?? ""}` : ""].filter(Boolean).join(" "),
      // Edits that went out over a live book cannot be called back, so that is not offered.
      fresh.length && fresh.every((b) => !b.live) ? async () => { await changeMany(fresh.map((b) => b.id), { do: "unpublish" }).catch((e) => notify(e instanceof Error ? e.message : t("studio.error.generic"))); done?.(); } : undefined,
    );
    done?.();
  };
}

export function StudioHome({ meta, tabs, onOpen, onNew, onReview, onRecord, onQuestions, onWords }: {
  meta: StudioMeta | null; tabs?: ReactNode;
  onOpen(id: string): void; onNew(): void; onReview(band: string): Promise<void>; onRecord(band: string): Promise<void>; onQuestions(short: boolean): void; onWords(band: string): void;
}) {
  const { t } = useT();
  const grade = useGrade();
  const notify = useNotify();
  const publish = usePublish();
  const seesAll = usePermissions().can("content:all");
  const [jobs, setJobs] = useState<StudioJobs | null>(null);
  const [view, setViewState] = useState(readView);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [got, setGot] = useState<StudioPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState("");
  const [again, setAgain] = useState(0);
  const [picked, setPicked] = useState<ReadonlyMap<string, BookSummary>>(new Map());
  const [busy, setBusy] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [shelving, setShelving] = useState(false);

  const setView = (patch: Partial<View>) => {
    const next = { ...view, ...patch };
    setViewState(next);
    setPage(1);
    setPicked(new Map());
    try { localStorage.setItem(VIEW_KEY, JSON.stringify(next)); } catch { /* remembering is a convenience */ }
  };
  const query: StudioQuery = { q: q.trim(), status: view.tab === "all" ? "" : view.tab, language: view.language, band: view.band, category: view.category, sort: view.sort };
  const reload = () => { setPicked(new Map()); setAgain((n) => n + 1); };

  useEffect(() => {
    let live = true;
    void savesSettled().then(fetchStudioJobs).then((j) => { if (live) setJobs(j); }).catch(() => undefined);
    return () => { live = false; };
  }, [again]);
  useEffect(() => {
    const stop = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        await savesSettled();
        const next = await fetchStudioBooks({ ...query, page, pageSize: PAGE_SIZE }, stop.signal);
        if (stop.signal.aborted) return;
        setProblem("");
        setGot(next);
        // The last book on the last page was deleted.
        if (next.total > 0 && page > next.pages) setPage(next.pages);
      } catch (e) {
        if (!stop.signal.aborted) setProblem(e instanceof Error ? e.message : t("studio.error.load"));
      } finally {
        if (!stop.signal.aborted) setLoading(false);
      }
    }, q ? 300 : 0);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [q, page, view, again]); // eslint-disable-line react-hooks/exhaustive-deps

  const during = async (what: string, work: () => Promise<unknown>) => {
    setBusy(what);
    try { await work(); } catch (e) { setProblem(e instanceof Error ? e.message : t("studio.error.generic")); } finally { setBusy(""); }
  };
  const toggle = (b: BookSummary) => setPicked((now) => { const next = new Map(now); if (!next.delete(b.id)) next.set(b.id, b); return next; });
  const chosen = [...picked.values()];
  const takeOff = async () => {
    const live = chosen.filter((b) => b.status === "published");
    if (!live.length) return notify(t("studio.desk.noneLive"));
    const ok = (await changeMany(live.map((b) => b.id), { do: "unpublish" })).filter((r) => r.ok).map((r) => r.id);
    // Putting back a book with newer edits would send those out too.
    notify(t("studio.desk.offShelf", { count: ok.length }), live.some((b) => b.changed) ? undefined : async () => { await changeMany(ok, { do: "publish" }); reload(); });
    reload();
  };
  const remove = async () => {
    const bad: string[] = [];
    for (const b of chosen) try { await deleteBook(b.id); } catch { bad.push(b.title); }
    notify(bad.length ? t("studio.deleteFailed", { count: bad.length, titles: bad.join(", ") }) : t("studio.deleted", { count: chosen.length }));
    reload();
  };

  const stats = got?.stats;
  const facets = got?.facets;
  const filtered = Boolean(q.trim() || view.language || view.band || view.category || view.tab !== "all");
  const clear = () => { setQ(""); setView({ ...PLAIN, sort: view.sort }); };
  const shelves = [...new Set([...(meta?.categories ?? []), ...(facets?.categories ?? []).map((c) => c.value)])].filter(Boolean);
  const languages = facets?.languages ?? [];
  const languageName = (code: string) => new Intl.DisplayNames(currentLanguage(), { type: "language" }).of(code) ?? code;

  return (
    <div className="grid gap-7">
      <UIPageHeader title={t("nav.library-studio")} subtitle={jobs ? t("studio.desk.homeCount", { books: t("library.books", { count: jobs.total }), live: jobs.live }) : t("studio.subtitle")}
        action={<UIButton type="button" icon={<Plus aria-hidden="true" />} onClick={onNew}>{t("studio.newBook")}</UIButton>} />
      {tabs}
      {!jobs && !problem && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-surface-muted" />)}</div>}
      {jobs && jobs.total > 0 && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Job icon={<BookOpen />} title={t("studio.desk.review")} text={jobs.review.length ? t("studio.desk.toReadCount", { count: sum(jobs.review) }) : t("studio.desk.allRead")}>
            <Grades bands={jobs.review} busy={busy} what="review" onPick={(band) => void during(`review${band}`, () => onReview(band))} />
          </Job>
          <Job icon={<Mic />} title={t("studio.desk.record")} text={jobs.record.lines ? t("studio.desk.toRecordCount", { lines: jobs.record.lines.toLocaleString(currentLanguage()), books: jobs.record.books, live: jobs.record.live }) : t("studio.desk.allBooksAloud")}>
            <Grades bands={jobs.record.bands} busy={busy} what="record" onPick={(band) => void during(`record${band}`, () => onRecord(band))} />
          </Job>
          <Job icon={<CircleHelp />} title={t("studio.desk.questions")} text={`${t("studio.questions", { count: jobs.questions.total })}. ${jobs.questions.short ? t("studio.desk.booksNeedSome", { count: jobs.questions.short }) : t("studio.desk.allHaveEnough")}`}>
            <UIButton type="button" size="sm" onClick={() => onQuestions(false)}>{t("studio.desk.openQuestions")}</UIButton>
            {jobs.questions.short > 0 && <UIButton type="button" size="sm" variant="secondary" onClick={() => onQuestions(true)}>{t("studio.desk.addMissing")}</UIButton>}
          </Job>
          <Job icon={<Languages />} title={t("studio.desk.words")} text={jobs.words.need ? t("studio.desk.wordsNeed", { count: jobs.words.need }) : t("studio.desk.everyWordDone")}>
            {jobs.words.need ? <Grades bands={jobs.words.bands} busy={busy} what="words" onPick={onWords} /> : <UIButton type="button" size="sm" variant="secondary" onClick={() => onWords("")}>{t("studio.desk.open")}</UIButton>}
          </Job>
        </div>
      )}
      {jobs && (jobs.waiting.right.count > 0 || jobs.waiting.work.count > 0 || jobs.waiting.changed.count > 0) && (
        <section className="grid gap-3">
          <h2 className={themeSystem.typography("h2")}>{t("studio.desk.alsoWaiting")}</h2>
          <Wait waiting={jobs.waiting.right} title={t("studio.desk.waitRight", { count: jobs.waiting.right.count })} text={t("studio.desk.waitRightNote")}>
            {jobs.waiting.right.ready > 0 && <UIButton type="button" size="sm" icon={<Rocket aria-hidden="true" />} isLoading={busy === "right"} disabled={busy !== ""} onClick={() => void during("right", () => publish(jobs.waiting.right.books.filter((b) => b.ready), reload))}>{t("studio.desk.publishBooks", { count: jobs.waiting.right.ready })}</UIButton>}
          </Wait>
          <Wait waiting={jobs.waiting.work} title={t("studio.desk.waitWork", { count: jobs.waiting.work.count })} text={jobs.waiting.work.books.slice(0, 3).map((b) => b.title).join(", ")}>
            <UIButton type="button" size="sm" variant="secondary" onClick={() => onOpen(jobs.waiting.work.books[0].id)}>{t("studio.desk.fixFirst")}</UIButton>
          </Wait>
          <Wait waiting={jobs.waiting.changed} title={t("studio.desk.waitChanged", { count: jobs.waiting.changed.count })} text={t("studio.desk.waitChangedNote", { ready: jobs.waiting.changed.ready, blocked: jobs.waiting.changed.count - jobs.waiting.changed.ready })}>
            <UIButton type="button" size="sm" variant="secondary" onClick={() => { setQ(""); setView({ ...PLAIN, sort: view.sort, tab: "changed" }); }}>{t("studio.desk.seeThem")}</UIButton>
          </Wait>
        </section>
      )}

      <section className="grid gap-3" aria-label={t("studio.desk.allBooks")}>
        <h2 className={themeSystem.typography("h2")}>{t("studio.desk.allBooks")}</h2>
        <div className="flex flex-col gap-2 lg:flex-row">
          <UISearchInput className="flex-1" label={t("library.search")} placeholder={t("studio.desk.searchHint")} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); setPicked(new Map()); }} />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Select label={t("studio.col.language")} value={view.language} onChange={(language) => setView({ language })} options={[["", t("studio.allLanguages")], ...languages.map((f): [string, string] => [f.value, languageName(f.value)])]} />
            <Select label={t("studio.col.shelf")} value={view.category} onChange={(category) => setView({ category })} options={[["", t("studio.allShelves")], ...shelves.map((s): [string, string] => [s, s])]} />
            <Select label={t("studio.sortLabel")} value={view.sort} onChange={(sort) => setView({ sort })} options={(meta?.sorts ?? [view.sort]).map((s) => [s, t(`studio.sort.${s}`)])} />
            <UIButton type="button" variant="ghost" size="icon" icon={<RefreshCw aria-hidden="true" />} isLoading={loading && !!got} aria-label={t("studio.refresh")} onClick={reload} />
          </div>
        </div>
        <UITabs label={t("studio.desk.grade")} value={view.band || "all"} onChange={(b) => setView({ band: b === "all" ? "" : b })}
          items={[{ id: "all", label: t("studio.desk.allGrades") }, ...LEVELS.filter((b) => view.band === b || facets?.bands.some((f) => f.value === b)).map((b) => ({ id: b as string, label: grade(b), count: facets?.bands.find((f) => f.value === b)?.count }))]} />
        <div className="flex flex-wrap gap-2">
          {[...new Set<Filter>([...FILTERS, view.tab])].filter((f) => f === "all" || f === view.tab || (stats?.[f] ?? 0) > 0).map((f) => (
            <UIButton key={f} type="button" size="sm" variant={view.tab === f ? "primary" : "secondary"} aria-pressed={view.tab === f} onClick={() => setView({ tab: f })}>{t(`studio.desk.filter.${f}`)} {stats?.[f] !== undefined && <Count n={stats[f]!} />}</UIButton>
          ))}
        </div>
        {problem && <div className="flex flex-wrap items-center gap-3"><UIFlashMessage type="error" message={problem} /><UIButton type="button" size="sm" variant="secondary" onClick={reload}>{t("studio.tryAgain")}</UIButton></div>}
        {!got && loading && <div className="grid place-items-center py-16"><UISpinner /></div>}
        {got && !got.books.length && !loading && (
          <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed border-line p-10 text-center">
            <b className="text-ink">{t(filtered ? "studio.noMatch.title" : "studio.empty.title")}</b>
            {filtered ? <UIButton type="button" variant="secondary" icon={<X aria-hidden="true" />} onClick={clear}>{t("studio.clearFilters")}</UIButton> : <UIButton type="button" onClick={onNew}>{t("studio.empty.write")}</UIButton>}
          </div>
        )}
        <ul className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 ${loading && got ? "opacity-60" : ""}`}>
          {got?.books.map((b) => (
            <li key={b.id} className={`relative flex flex-col rounded-2xl border-2 bg-surface transition-colors ${picked.has(b.id) ? "border-indigo-600" : "border-line hover:border-indigo-400"}`}>
              <button type="button" onClick={() => onOpen(b.id)} className="flex flex-1 flex-col items-start gap-1 p-2.5 text-left">
                <Cover picture={b.picture} className="mb-1 aspect-[4/3] w-full" />
                <b lang={b.language} className={`text-ink [overflow-wrap:anywhere] ${fontOf(b.language)}`}>{b.title}</b>
                <span className="text-sm text-muted">{[grade(b.band), b.category].filter(Boolean).join(" · ")}</span>
                <Standing b={b} />
                <More b={b} filter={view.tab} q={q} />
                {seesAll && b.ownerName && <span className="max-w-full truncate text-xs text-muted">{t("studio.byOwner", { name: b.ownerName })}</span>}
              </button>
              <label className="absolute right-1 top-1 grid h-11 w-11 cursor-pointer place-items-center">
                <input type="checkbox" className="h-5 w-5 accent-indigo-600" checked={picked.has(b.id)} onChange={() => toggle(b)} aria-label={t("studio.selectBook", { title: b.title })} />
              </label>
            </li>
          ))}
        </ul>
        {got && <UIPagination page={page} pages={got.pages} disabled={loading} onPage={setPage} />}
      </section>

      {chosen.length > 0 && (
        <UIFloatingBar label={t("studio.desk.selectedBooks")}>
          <span>{t("studio.selectedCount", { count: chosen.length })}</span>
          <UIButton type="button" size="sm" isLoading={busy === "publish"} disabled={busy !== ""} onClick={() => void during("publish", () => publish(chosen.map((b) => ({ ...b, live: b.status === "published" })), reload))}>{t("studio.desk.publish")}</UIButton>
          <UIButton type="button" size="sm" variant="secondary" disabled={busy !== ""} onClick={() => setShelving(true)}>{t("studio.desk.shelfAndAges")}</UIButton>
          <UIButton type="button" size="sm" variant="secondary" isLoading={busy === "off"} disabled={busy !== ""} onClick={() => void during("off", takeOff)}>{t("studio.desk.takeOff")}</UIButton>
          <UIButton type="button" size="sm" variant="ghost" className="!text-rose-700 dark:!text-rose-300" icon={<Trash2 aria-hidden="true" />} isLoading={busy === "delete"} disabled={busy !== ""} onClick={() => setDeleting(true)}>{t("studio.publish.delete")}</UIButton>
          {got && chosen.length < got.total && <UIButton type="button" size="sm" variant="ghost" isLoading={busy === "all"} disabled={busy !== ""} onClick={() => void during("all", async () => setPicked(new Map((await allBooks(query)).map((b) => [b.id, b]))))}>{t("studio.desk.selectAll", { count: got.total })}</UIButton>}
          <UIButton type="button" size="sm" variant="ghost" onClick={() => setPicked(new Map())}>{t("common.cancel")}</UIButton>
        </UIFloatingBar>
      )}
      {shelving && <ShelfAndAges count={chosen.length} shelves={shelves} onClose={() => setShelving(false)} onSave={async (change) => {
        const results = await changeMany(chosen.map((b) => b.id), { do: "shelf", ...change });
        const bad = results.filter((r) => !r.ok);
        setShelving(false);
        notify(`${t("studio.desk.savedIn", { count: results.length - bad.length })}${bad.length ? ` ${t("studio.desk.leftAsWere", { count: bad.length })}` : ""}`);
        reload();
      }} />}
      <UIDialog isOpen={deleting} onClose={() => setDeleting(false)} variant="danger" title={t("studio.confirmDelete.title", { count: chosen.length })}
        description={chosen.length === 1 ? t("studio.confirmDelete.one", { title: chosen[0].title }) : t("studio.confirmDelete.many", { count: chosen.length })}
        confirmText={t("studio.publish.delete")} onConfirm={() => void during("delete", remove)} />
    </div>
  );
}

const sum = (bands: readonly BandCount[]) => bands.reduce((a, b) => a + b.count, 0);

function Job({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={themeSystem.card("default", "flex flex-col gap-2 p-4")}>
      <span className="text-indigo-600 dark:text-indigo-300 [&>svg]:h-6 [&>svg]:w-6" aria-hidden="true">{icon}</span>
      <h2 className="text-xl font-bold text-ink">{title}</h2>
      <p className="flex-1 text-sm text-muted">{text}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

function Grades({ bands, busy, what, onPick }: { bands: readonly BandCount[]; busy: string; what: string; onPick(band: Band): void }) {
  const grade = useGrade();
  return <>{bands.map((b, i) => <UIButton key={b.band} type="button" size="sm" variant={i ? "secondary" : "primary"} isLoading={busy === what + b.band} disabled={busy !== ""} onClick={() => onPick(b.band)}>{grade(b.band)} <Count n={b.count} /></UIButton>)}</>;
}

function Wait({ waiting, title, text, children }: { waiting: Waiting; title: string; text: string; children: ReactNode }) {
  if (!waiting.count) return null;
  return (
    <div className={themeSystem.card("default", "flex flex-wrap items-center gap-3 p-3")}>
      <span className="hidden -space-x-3 sm:flex" aria-hidden="true">{waiting.books.slice(0, 4).map((b) => <Cover key={b.id} picture={b.picture} className="h-14 w-12 border-2 border-surface" />)}</span>
      <div className="min-w-40 flex-1"><b className="text-ink">{title}</b><p className="text-sm text-muted">{text}</p></div>
      {children}
    </div>
  );
}

/** Where a book stands with the children, in a word. */
function Standing({ b }: { b: BookSummary }) {
  const { t } = useT();
  if (b.reports > 0) return <UIBadge variant="danger">{t("studio.reports", { count: b.reports })}</UIBadge>;
  if (b.status === "published") return b.changed ? <UIBadge variant="primary">{t("studio.desk.filter.changed")}</UIBadge> : <UIBadge variant="success">{t("studio.desk.live")}</UIBadge>;
  if (b.review === "right") return <UIBadge variant="success">{t("studio.desk.filter.right")}</UIBadge>;
  if (b.review === "work") return <UIBadge variant="neutral">{t("studio.desk.needsWork")}</UIBadge>;
  return b.stops?.length ? <UIBadge variant="neutral">{t("studio.desk.filter.fix")}</UIBadge> : <UIBadge variant="primary">{t("studio.desk.filter.read")}</UIBadge>;
}

/** The one fact the filter or the search is about. */
function More({ b, filter, q }: { b: BookSummary; filter: Filter; q: string }) {
  const { t } = useT();
  const text = filter === "bare" ? t("studio.desk.pagesBare", { count: b.bare ?? 0 })
    : filter === "silent" ? t("studio.desk.linesLeft", { count: b.silent ?? 0, total: b.lines ?? 0 })
    : q.trim() && !b.title.toLowerCase().includes(q.trim().toLowerCase()) ? t("studio.desk.inStoryFound") : "";
  return text ? <span className="text-sm text-indigo-700 dark:text-indigo-300">{text}</span> : null;
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: Array<[string, string]>; onChange(v: string): void }) {
  // A remembered choice no book has any more stays visible, so it can be changed.
  const shown = value && !options.some(([v]) => v === value) ? [...options, [value, value] as [string, string]] : options;
  return <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={themeSystem.field("lg", "sm:w-auto sm:max-w-44")}>{shown.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
}

const KEEP = "__keep__";
const NEW = "__new__";
function ShelfAndAges({ count, shelves, onClose, onSave }: { count: number; shelves: readonly string[]; onClose(): void; onSave(change: { category?: string; ages?: readonly number[] }): Promise<void> }) {
  const { t } = useT();
  const [shelf, setShelf] = useState(KEEP);
  const [name, setName] = useState("");
  const [ages, setAges] = useState<readonly [number, number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const category = shelf === KEEP ? undefined : shelf === NEW ? name.trim() || undefined : shelf;
  return (
    <UIModal isOpen onClose={onClose} title={t("studio.desk.changeBooks", { count })} tone="plain"
      footer={<><UIButton type="button" variant="secondary" onClick={onClose}>{t("common.cancel")}</UIButton><UIButton type="button" isLoading={busy} disabled={busy || (category === undefined && !isAgeRange(ages))} onClick={async () => {
        setBusy(true);
        try { await onSave({ category, ages: ages ?? undefined }); } catch (e) { setProblem(e instanceof Error ? e.message : t("studio.error.generic")); setBusy(false); }
      }}>{t("studio.desk.saveWord")}</UIButton></>}>
      <div className="grid gap-4">
        <label className="grid gap-1 text-sm font-semibold text-ink">{t("studio.col.shelf")}
          <UISelect value={shelf} onChange={(e) => setShelf(e.target.value)}>
            <option value={KEEP}>{t("studio.desk.keepAsIs")}</option>
            {shelves.map((s) => <option key={s} value={s}>{s}</option>)}
            <option value={NEW}>{t("studio.field.newShelf")}</option>
          </UISelect></label>
        {shelf === NEW && <UIInput autoFocus maxLength={40} aria-label={t("studio.field.newShelfName")} placeholder={t("studio.field.newShelfName")} value={name} onChange={(e) => setName(e.target.value)} />}
        <div className="grid gap-1"><p className="text-sm text-muted">{t("studio.desk.agesKeep")}</p><UIAgePicker value={ages} onChange={(a) => setAges(a as readonly [number, number])} /></div>
        {problem && <UIFlashMessage type="error" message={problem} />}
      </div>
    </UIModal>
  );
}
