/**
 * One set in the Studio: how far it is, its letters or pictures with tick
 * boxes, and — in a second tab — its name, cover and ages. The main button is
 * always the set's next step (standing.ts), until it is published.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AlertCircle, ArrowLeft, Check, ChevronLeft, ChevronRight, Flag, Images, ListPlus, MoreHorizontal, Plus, Rocket, Shapes, Star, Trash2, Undo2 } from "lucide-react";
import { UIAgePicker, UIButton, UIDialog, UIFlashMessage, UIFloatingBar, UIMenu, UIMenuItem, UIModal, UITabs, UITopicPicker, UIUndoToast } from "../../components/ui";
import { PicturePanel } from "../../library/studio/PicturePanel";
import { useT } from "../../lib/i18n";
import { usePermissions } from "../../lib/sync";
import { themeSystem } from "../../lib/themeSystem";
import type { ItemStats, Problem, StudioCollection } from "../data/api";
import { checkStudioCollection, deleteStudioCollection, fetchItemStats, fetchReports, fetchStudioCollections, publishStudioCollection, saveStudioCollection, unpublishStudioCollection } from "../data/api";
import type { TraceItem } from "../geometry/types";
import { hasArt } from "../geometry/types";
import { ItemThumb } from "../player/Thumb";
import { collectionTags } from "../tags";
import { AutoStrokesForSet } from "./AutoStrokesPanel";
import { TraceDrafts, blankItem, newDraft, type TraceDraft } from "./drafts";
import { useIssues } from "./issues";
import { LetterCheck } from "./LetterCheck";
import { AddExisting, ApplyAll, CoverPicture, FromList, MoveTo, ReadyPictures, coverPrompt } from "./SetPanels";
import { useSetTests } from "./setTests";
import { STANDINGS, isChanged, isLookedAt, nameOf, nextStep, setKind, standingOf, type NextStep, type Standing } from "./standing";
import { SetCover, SetStatus, useStepText, wordFor, type SetRef } from "./StudioHome";
import { Field, IconButton, ItemStatus, inputCls } from "./ui";

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
type Ask = "add" | "list" | "existing" | "ready" | "settings" | "auto" | "move";
/** Where the page opens: its letters, looking at them, the result of looking, or its details. */
export type SetView = "items" | "details" | "check" | "done";

const TONE: Record<Standing, string> = {
  draw: "text-muted",
  look: "text-indigo-700 dark:text-indigo-300",
  fix: "text-rose-700 dark:text-rose-300",
  ready: "text-emerald-700 dark:text-emerald-300",
};

