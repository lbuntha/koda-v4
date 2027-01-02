/**
 * The Studio's first page: the sets that wait for someone, each with its one
 * next step, then every set to search and open.
 */

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AlertCircle, Check, Flag, ListPlus, Plus, Rocket } from "lucide-react";
import { UIBadge, UIButton, UIFlashMessage, UIPageHeader, UIPagination, UISearchInput, UITabs } from "../../components/ui";
import { Picture } from "../../library/Picture";
import { useT } from "../../lib/i18n";
import { usePermissions } from "../../lib/sync";
import { themeSystem } from "../../lib/themeSystem";
import type { PendingCollection, Report, StudioCollection } from "../data/api";
import { approveCollection, fetchReports, fetchReviewQueue, fetchStudioCollections, rejectCollection, resolveReport } from "../data/api";
import type { TraceKind } from "../geometry/types";
import { hasArt } from "../geometry/types";
import { ItemThumb } from "../player/Thumb";
import { TraceDrafts, type TraceDraft } from "./drafts";
import { useIssues } from "./issues";
import { ItemsList } from "./ItemsList";
import { matches, pageOf, usage } from "./listView";
import { NewSet } from "./NewSet";
import { isChanged, nameOf, nextStep, setKind, standingOf, type NextStep, type SetKind } from "./standing";
import { Section, inputCls } from "./ui";

const PER_PAGE = 12;
export type HomeTab = "all" | SetKind | "loose";
export interface SetRef { id: string; title: string; itemIds: string[] }

/** What an item of this set is called: a letter, or a picture. */
export const wordFor = (kind: SetKind) => (kind === "writing" ? "letters" : "pictures");

/** "Look at 14 letters" — the same words wherever a set's next step is offered. */
export function useStepText() {
  const { t } = useT();
  return (step: NextStep, kind: SetKind, review = false) => {
    const what = wordFor(kind);
    if (step.do === "publish") return review ? t("traceStudio.review.send") : t("traceStudio.col.publish");
    return "count" in step ? t(`traceStudio.next.${step.do}.${what}`, { count: step.count }) : t(`traceStudio.next.${step.do}`);
  };
}

/** Where a set stands with the children, in one word. */
export function SetStatus({ c, changed }: { c: StudioCollection; changed: boolean }) {
  const { t } = useT();
  if (c.reviewState === "pending") return <UIBadge variant="primary">{t("traceStudio.review.waiting")}</UIBadge>;
  if (c.reviewState === "rejected") return <UIBadge variant="danger">{t("traceStudio.review.sentBack")}</UIBadge>;
  if (c.publishedRev === null) return <UIBadge variant="neutral">{t("traceStudio.col.draft")}</UIBadge>;
  return changed ? <UIBadge variant="primary">{t("traceStudio.set.changed")}</UIBadge> : <UIBadge variant="success">{t("traceStudio.set.live")}</UIBadge>;
}

/** The set's own picture, or its cover item drawn. */
export function SetCover({ c, drafts }: { c: StudioCollection; drafts: readonly TraceDraft[] }) {
  const cover = drafts.find((d) => d.item.id === c.cover) ?? drafts[0];
  return (
    <span className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
      {c.picture ? <Picture name={c.picture} cover fill /> : cover && hasArt(cover.item) ? <ItemThumb item={cover.item} className={`h-16 w-16 ${cover.item.activity === "color" ? "rounded-xl bg-white" : ""}`} /> : <ListPlus className="h-7 w-7 text-muted" aria-hidden="true" />}
    </span>
  );
}

