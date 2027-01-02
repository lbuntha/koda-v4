import React, { useMemo, useRef, useState } from "react";
import { LayoutGrid, List } from "lucide-react";
import { useT } from "../../lib/i18n";
import { gradeName } from "../../lib/grades";
import {
  filterBoard, groupBoard, NO_FILTER, sortBoard,
  type BoardFilter, type BoardGroup, type BoardSkill, type BoardSort, type BoardStatus,
} from "../../lib/skillBoard";
import type { Subject } from "../../lib/subjects";
import { themeSystem } from "../../lib/themeSystem";
import { GAME_KINDS, type SkillInfo } from "../../skills/types";
import { UIButton, UIFloatingBar, UIGradeIcon, UIModal, UIPagination, UISearchInput, UISelect, UISkillThumbnail, UITabs, UIToggle } from "../ui";

/**
 * Every skill in the build, to manage rather than to scroll: a map of the
 * courses by subject and grade, or a list to sort, tick and publish from.
 */

export interface SkillBoardProps {
  rows: readonly BoardSkill[];
  subjects: readonly Subject[];
  skillOf: (id: string) => { skill: SkillInfo; thumbnail?: string; isOff: boolean };
  /** May publish and refile for every family. Without it the page only shows. */
  canPublish: boolean;
  /** Skills whose change is on its way to the server. */
  busy: ReadonlySet<string>;
  onOpen: (id: string, order: string[]) => void;
  onPublish: (ids: string[], published: boolean) => void;
  onSubject: (ids: string[], subjectId: string) => void;
}

/** Rows on one page of the list, as on the Subjects page. */
const PAGE_SIZE = 20;

type View = "map" | "list";
const VIEW_KEY = "koda_skill_board_view";
const firstView = (): View => {
  try {
    const kept = localStorage.getItem(VIEW_KEY);
    if (kept === "map" || kept === "list") return kept;
  } catch { /* storage blocked */ }
  return window.innerWidth < 768 ? "list" : "map";
};