export function SetPage({ id, start = "items", onBack, onOpenItem }: { id: string; start?: SetView; onBack(): void; onOpenItem(itemId: string, set: SetRef): void }) {
  const { t } = useT();
  const say = useStepText();
  const version = useSyncExternalStore(TraceDrafts.subscribe, TraceDrafts.version);
  const { can } = usePermissions();
  // An operator (content:all) publishes directly; a Content creator goes through review.
  const isAdmin = can("content:all");
  const [all, setAll] = useState<StudioCollection[] | null>(null);
  const [col, setCol] = useState<StudioCollection | null>(null);
  const [saving, setSaving] = useState<"saved" | "saving" | "error">("saved");
  const [view, setView] = useState<SetView>(start);
  const [filter, setFilter] = useState<Standing | "all">("all");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [ask, setAsk] = useState<Ask | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [problems, setProblems] = useState<Problem[] | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [picking, setPicking] = useState(false);
  const [flags, setFlags] = useState<Record<string, number>>({});
  const [stats, setStats] = useState<Record<string, ItemStats>>({});
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);

  useEffect(() => {
    void TraceDrafts.pull();
    fetchItemStats().then(setStats).catch(() => {});
    fetchReports()
      .then((rs) => setFlags(rs.filter((r) => r.collectionId === id || !r.collectionId).reduce<Record<string, number>>((m, r) => ({ ...m, [r.itemId]: (m[r.itemId] ?? 0) + 1 }), {})))
      .catch(() => {});
    fetchStudioCollections()
      .then((rows) => { setAll(rows); setCol(rows.find((r) => r.id === id) ?? null); })
      .catch(() => setSaving("error"));
  }, [id]);

  // Saved a moment after the last change, and at once on leaving the page.
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const unsent = useRef<StudioCollection | null>(null);
  const send = useCallback(() => {
    clearTimeout(timer.current);
    const next = unsent.current;
    if (!next) return Promise.resolve();
    unsent.current = null;
    setSaving("saving");
    return saveStudioCollection(next)
      .then((saved) => {
        setCol((cur) => (cur ? { ...cur, changed: saved.changed, updatedAt: saved.updatedAt } : cur));
        setSaving("saved");
      })
      .catch(() => { unsent.current ??= next; setSaving("error"); });
  }, []);
  const latest = useRef<StudioCollection | null>(null);
  latest.current = col;
  const update = useCallback((patch: Partial<StudioCollection>, now = false) => {
    if (!latest.current) return;
    const next = { ...latest.current, ...patch };
    latest.current = next;
    unsent.current = next;
    setCol(next);
    setSaving("saving");
    clearTimeout(timer.current);
    if (now) void send();
    else timer.current = setTimeout(() => void send(), 600);
  }, [send]);
  useEffect(() => () => void send(), [send]);

  const drafts = useMemo(() => new Map(TraceDrafts.list().map((d) => [d.item.id, d])), [version]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = useMemo(() => (col?.itemIds ?? []).flatMap((i) => drafts.get(i) ?? []), [col?.itemIds, drafts]);
  const issuesOf = useIssues(mine);
  const standing = useCallback((d: TraceDraft) => standingOf(d, issuesOf(d)), [issuesOf]);
  const testing = useSetTests(mine);

  if (!col) return saving === "error"
    ? <UIFlashMessage type="error" message={t("traceStudio.col.offline")} />
    : <div className="h-64 animate-pulse rounded-2xl bg-surface-muted" role="status" aria-label={t("traceStudio.col.loading")} />;

  const ref: SetRef = { id: col.id, title: col.title, itemIds: col.itemIds };
  const kind = setKind(mine.map((d) => d.item));
  const what = wordFor(kind);
  const changed = isChanged(col, mine);
  const step = nextStep(col, mine, standing);
  const count = (s: Standing) => mine.filter((d) => standing(d) === s).length;
  const checkable = mine.filter((d) => hasArt(d.item) && isLookedAt(d));
  const cover = col.cover && col.itemIds.includes(col.cover) ? col.cover : col.itemIds[0];
  const shown = col.itemIds.filter((i) => filter === "all" || (drafts.has(i) && standing(drafts.get(i)!) === filter));
  const sel = col.itemIds.filter((i) => picked.has(i));
  const only = sel.length === 1 ? sel[0] : null;

  const show = (v: SetView) => { setView(v); setPicked(new Set()); window.scrollTo?.(0, 0); };
  const openItem = (itemId: string) => onOpenItem(itemId, { ...ref, itemIds: latest.current?.itemIds ?? ref.itemIds });
  const add = (made: TraceDraft[]) => {
    for (const d of made) TraceDrafts.save(d);
    update({ itemIds: [...col.itemIds, ...made.map((d) => d.item.id)] }, true);
    setAsk(null);
  };
  /** A blank item at the end of the set, opened straight away. */
  const addBlank = () => {
    const d = newDraft(blankItem(uid("t-"), mine.at(-1)?.item));
    add([d]);
    openItem(d.item.id);
  };
  const moveTo = (from: string, to: number) => {
    const ids = col.itemIds.filter((x) => x !== from);
    if (to < 0 || to > ids.length) return;
    ids.splice(to, 0, from);
    update({ itemIds: ids });
  };
  /** Take the ticked ones out; they stay in the Studio. */
  const takeOut = (to?: StudioCollection) => {
    const before = { itemIds: col.itemIds, cover: col.cover };
    const gone = new Set(sel);
    update({ itemIds: col.itemIds.filter((i) => !gone.has(i)), cover: col.cover && gone.has(col.cover) ? null : col.cover }, true);
    setPicked(new Set());
    setAsk(null);
    setToast(to ? { text: t("traceStudio.set.moved", { count: sel.length, title: to.title }) } : { text: t("traceStudio.set.removed", { count: sel.length }), undo: () => update(before, true) });
  };
  const move = async (to: StudioCollection) => {
    try {
      // In the other set first, so a lost connection never leaves them in neither.
      const saved = await saveStudioCollection({ ...to, itemIds: [...to.itemIds, ...sel.filter((i) => !to.itemIds.includes(i))] });
      setAll((cs) => cs && cs.map((c) => (c.id === to.id ? { ...c, ...saved } : c)));
      takeOut(to);
    } catch {
      setAsk(null);
      setFailed(t("traceStudio.set.moveFailed"));
    }
  };
  const copySel = () => {
    const made = sel.flatMap((i) => drafts.get(i) ?? []).map((d) => { const c = structuredClone(d); return { ...c, item: { ...c.item, id: uid("t-") } }; });
    add(made);
    setPicked(new Set());
    setToast({ text: t("traceStudio.set.copied", { count: made.length }) });
  };

  const publish = async () => {
    setBusy(true);
    setFailed("");
    setProblems(null);
    try {
      await TraceDrafts.flush();
      unsent.current = null;
      clearTimeout(timer.current);
      await saveStudioCollection(col);
      const found = await checkStudioCollection(col.id);
      if (found.length) {
        show("items");
        return setProblems(found);
      }
      const saved = await publishStudioCollection(col.id);
      setCol({ ...col, ...saved });
      show("items");
      setToast({ text: saved.reviewState === "pending" ? t("traceStudio.review.sent") : t("traceStudio.set.published") });
    } catch {
      setFailed(t("traceStudio.col.publishFailed"));
    } finally {
      setBusy(false);
    }
  };
  const doStep = (s: NextStep) => {
    if (s.do === "publish") return void publish();
    if (s.do === "add") return setAsk("add");
    if (s.do === "look") return show("check");
    if (s.do === "ages") return show("details");
    const first = mine.find((d) => standing(d) === s.do);
    if (first) openItem(first.item.id);
  };
  const stepButton = step && step.do !== "checking" && (
    <UIButton icon={step.do === "publish" ? <Rocket className="h-4 w-4" /> : undefined} isLoading={busy} onClick={() => doStep(step)}>
      {step.do === "publish" && changed ? t("traceStudio.col.republish") : say(step, kind, !isAdmin)}
    </UIButton>
  );
  const back = (label: string, go: () => void) => (
    <button type="button" onClick={go} className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg font-bold text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300">
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />{label}
    </button>
  );
  const notices = (
    <>
      {failed && <UIFlashMessage type="error" message={failed} />}
      {toast && <UIUndoToast message={toast.text} actionLabel={t("traceStudio.undo")} onAction={toast.undo && (() => { toast.undo!(); setToast(null); })} onDone={() => setToast(null)} />}
    </>
  );

  if (view === "check" && checkable.length > 0) return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        {back(col.title, () => show("items"))}
        <span className="text-sm text-muted" role="status">{testing > 0 ? t("traceStudio.written.testing", { count: testing }) : t("traceStudio.written.left", { count: checkable.filter((d) => standing(d) === "look").length })}</span>
      </div>
      <LetterCheck drafts={checkable} standing={standing} onEdit={openItem} onDone={() => show("done")} />
    </div>
  );
  if (view === "done") return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 py-14 text-center">
      <SetCover c={col} drafts={mine} />
      <h1 className="text-2xl font-bold leading-relaxed text-ink">{count("fix") ? t("traceStudio.written.someFix", { ready: count("ready"), count: count("fix") }) : t("traceStudio.written.allRight", { count: count("ready") })}</h1>
      <p className="text-body">{t(count("fix") ? "traceStudio.written.someFixNote" : "traceStudio.written.allRightNote")}</p>
      {notices}
      <div className="flex flex-wrap justify-center gap-3">
        <UIButton variant="secondary" onClick={() => show("items")}>{t("traceStudio.written.seeSet")}</UIButton>
        {stepButton}
      </div>
    </div>
  );

  const looks = checkable.length > 0;
  const drawn = col.itemIds.length - count("draw") - (col.itemIds.length - mine.length);
  const waitLook = count("look");
  const stages: { id: string; note: string; done: number; total: number; now: boolean }[] = [
    { id: "draw", note: t("traceStudio.stage.drawNote"), done: drawn, total: col.itemIds.length, now: step?.do === "draw" || step?.do === "add" },
    { id: looks ? "look" : "check", note: count("fix") ? t("traceStudio.stage.toFix", { count: count("fix") }) : t(`traceStudio.stage.${looks ? "look" : "check"}Note`), done: looks ? col.itemIds.length - waitLook - count("draw") : count("ready"), total: col.itemIds.length, now: step?.do === "look" || step?.do === "fix" },
  ];

  return (
    <div className={`mx-auto flex w-full max-w-6xl flex-col gap-5 ${sel.length ? "pb-44" : "pb-10"}`}>
      <div className="flex flex-col gap-1">
        {back(t("traceStudio.col.all"), onBack)}
        <div className="flex flex-wrap items-center gap-4">
          <SetCover c={col} drafts={mine} />
          <div className="min-w-0 flex-1 basis-60">
            <h1 className="break-words text-2xl font-bold leading-relaxed text-ink">{col.title || t("traceStudio.col.untitled")}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              {col.ages && <span>{t("traceStudio.home.ages", { from: col.ages[0], to: col.ages[1] })}</span>}
              <SetStatus c={col} changed={changed} />
              <span role="status" className={saving === "error" ? "font-semibold text-rose-700 dark:text-rose-300" : ""}>{t(`traceStudio.col.save.${saving}`)}</span>
              {saving === "error" && <UIButton size="sm" variant="secondary" onClick={() => void send()}>{t("traceStudio.set.again")}</UIButton>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {stepButton}
            <UIMenu align="end" className="w-60" trigger={({ toggle, isOpen }) => (
              <UIButton variant="secondary" size="icon" icon={<MoreHorizontal className="h-4 w-4" />} aria-label={t("traceStudio.col.more")} aria-haspopup="menu" aria-expanded={isOpen} onClick={toggle} />
            )}>
              {({ close }) => (
                <>
                  {looks && <UIMenuItem icon={<Check className="h-4 w-4" />} onSelect={() => { close(); show("check"); }}>{t("traceStudio.written.title")}</UIMenuItem>}
                  {col.publishedRev !== null && (
                    <UIMenuItem icon={<Undo2 className="h-4 w-4" />} onSelect={async () => {
                      close();
                      setFailed("");
                      try {
                        const saved = await unpublishStudioCollection(col.id);
                        setCol({ ...col, ...saved });
                        setToast({ text: t("traceStudio.set.offline") });
                      } catch {
                        setFailed(t("traceStudio.set.offlineFailed"));
                      }
                    }}>{t("traceStudio.set.takeOffline")}</UIMenuItem>
                  )}
                  <UIMenuItem tone="danger" icon={<Trash2 className="h-4 w-4" />} onSelect={() => { close(); setConfirmDelete(true); }}>{t("traceStudio.col.delete")}</UIMenuItem>
                </>
              )}
            </UIMenu>
          </div>
        </div>
      </div>

      {notices}
      {col.reviewState === "rejected" && <UIFlashMessage type="error" message={`${t("traceStudio.review.sentBackBy")} ${col.reviewNote || t("traceStudio.review.noNote")}`} />}
      {col.reviewState === "pending" && <UIFlashMessage type="info" message={t("traceStudio.review.pendingNote")} />}
      {problems && (
        <div role="alert" className="flex flex-col gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          <p className="font-semibold">{t("traceStudio.col.problems", { count: problems.length })}</p>
          <ul className="flex flex-col gap-1">
            {problems.map((p, i) => (
              <li key={i}>
                {p.item ? <button className="min-h-8 font-semibold underline-offset-2 hover:underline" onClick={() => openItem(p.item)}>{p.title}</button> : <span className="font-semibold">{t("traceStudio.col.theCollection")}</span>}: {p.problems.join("; ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      {col.publishedRev === null && col.itemIds.length > 0 && (
        <ol className="grid grid-cols-3 gap-2 sm:gap-3">
          {stages.map((s) => {
            const done = s.done >= s.total && !(s.now && count("fix") > 0);
            return (
              <li key={s.id} aria-current={s.now ? "step" : undefined} className={`flex flex-col gap-0.5 rounded-2xl border-2 px-3 py-2.5 sm:px-4 ${s.now ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40" : "border-line bg-surface"}`}>
                <span className={`flex flex-wrap justify-between gap-x-2 font-bold ${done ? "text-emerald-700 dark:text-emerald-300" : "text-ink"}`}><span>{t(`traceStudio.stage.${s.id}`)}</span><span className="tabular-nums">{t("traceStudio.stage.of", { done: s.done, total: s.total })}</span></span>
                <span className="hidden text-sm text-muted sm:block">{s.note}</span>
              </li>
            );
          })}
          <li aria-current={step?.do === "publish" ? "step" : undefined} className={`flex flex-col gap-0.5 rounded-2xl border-2 px-3 py-2.5 sm:px-4 ${step?.do === "publish" || step?.do === "ages" ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40" : "border-line bg-surface"}`}>
            <span className="font-bold text-ink">{t("traceStudio.col.publish")}</span>
            <span className="hidden text-sm text-muted sm:block">{t(col.ages ? "traceStudio.stage.publishNote" : "traceStudio.stage.agesNote")}</span>
          </li>
        </ol>
      )}

      <UITabs<"items" | "details">
        label={col.title}
        value={view === "details" ? "details" : "items"}
        onChange={show}
        items={[{ id: "items", label: t(`traceStudio.set.${what}`), count: col.itemIds.length }, { id: "details", label: t("traceStudio.set.details") }]}
      />

      {view === "details" ? (
        <div className={themeSystem.card("default", "flex max-w-2xl flex-col gap-5 p-5")}>
          <Field label={t("traceStudio.col.title")}>
            <input className={`${inputCls} text-lg`} value={col.title} maxLength={80} placeholder={t("traceStudio.newCol.namePlaceholder")} onChange={(e) => update({ title: e.target.value })} />
          </Field>
          <Field label={t("traceStudio.col.description")}>
            <textarea className={`${inputCls} min-h-20`} maxLength={400} value={col.description} onChange={(e) => update({ description: e.target.value })} />
          </Field>
          {/* Who it is for: required to publish, and every item in the set inherits it. */}
          <UIAgePicker value={col.ages} onChange={(ages) => update({ ages })} />
          <CoverPicture picture={col.picture ?? null} name={col.title} onPick={() => setPicking(true)} onPicture={(picture) => update({ picture })} />
          <Field label={t("traceStudio.col.language")}>
            <select className={inputCls} value={col.language} onChange={(e) => update({ language: e.target.value })}>
              <option value="km">{t("traceStudio.scriptKhmer")}</option>
              <option value="en">{t("traceStudio.col.english")}</option>
            </select>
          </Field>
          {/* What it is about: writing, letters, numbers or drawing come from its items, so they show locked. */}
          <UITopicPicker value={col.topics} implied={[...collectionTags({ items: mine.map((d) => ({ item: d.item })) }).topics]} onChange={(topics) => update({ topics })} />
          <p className="text-sm text-muted">{t("traceStudio.col.publicNote")}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label={t("traceStudio.filterStatus")} className="flex flex-wrap gap-1.5">
              {(["all", ...STANDINGS.filter((s) => count(s) > 0 && count(s) < col.itemIds.length)] as const).map((s) => (
                <UIButton key={s} size="sm" variant={filter === s ? "primary" : "ghost"} aria-pressed={filter === s} onClick={() => { setFilter(s); setPicked(new Set()); }}>
                  {t(s === "all" ? "traceStudio.home.all" : `traceStudio.state.${s}`)} {s === "all" ? col.itemIds.length : count(s)}
                </UIButton>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {testing > 0 && <span role="status" className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{t("traceStudio.written.testing", { count: testing })}</span>}
              <UIButton size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setAsk("add")}>{t(`traceStudio.set.add.${what}`)}</UIButton>
            </div>
          </div>

          {col.itemIds.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">{t("traceStudio.col.noItems")}</p>
          ) : shown.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">{t("traceStudio.noMatch")}</p>
          ) : (
            <ol className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(124px,1fr))]">
              {shown.map((itemId) => {
                const draft = drafts.get(itemId);
                const s = draft ? standing(draft) : null;
                const name = (draft && nameOf(draft.item)) || t("traceStudio.untitled");
                const ticked = picked.has(itemId);
                const st = stats[itemId];
                return (
                  <li
                    key={itemId}
                    draggable={filter === "all"}
                    onDragStart={(e) => { setDragFrom(itemId); e.dataTransfer.effectAllowed = "move"; }}
                    onDragOver={(e) => { if (dragFrom) { e.preventDefault(); setDragOver(itemId); } }}
                    onDrop={(e) => { e.preventDefault(); if (dragFrom && dragFrom !== itemId) moveTo(dragFrom, col.itemIds.indexOf(itemId)); }}
                    onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                    className={`relative rounded-2xl border-2 transition ${ticked ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40" : dragFrom && dragOver === itemId && dragFrom !== itemId ? "border-indigo-500 ring-2 ring-indigo-300" : "border-line bg-surface hover:border-indigo-300"}`}
                  >
                    <button type="button" disabled={!draft} onClick={() => openItem(itemId)} className="flex h-full w-full flex-col items-center gap-0.5 rounded-2xl px-2 pb-2.5 pt-4 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
                      <span className="flex h-20 items-center text-indigo-700 dark:text-indigo-300">
                        {draft && hasArt(draft.item) ? <ItemThumb item={draft.item} className={`h-[74px] w-[74px] ${draft.item.activity === "color" ? "rounded-lg bg-white" : ""}`} /> : <span className="text-4xl font-bold text-muted/60" lang={draft?.item.script === "khmer" ? "km" : undefined}>{(draft && nameOf(draft.item)) || "?"}</span>}
                      </span>
                      <span lang={draft?.item.script === "khmer" ? "km" : undefined} className="line-clamp-2 max-w-full break-words text-sm font-bold text-ink">{name}</span>
                      <span className={`flex items-center gap-1 text-xs font-semibold ${draft ? (s ? TONE[s] : "text-muted") : TONE.fix}`}>
                        {draft ? <ItemStatus standing={s} issues={issuesOf(draft)} /> : <><AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />{t("traceStudio.col.missing")}</>}
                      </span>
                      {st && st.learners > 0 && (
                        <span className="text-xs text-muted">
                          {t("traceStudio.stats.line", { learners: st.learners, pct: Math.round((100 * st.canDo) / st.learners) })}
                          {st.topFault && <span className="text-rose-700 dark:text-rose-300"> · {t(`trace.faultShort.${st.topFault}`)}</span>}
                        </span>
                      )}
                    </button>
                    <label className="absolute left-0 top-0 flex h-11 w-11 cursor-pointer items-center justify-center">
                      <input type="checkbox" className="h-5 w-5 accent-indigo-600" checked={ticked} aria-label={t("traceStudio.set.pick", { title: name })} onChange={() => setPicked((cur) => { const next = new Set(cur); if (!next.delete(itemId)) next.add(itemId); return next; })} />
                    </label>
                    <span className="pointer-events-none absolute right-2 top-2 flex items-center gap-1 text-xs font-semibold text-muted">
                      {flags[itemId] ? <span title={t("traceStudio.reports.flagged", { count: flags[itemId] })} className="flex items-center text-rose-700 dark:text-rose-300"><Flag className="h-3.5 w-3.5" aria-hidden="true" />{flags[itemId]}</span> : null}
                      {cover === itemId && !col.picture && <Star className="h-4 w-4 fill-current text-indigo-600" role="img" aria-label={t("traceStudio.col.coverBadge")} />}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          {filter === "all" && col.itemIds.length > 1 && <p className="text-sm text-muted">{t("traceStudio.set.orderHint")}</p>}
        </>
      )}

      {sel.length > 0 && !ask && view === "items" && (
        <UIFloatingBar label={t("traceStudio.set.picked", { count: sel.length })}>
          <span className="mr-1">{t("traceStudio.set.picked", { count: sel.length })}</span>
          {only && filter === "all" && (
            <>
              <IconButton size="sm" tip="top" label={t("traceStudio.moveUp")} disabled={col.itemIds[0] === only} onClick={() => moveTo(only, col.itemIds.indexOf(only) - 1)}><ChevronLeft className="h-5 w-5" /></IconButton>
              <IconButton size="sm" tip="top" label={t("traceStudio.moveDown")} disabled={col.itemIds.at(-1) === only} onClick={() => moveTo(only, col.itemIds.indexOf(only) + 1)}><ChevronRight className="h-5 w-5" /></IconButton>
            </>
          )}
          {only && <UIButton size="sm" variant="secondary" onClick={() => { update({ cover: only, picture: null }); setPicked(new Set()); }} disabled={cover === only && !col.picture}>{t("traceStudio.set.cover")}</UIButton>}
          <UIButton size="sm" variant="secondary" onClick={() => setAsk("settings")}>{t("traceStudio.set.settings")}</UIButton>
          {sel.some((i) => drafts.has(i) && !hasArt(drafts.get(i)!.item)) && <UIButton size="sm" variant="secondary" onClick={() => setAsk("auto")}>{t("traceStudio.auto.forSet")}</UIButton>}
          <UIButton size="sm" variant="secondary" onClick={() => setAsk("move")}>{t("traceStudio.set.move")}</UIButton>
          <UIButton size="sm" variant="secondary" onClick={copySel}>{t("traceStudio.duplicate")}</UIButton>
          <UIButton size="sm" variant="secondary" onClick={() => takeOut()}>{t("traceStudio.set.remove")}</UIButton>
          {sel.length < shown.length && <UIButton size="sm" variant="ghost" onClick={() => setPicked(new Set(shown))}>{t("traceStudio.set.pickAll")}</UIButton>}
          <UIButton size="sm" variant="ghost" onClick={() => setPicked(new Set())}>{t("traceStudio.set.clear")}</UIButton>
        </UIFloatingBar>
      )}

      {ask && (
        <UIModal isOpen onClose={() => setAsk(null)} tone="plain" title={t(ask === "add" ? `traceStudio.set.add.${what}` : `traceStudio.set.ask.${ask}`)}>
          {ask === "add" && (
            <div className={themeSystem.list.group}>
              {([
                ...(kind === "writing" ? [["list", <ListPlus key="l" />, () => setAsk("list")] as const] : []),
                ["blank", <Plus key="b" />, addBlank] as const,
                ...(kind === "drawing" ? [["ready", <Shapes key="r" />, () => setAsk("ready")] as const] : []),
                ["existing", <Images key="e" />, () => setAsk("existing")] as const,
              ]).map(([k, icon, go]) => (
                <button key={k} type="button" className={themeSystem.list.rowTap} onClick={go}>
                  <span className={themeSystem.list.rowIcon} aria-hidden="true">{icon}</span>
                  <span className="min-w-0 flex-1 text-sm font-bold text-ink">{t(`traceStudio.set.ask.${k}`)}</span>
                </button>
              ))}
            </div>
          )}
          {ask === "list" && <FromList onCreate={add} />}
          {ask === "ready" && <ReadyPictures onAdd={(d) => add([d])} />}
          {ask === "existing" && <AddExisting exclude={new Set(col.itemIds)} onAdd={(ids) => { update({ itemIds: [...col.itemIds, ...ids] }, true); setAsk(null); }} />}
          {ask === "settings" && <ApplyAll onApply={(patch: Partial<TraceItem>) => {
            for (const i of sel) {
              const d = drafts.get(i);
              if (d) TraceDrafts.save({ ...d, item: { ...d.item, ...patch } });
            }
            setToast({ text: t("traceStudio.set.settingsDone", { count: sel.length }) });
            setPicked(new Set());
            setAsk(null);
          }} />}
          {ask === "auto" && <AutoStrokesForSet itemIds={sel} onDone={() => undefined} />}
          {ask === "move" && <MoveTo sets={all && all.filter((c) => c.id !== col.id)} onPick={(c) => void move(c)} />}
        </UIModal>
      )}

      <UIDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        variant="danger"
        title={t("traceStudio.col.deleteTitle", { title: col.title })}
        description={t("traceStudio.col.deleteSure")}
        confirmText={t("traceStudio.col.delete")}
        onConfirm={async () => {
          try {
            unsent.current = null;
            clearTimeout(timer.current);
            await deleteStudioCollection(col.id);
            onBack();
          } catch {
            setFailed(t("traceStudio.col.deleteFailed"));
          }
        }}
      />
      {/* The same drawer the Library Studio uses for a book's cover, opened on
          "Make with AI": a drawing for the art library or a painted picture. */}
      {picking && (
        <PicturePanel
          title={t("traceStudio.col.coverPicture")}
          chosen={col.picture ?? null}
          how="chosen"
          startOn="ai"
          promptSeed={coverPrompt(col.title, col.description)}
          brief={{ cambodia: col.language === "km" }}
          suggested={[]}
          photos={[]}
          allowNone={false}
          at={null}
          onPlace={() => {}}
          onChoose={(key) => key && update({ picture: key })}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