export function StudioHome({ tab, onTab, kinds, onOpen, onStep, onOpenItem, onNewItem }: {
  tab: HomeTab;
  onTab(t: HomeTab): void;
  kinds: readonly TraceKind[];
  onOpen(id: string): void;
  onStep(c: SetRef, step: NextStep): void;
  onOpenItem(itemId: string, set: SetRef | null): void;
  onNewItem(): void;
}) {
  const { t } = useT();
  const say = useStepText();
  const version = useSyncExternalStore(TraceDrafts.subscribe, TraceDrafts.version);
  const [rows, setRows] = useState<StudioCollection[] | null>(null);
  const [error, setError] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [queue, setQueue] = useState<PendingCollection[]>([]);
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const { can } = usePermissions();
  // An operator (content:all) publishes directly; a Content creator goes through review.
  const isAdmin = can("content:all");

  const load = () => fetchStudioCollections().then((cs) => { setRows(cs); setError(false); }).catch(() => setError(true));
  useEffect(() => {
    void load();
    fetchReports().then(setReports).catch(() => {});
    if (isAdmin) fetchReviewQueue().then(setQueue).catch(() => {});
  }, [isAdmin]);
  useEffect(() => setPage(1), [q, tab]);

  const all = useMemo(() => TraceDrafts.list(), [version]); // eslint-disable-line react-hooks/exhaustive-deps
  const sets = useMemo(() => {
    const byId = new Map(all.map((d) => [d.item.id, d]));
    return (rows ?? []).map((c) => {
      const drafts = c.itemIds.flatMap((id) => byId.get(id) ?? []);
      return { c, drafts, kind: setKind(drafts.map((d) => d.item)), changed: isChanged(c, drafts) };
    });
  }, [rows, all]);
  // Only sets someone still works on are checked: a live set nobody touched has nothing to say.
  const open = useMemo(() => sets.filter((s) => s.c.publishedRev === null || s.changed).flatMap((s) => s.drafts), [sets]);
  const issuesOf = useIssues(open);
  const waiting = sets.flatMap((s) => {
    const step = nextStep(s.c, s.drafts, (d) => standingOf(d, issuesOf(d)));
    return step ? [{ ...s, step }] : [];
  });
  const used = useMemo(() => (rows ? usage(rows) : null), [rows]);
  const loose = used ? all.filter((d) => !used.has(d.item.id)).length : 0;
  const at = tab === "loose" && !loose ? "all" : tab;

  const hits = (drafts: readonly TraceDraft[]) => (q.trim() ? drafts.filter((d) => matches(d.item.title, q)) : []);
  const shown = sets.filter((s) => (at === "all" || s.kind === at) && (matches(s.c.title, q) || hits(s.drafts).length > 0));
  const view = pageOf(shown, page, PER_PAGE);
  const ref = (c: StudioCollection): SetRef => ({ id: c.id, title: c.title, itemIds: c.itemIds });
  const sync = TraceDrafts.syncState();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-10">
      <UIPageHeader
        title={t("traceStudio.title")}
        subtitle={rows ? t("traceStudio.home.count", { sets: t("traceStudio.col.total", { count: rows.length }), items: t("traceStudio.next.items", { count: all.length }) }) : t("traceStudio.subtitle")}
        action={<UIButton icon={<Plus className="h-4 w-4" />} disabled={!rows} onClick={() => setCreating(true)}>{t("traceStudio.col.new")}</UIButton>}
      />
      {sync === "offline" && <p role="status" className="flex items-center gap-2 text-sm font-semibold text-rose-700 dark:text-rose-300"><AlertCircle className="h-4 w-4" aria-hidden="true" />{t("traceStudio.sync.offline")}</p>}
      {error && <UIFlashMessage type="error" message={t("traceStudio.col.offline")} />}
      {!rows && !error && <div className="h-64 animate-pulse rounded-2xl bg-surface-muted" role="status" aria-label={t("traceStudio.col.loading")} />}

      {queue.length > 0 && <ReviewQueue queue={queue} onDone={(id) => { setQueue((x) => x.filter((c) => c.id !== id)); void load(); }} />}
      {reports.length > 0 && (
        <Section title={t("traceStudio.reports.title", { count: reports.length })} aside={<Flag className="h-4 w-4 text-rose-600" />}>
          <ul className="flex flex-col divide-y divide-line">
            {reports.map((r) => {
              const item = TraceDrafts.get(r.itemId)?.item;
              const where = rows?.find((c) => c.id === r.collectionId);
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="flex h-10 w-10 items-center justify-center text-indigo-700 dark:text-indigo-300">
                    {item && hasArt(item) ? <ItemThumb item={item} className="h-10 w-10" /> : <span className="text-xl font-bold">{item?.title ?? "?"}</span>}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-semibold text-ink">
                      {item?.title ?? r.itemId}
                      {where && <span className="font-normal text-muted"> · {where.title}</span>}
                    </span>
                    <span className="text-sm text-rose-700 dark:text-rose-300">
                      {t(`trace.report.reason.${r.reason}`)}
                      {r.note && <span className="text-muted"> — “{r.note}”</span>}
                    </span>
                  </div>
                  <span className="text-xs text-muted">{new Date(r.createdAt).toLocaleDateString()}</span>
                  {item && (
                    <UIButton size="sm" variant="secondary" onClick={() => onOpenItem(r.itemId, where ? ref(where) : null)}>
                      {t("traceStudio.reports.open")}
                    </UIButton>
                  )}
                  <UIButton
                    size="sm"
                    icon={<Check className="h-4 w-4" />}
                    onClick={async () => {
                      await resolveReport(r.id);
                      setReports((all) => all.filter((x) => x.id !== r.id));
                    }}
                  >
                    {t("traceStudio.reports.resolve")}
                  </UIButton>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {waiting.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="trace-waiting">
          <h2 id="trace-waiting" className="text-lg font-bold text-ink">{t("traceStudio.home.waiting")}</h2>
          <ul className="flex flex-col gap-2.5">
            {waiting.map(({ c, drafts, kind, step }) => {
              const ready = drafts.filter((d) => standingOf(d, issuesOf(d)) === "ready").length;
              return (
                <li key={c.id} className={themeSystem.card("default", "flex items-center gap-4 px-4 py-3")}>
                  <span className="hidden gap-1 text-indigo-700 sm:flex dark:text-indigo-300" aria-hidden="true">
                    {drafts.slice(0, 4).map((d) => <span key={d.item.id} className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/50">{hasArt(d.item) && <ItemThumb item={d.item} className="h-10 w-10" />}</span>)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-bold text-ink">{c.title || t("traceStudio.col.untitled")}</span>
                    <span className="block text-sm text-muted">{t("traceStudio.col.readyCount", { ready, total: c.itemIds.length })}</span>
                  </span>
                  <UIButton className="shrink-0" variant={step.do === "checking" ? "secondary" : "primary"} disabled={step.do === "checking"} onClick={() => onStep(ref(c), step)}>{say(step, kind, !isAdmin)}</UIButton>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {rows && (rows.length === 0 && !loose ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-line px-6 py-14 text-center">
          <ListPlus className="h-10 w-10 text-indigo-500" aria-hidden="true" />
          <p className="max-w-md text-muted">{t("traceStudio.col.empty")}</p>
        </div>
      ) : (
        <section className="flex flex-col gap-4" aria-label={t("traceStudio.view.collections")}>
          {at !== "loose" && <UISearchInput lang="km" label={t("traceStudio.home.search")} value={q} onChange={(e) => setQ(e.target.value)} />}
          <UITabs<HomeTab>
            label={t("traceStudio.view.collections")}
            value={at}
            onChange={onTab}
            items={[
              { id: "all", label: t("traceStudio.home.all"), count: sets.length },
              ...(["writing", "drawing", "colour"] as const).map((k) => ({ id: k, label: t(`traceStudio.home.${k}`), count: sets.filter((s) => s.kind === k).length })).filter((x) => x.count > 0),
              ...(loose ? [{ id: "loose" as const, label: t("traceStudio.home.loose"), count: loose }] : []),
            ]}
          />
          {at === "loose" ? (
            <ItemsList only="unused" kinds={kinds} onOpen={(id) => onOpenItem(id, null)} onCreate={onNewItem} />
          ) : view.total === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">{t("traceStudio.noMatch")}</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {view.rows.map(({ c, drafts, kind, changed }) => {
                const found = hits(drafts);
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => onOpen(c.id)} className={themeSystem.card("default", "flex h-full w-full items-center gap-4 p-3.5 text-left transition hover:!border-indigo-400")}>
                      <SetCover c={c} drafts={drafts} />
                      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                        <span className="break-words font-bold text-ink">{c.title || t("traceStudio.col.untitled")}</span>
                        <span className="text-sm text-muted">{t(`traceStudio.next.${wordFor(kind)}`, { count: c.itemIds.length })}{c.ages && ` · ${t("traceStudio.home.ages", { from: c.ages[0], to: c.ages[1] })}`}</span>
                        <SetStatus c={c} changed={changed} />
                        {found.length > 0 && !matches(c.title, q) && <span className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{t("traceStudio.home.has", { names: found.slice(0, 2).map((d) => nameOf(d.item)).join(", ") })}{found.length > 2 && ` +${found.length - 2}`}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {at !== "loose" && <UIPagination page={view.page} pages={view.pages} onPage={setPage} />}
          {(at === "all" || at === "writing") && !q && <p className="text-sm text-muted">{t("traceStudio.home.builtIn")}</p>}
        </section>
      ))}

      {creating && <NewSet taken={(rows ?? []).map((c) => c.title)} onClose={() => setCreating(false)} onCreated={(id) => { setCreating(false); onOpen(id); }} onImported={() => { setCreating(false); void load(); }} />}
    </div>
  );
}

/** Admins: collections creators asked to publish. Approve makes them live for everyone; Send back returns a note. */
function ReviewQueue({ queue, onDone }: { queue: PendingCollection[]; onDone(id: string): void }) {
  const { t } = useT();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <Section title={t("traceStudio.review.queue", { count: queue.length })} aside={<Rocket className="h-4 w-4 text-indigo-600" />}>
      <p className="text-xs text-muted">{t("traceStudio.review.queueNote")}</p>
      <ul className="flex flex-col divide-y divide-line">
        {queue.map((c) => (
          <li key={c.id} className="flex flex-col gap-2 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold text-ink">{c.pending.title}</span>
              <span className="text-xs text-muted">{t("traceStudio.col.itemCount", { count: c.pending.items.length })}</span>
            </div>
            <div className="flex flex-wrap gap-1 text-indigo-700 dark:text-indigo-300">
              {c.pending.items.slice(0, 24).map(({ item }) => (
                <ItemThumb key={item.id} item={item} className="h-10 w-10" />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                className={`${inputCls} min-w-56 flex-1`}
                placeholder={t("traceStudio.review.notePlaceholder")}
                aria-label={t("traceStudio.review.notePlaceholder")}
                value={notes[c.id] ?? ""}
                onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })}
              />
              <UIButton
                size="sm"
                variant="secondary"
                isLoading={busy === `${c.id}:reject`}
                onClick={async () => {
                  setBusy(`${c.id}:reject`);
                  try {
                    await rejectCollection(c.id, notes[c.id] ?? "");
                    onDone(c.id);
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {t("traceStudio.review.sendBack")}
              </UIButton>
              <UIButton
                size="sm"
                icon={<Check className="h-4 w-4" />}
                isLoading={busy === `${c.id}:approve`}
                onClick={async () => {
                  setBusy(`${c.id}:approve`);
                  try {
                    await approveCollection(c.id);
                    onDone(c.id);
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {t("traceStudio.review.approve")}
              </UIButton>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