const StatusMark: React.FC<{ published: boolean }> = ({ published }) => {
  const { t } = useT();
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-bold ${published ? "text-emerald-700 dark:text-emerald-300" : "text-muted"}`}>
      <span aria-hidden className={`size-2.5 rounded-full border-2 ${published ? "border-emerald-600 bg-emerald-600" : "border-current"}`} />
      {t(published ? "admin.skillBoard.published" : "admin.skillBoard.draft")}
    </span>
  );
};

export const SkillBoard: React.FC<SkillBoardProps> = ({ rows, subjects, skillOf, canPublish, busy, onOpen, onPublish, onSubject }) => {
  const { t } = useT();
  const [view, setView] = useState<View>(firstView);
  const [filter, setFilter] = useState<BoardFilter>(NO_FILTER);
  const [sort, setSort] = useState<BoardSort>("name");
  const [group, setGroup] = useState<BoardGroup>("subject");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [ask, setAsk] = useState<{ ids: string[]; published: boolean } | null>(null);

  const subjectName = (id: string) => subjects.find((s) => s.id === id)?.name ?? t("admin.skillBoard.noSubject");
  const [page, setPage] = useState(1);
  const top = useRef<HTMLDivElement>(null);
  const turnTo = (next: number) => {
    setPage(next);
    top.current?.scrollIntoView?.({ block: "start" });
  };
  // Another question starts at its first answer.
  const fresh = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(1); };
  const replaceFilter = fresh(setFilter);
  const change = (part: Partial<BoardFilter>) => replaceFilter({ ...filter, ...part });
  const showView = (next: View) => {
    setView(next);
    setPicked(new Set());
    try { localStorage.setItem(VIEW_KEY, next); } catch { /* storage blocked */ }
  };

  const beforeStatus = useMemo(() => filterBoard(rows, { ...filter, status: "all" }), [rows, filter]);
  const shown = useMemo(() => sortBoard(filterBoard(rows, filter), sort), [rows, filter, sort]);
  const publishedCount = beforeStatus.filter((s) => s.published).length;
  const filtered = !!filter.query || filter.status !== "all" || filter.subject !== "all" || filter.grade !== null;
  const grades = useMemo(() => {
    const all = rows.flatMap((s) => (s.grade !== undefined ? [s.grade] : s.span ? [...s.span] : []));
    return all.length ? Array.from({ length: Math.max(...all) - Math.min(...all) + 1 }, (_, i) => Math.min(...all) + i) : [];
  }, [rows]);
  // What a filter hides is not picked: a button never acts on a row nobody can see.
  const pickedShown = shown.filter((s) => picked.has(s.id));
  const toPublish = pickedShown.filter((s) => !s.published), toDraft = pickedShown.filter((s) => s.published);

  const thumb = (id: string) => {
    const { skill, thumbnail } = skillOf(id);
    // One square for all: some pictures are drawn wide and some square, and a list needs them in line.
    return <span className="size-11 shrink-0 overflow-hidden rounded-xl"><UISkillThumbnail thumbnail={thumbnail} fallbackIconName={skill.lessons[0]?.iconName} category={skill.manifest.audience.category} fill cover /></span>;
  };
  const offMark = (id: string) => skillOf(id).isOff && <span className="text-xs font-bold text-rose-700 dark:text-rose-300">{t("admin.skillBoard.switchedOff")}</span>;
  const heading = (title: string, list: readonly BoardSkill[]) => (
    <div className="flex flex-wrap items-baseline gap-x-3">
      <h2 className="text-lg font-black text-ink">{title}</h2>
      <span className="text-sm text-muted">{t("admin.skillBoard.someOf", { count: list.filter((s) => s.published).length, total: list.length })}</span>
    </div>
  );

  const courses = rows.filter((s) => s.grade !== undefined);
  const shownIds = new Set(shown.map((s) => s.id));
  const map = () => {
    const cols = [...new Set(courses.map((s) => s.grade!))].filter((g) => filter.grade === null || g === filter.grade).sort((a, b) => a - b);
    const lines = subjects.filter((subject) => courses.some((s) => s.subjectId === subject.id && shownIds.has(s.id)));
    const wide = shown.filter((s) => s.grade === undefined);
    const sections = [
      ...GAME_KINDS.map((kind) => ({ title: `${t("learnHub.games")}: ${t(`learnHub.gameKind.${kind}`)}`, list: wide.filter((s) => s.game === kind) })),
      { title: t("admin.skillBoard.severalGrades"), list: wide.filter((s) => !s.game) },
    ].filter((section) => section.list.length);
    // Previous and Next follow the page: along each line of the map, then down the sections.
    const order = [
      ...lines.flatMap((line) => cols.flatMap((g) => courses.filter((s) => s.subjectId === line.id && s.grade === g && shownIds.has(s.id)))),
      ...sections.flatMap((section) => section.list),
    ].map((s) => s.id);
    return (
      <>
        {lines.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-black text-ink">{t("admin.skillBoard.coursesByGrade")}</h2>
            <div className={themeSystem.card("default", "overflow-x-auto p-2")}>
              <table className="w-full table-fixed border-separate border-spacing-2 text-left" style={{ minWidth: 110 + cols.length * 160 }}>
                <thead>
                  <tr className="align-bottom">
                    <td className="sticky left-0 z-[1] w-24 bg-white dark:bg-slate-900" />
                    {cols.map((g) => {
                      const list = courses.filter((s) => s.grade === g), drafts = list.filter((s) => !s.published);
                      return (
                        <th key={g} scope="col" className="space-y-2 pb-1 font-normal">
                          <span className="flex items-center gap-2 font-black text-ink"><UIGradeIcon grade={g} className="size-7" />{gradeName(t, g)}</span>
                          <span className="block text-xs text-muted">{t("admin.skillBoard.someOf", { count: list.length - drafts.length, total: list.length })}</span>
                          {canPublish && (
                            <UIButton size="sm" className="w-full" variant={drafts.length ? "primary" : "secondary"} disabled={list.some((s) => busy.has(s.id))}
                              aria-label={t(drafts.length ? "admin.skillBoard.publishGrade" : "admin.skillBoard.draftGrade", { grade: gradeName(t, g), count: drafts.length })}
                              onClick={() => setAsk(drafts.length ? { ids: drafts.map((s) => s.id), published: true } : { ids: list.map((s) => s.id), published: false })}>
                              {drafts.length ? t("admin.skillBoard.publishCount", { count: drafts.length }) : t("admin.skillBoard.moveToDraft")}
                            </UIButton>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.id}>
                      <th scope="row" className="sticky left-0 z-[1] bg-white pr-1 text-sm font-bold text-ink dark:bg-slate-900">{line.name}</th>
                      {cols.map((g) => {
                        const all = courses.filter((s) => s.subjectId === line.id && s.grade === g), list = all.filter((s) => shownIds.has(s.id));
                        return (
                          <td key={g} className="h-px align-top">
                            {list.map((s) => (
                              <button key={s.id} type="button" onClick={() => onOpen(s.id, order)} aria-label={s.title}
                                className={`flex h-full w-full flex-col justify-between gap-2 rounded-2xl border-2 p-2.5 text-left transition hover:border-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${s.published ? "border-emerald-200 bg-emerald-50 dark:border-emerald-800/60 dark:bg-emerald-950/40" : "border-dashed border-line bg-surface"}`}>
                                <span className="flex min-w-0 items-center gap-2">{thumb(s.id)}<span className="min-w-0 text-sm font-bold text-ink">{skillOf(s.id).skill.manifest.grade === undefined ? s.title : s.title.split(" · ")[0]}</span></span>
                                <span className="flex flex-wrap items-center justify-between gap-x-2"><StatusMark published={s.published} /><span className="text-xs text-muted">{t("admin.skillBoard.lessonCount", { count: s.lessons })}</span>{offMark(s.id)}</span>
                              </button>
                            ))}
                            {!list.length && <span className="grid h-full min-h-20 place-items-center rounded-2xl border-2 border-dashed border-line p-2 text-center text-xs text-muted">{t(all.length ? "admin.skillBoard.filteredOut" : "admin.skillBoard.noCourse")}</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {sections.map(({ title, list }) => (
          <section key={title} className="space-y-3">
            {heading(title, list)}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3">
              {list.map((s) => (
                <button key={s.id} type="button" onClick={() => onOpen(s.id, order)} className={themeSystem.card("interactive", "flex min-w-0 items-center gap-3 p-3 text-left")}>
                  {thumb(s.id)}
                  <span className="flex min-w-0 flex-col gap-0.5"><span className="truncate font-bold text-ink">{s.title}</span><StatusMark published={s.published} />{offMark(s.id)}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </>
    );
  };

  const COLS = "grid items-center gap-3 px-3 sm:px-4 grid-cols-[auto_auto_minmax(0,1fr)_auto] lg:grid-cols-[1.5rem_3rem_minmax(0,2fr)_minmax(0,1fr)_5rem_5rem_9rem]";
  const list = () => {
    const groups = groupBoard(shown, group, subjects.map((s) => s.id));
    const order = groups.flatMap((g) => g.skills.map((s) => s.id));
    const names: Record<string, string> = { several: t("admin.skillBoard.severalGrades"), published: t("admin.skillBoard.published"), draft: t("admin.skillBoard.draft"), all: t("admin.skillBoard.allSkills") };
    const pages = Math.max(1, Math.ceil(order.length / PAGE_SIZE)), at = Math.min(page, pages);
    const onPage = new Set(order.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE));
    const sections = groups.filter(({ skills }) => skills.some((s) => onPage.has(s.id))).map(({ key, skills: whole }) => {
      const skills = whole.filter((s) => onPage.has(s.id));
      const title = group === "subject" ? subjectName(key) : names[key] ?? gradeName(t, Number(key));
      const all = skills.every((s) => picked.has(s.id));
      return (
        <section key={key} className="space-y-3">
          {/* The count is the whole group's, even when it runs over two pages. */}
          {heading(title, whole)}
          <div className={themeSystem.card("default", "overflow-hidden")}>
            <div className={`${COLS} min-h-11 border-b border-line bg-surface-muted text-xs font-bold text-muted`}>
              {canPublish ? (
                <input type="checkbox" className="size-5 accent-indigo-600" checked={all} aria-label={t("admin.skillBoard.selectAll", { name: title })}
                  onChange={() => setPicked((now) => { const next = new Set(now); skills.forEach((s) => (all ? next.delete(s.id) : next.add(s.id))); return next; })} />
              ) : <span />}
              <span className="lg:hidden">{canPublish && t("admin.skillBoard.selectAllShort")}</span><span className="hidden lg:block" />
              <span className="hidden lg:block">{t("admin.skillBoard.skill")}</span>
              <span className="hidden lg:block">{t(group === "subject" ? "admin.skillBoard.grade" : "admin.skillBoard.subject")}</span>
              <span className="hidden lg:block">{t("admin.skillBoard.lessons")}</span>
              <span className="hidden lg:block">{t("admin.skillBoard.learners")}</span>
              <span className="hidden lg:block">{t("admin.skillBoard.status")}</span>
            </div>
            <ul>
              {skills.map((s) => (
                <li key={s.id} className={`${COLS} border-b border-line py-2 last:border-0 ${picked.has(s.id) ? "bg-indigo-50 dark:bg-indigo-950/40" : ""}`}>
                  {canPublish ? (
                    <input type="checkbox" className="size-5 accent-indigo-600" checked={picked.has(s.id)} aria-label={t("admin.skillBoard.select", { name: s.title })}
                      onChange={() => setPicked((now) => { const next = new Set(now); if (!next.delete(s.id)) next.add(s.id); return next; })} />
                  ) : <span />}
                  {thumb(s.id)}
                  <button type="button" onClick={() => onOpen(s.id, order)} className="min-h-11 min-w-0 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
                    <span className="block font-bold text-ink hover:underline">{s.title}</span>
                    <span className="block text-xs text-muted">
                      <span className="lg:hidden">{t("admin.skillBoard.lessonCount", { count: s.lessons })} · </span>
                      {t("admin.skillBoard.ages", { from: s.ages[0], to: s.ages[1] })}{s.game && ` · ${t(`learnHub.gameKind.${s.game}`)}`}
                    </span>
                    {offMark(s.id)}
                  </button>
                  <span className="hidden text-sm text-muted lg:block">{group === "subject" ? (s.grade === undefined ? t("admin.skillBoard.severalGrades") : gradeName(t, s.grade)) : subjectName(s.subjectId)}</span>
                  <span className="hidden text-sm tabular-nums text-ink lg:block">{s.lessons}</span>
                  <span className="hidden text-sm tabular-nums text-ink lg:block">{s.learners ?? "–"}</span>
                  <span className="flex min-h-11 items-center gap-2">
                    {canPublish && <UIToggle tone="emerald" checked={s.published} disabled={busy.has(s.id)} label={t("admin.skillBoard.publishName", { name: s.title })} onChange={() => onPublish([s.id], !s.published)} />}
                    <span className={canPublish ? "hidden lg:block" : ""}><StatusMark published={s.published} /></span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    });
    return (
      <>
        {sections}
        {pages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-muted">{t("admin.skillBoard.range", { from: (at - 1) * PAGE_SIZE + 1, to: Math.min(at * PAGE_SIZE, order.length), total: order.length })}</span>
            <UIPagination page={at} pages={pages} onPage={turnTo} />
          </div>
        )}
      </>
    );
  };

  const select = (label: string, value: string, onValue: (value: string) => void, options: [string, string][]) => (
    <UISelect aria-label={label} value={value} onChange={(e) => onValue(e.target.value)} className="!w-auto max-w-full text-sm font-bold">
      {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </UISelect>
  );

  return (
    <div className={`space-y-6 ${pickedShown.length ? "pb-32" : ""}`}>
      <div ref={top} className="scroll-mt-24 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <UISearchInput className="min-w-56 flex-1" label={t("admin.skillBoard.search")} value={filter.query} onChange={(e) => change({ query: e.target.value })} />
          <UITabs label={t("admin.skillBoard.view")} value={view} onChange={showView} items={[
            { id: "map", label: t("admin.skillBoard.map"), icon: <LayoutGrid /> },
            { id: "list", label: t("admin.skillBoard.list"), icon: <List /> },
          ]} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <UITabs<BoardStatus> label={t("admin.skillBoard.status")} value={filter.status} onChange={(status) => change({ status })} items={[
            { id: "all", label: t("admin.skillBoard.all"), count: beforeStatus.length },
            { id: "published", label: t("admin.skillBoard.published"), count: publishedCount },
            { id: "draft", label: t("admin.skillBoard.draft"), count: beforeStatus.length - publishedCount },
          ]} />
          {select(t("admin.skillBoard.subject"), filter.subject, (subject) => change({ subject }), [["all", t("admin.skillBoard.allSubjects")], ...subjects.map((s): [string, string] => [s.id, s.name])])}
          {select(t("admin.skillBoard.grade"), String(filter.grade ?? "all"), (g) => change({ grade: g === "all" ? null : Number(g) }), [["all", t("admin.skillBoard.allGrades")], ...grades.map((g): [string, string] => [String(g), gradeName(t, g)])])}
          {view === "list" && select(t("admin.skillBoard.groupLabel"), group, (g) => fresh(setGroup)(g as BoardGroup), (["subject", "grade", "status", "none"] as const).map((g): [string, string] => [g, t(`admin.skillBoard.group.${g}`)]))}
          {view === "list" && select(t("admin.skillBoard.sortLabel"), sort, (s) => fresh(setSort)(s as BoardSort), (["name", "newest", "learners", "lessons"] as const).map((s): [string, string] => [s, t(`admin.skillBoard.sort.${s}`)]))}
          {filtered && <UIButton size="sm" variant="ghost" onClick={() => replaceFilter(NO_FILTER)}>{t("admin.skillBoard.clear")}</UIButton>}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className={themeSystem.card("default", "space-y-3 p-10 text-center")}>
          <p className="font-bold text-ink">{t("admin.skillBoard.nothing")}</p>
          <UIButton size="sm" variant="secondary" onClick={() => replaceFilter(NO_FILTER)}>{t("admin.skillBoard.clear")}</UIButton>
        </div>
      ) : view === "map" ? map() : list()}

      {view === "list" && pickedShown.length > 0 && !ask && (
        <UIFloatingBar label={t("admin.skillBoard.withSelected")}>
          <span>{t("admin.skillBoard.selected", { count: pickedShown.length })}</span>
          {toPublish.length > 0 && <UIButton size="sm" onClick={() => setAsk({ ids: toPublish.map((s) => s.id), published: true })}>{t("admin.skillBoard.publishCount", { count: toPublish.length })}</UIButton>}
          {toDraft.length > 0 && <UIButton size="sm" variant="secondary" onClick={() => setAsk({ ids: toDraft.map((s) => s.id), published: false })}>{t("admin.skillBoard.draftCount", { count: toDraft.length })}</UIButton>}
          {select(t("admin.skillBoard.changeSubject"), "", (id) => { if (id) { onSubject(pickedShown.map((s) => s.id), id); setPicked(new Set()); } }, [["", t("admin.skillBoard.changeSubject")], ...subjects.map((s): [string, string] => [s.id, s.name])])}
          <UIButton size="sm" variant="ghost" onClick={() => setPicked(new Set())}>{t("common.cancel")}</UIButton>
        </UIFloatingBar>
      )}

      {ask && (
        <UIModal isOpen onClose={() => setAsk(null)} title={t(ask.published ? "admin.skillBoard.askPublish" : "admin.skillBoard.askDraft", { count: ask.ids.length })}
          footer={<>
            <UIButton size="sm" variant="secondary" onClick={() => setAsk(null)}>{t("common.cancel")}</UIButton>
            <UIButton size="sm" autoFocus onClick={() => { onPublish(ask.ids, ask.published); setAsk(null); setPicked(new Set()); }}>{t(ask.published ? "admin.skillBoard.publish" : "admin.skillBoard.moveToDraft")}</UIButton>
          </>}>
          <p className="text-sm text-body">{t(ask.published ? "admin.skillBoard.askPublishHelp" : "admin.skillBoard.askDraftHelp")}</p>
          <ul className="mt-4 space-y-2">
            {ask.ids.map((id) => <li key={id} className="flex items-center gap-3 font-bold text-ink">{thumb(id)}{rows.find((s) => s.id === id)?.title}</li>)}
          </ul>
        </UIModal>
      )}
    </div>
  );
};
