/**
 * The path Studio: a language course's units, each unit's stops, and each
 * stop's content (docs/LANGUAGE_PATH_PLAN.md).
 *
 * Course → units in order (add, rename, reorder, tag with the curriculum they
 * cover, put live) → a unit's stops (add, reorder, remove) → one stop, whose
 * steps are chosen here and whose every item — the sounds, each word, each
 * sentence — has its own "OK" switch for the reader who checks it. Changing an
 * item's text turns its OK off again. Editors do all of this; only the owner
 * puts a unit or a stop live, and a stop only when every item in it is OK.
 */

import React, { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Settings2, Sparkles, ListChecks, Plus, Save, Send, Trash2, Undo2, Volume2 } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIInput, UISectionHeader, UITextarea, UIToggle } from "../../components/ui";
import { messageOf } from "../../rebus/studio/useStudioAction";
import { PicturePicker } from "./PicturePicker";
import { ClipControls, CourseLanguageContext, geminiClip, speak, useCourseLanguage } from "./ClipControls";
import { CourseEditor } from "./CourseEditor";
import { languageName } from "../languages";
import { letterById } from "../letters";
import { STEPS, checkedCount, defaultSteps, emptyDraft, parseTiles, tilesText, type PathMeet, type PathSentence, type PathWord, type StepKind, type StopDraft } from "../content";
import { PathStudioAPI, type StudioCourse, type StudioStop, type StudioUnit, type UnitIn, type UnitTagIn } from "./studioApi";

type Word = PathWord & { ok: boolean };
type Sentence = PathSentence & { ok: boolean };
type Meet = PathMeet & { ok: boolean };

/** A new Khmer text means a new reading: a recording of the old one no longer fits. */
const dropStaleAudio = <T extends { km: string; audio?: string | null }>(item: T, patch: Partial<T>): Partial<T> => ("km" in patch && patch.km !== item.km ? { ...patch, audio: null } : patch);

const STOP_ID = /^[a-z0-9]{1,12}$/;
const isCheck = (id: string) => id.startsWith("check-");
/** What a stop shows in lists: its letter, its symbol, or its id until it has one. */
const symbolOf = (id: string, row: StudioStop | undefined) => letterById(id)?.letter || row?.draft.meet?.symbol || id;
/** A stop's name in lists: its letter, its book lesson (g1l040 is the Grade 1 book's lesson 42), else its id. */
const stopName = (id: string, t: (key: string, values?: Record<string, string>) => string) => {
  if (isCheck(id)) return t("khmerPathStudio.checkStop");
  const letter = letterById(id);
  if (letter) return t("khmerPathStudio.letter", { letter: letter.letter });
  const lesson = id.match(/^g1l(\d{3})$/);
  return lesson ? t("khmerPathStudio.bookLesson", { n: String(Number(lesson[1]) + 2) }) : id;
};

/** A unit's title in the Studio's language, else any it has. */
const titleOf = (title: Record<string, string>, lang: string) => title[lang] || Object.values(title).find(Boolean) || "";

/** How a curriculum is written: its own spelling, not shouted. */
const FRAMEWORKS: Record<string, string> = { moeys: "MoEYS", cambridge: "Cambridge" };
const tagText = (tag: UnitTagIn) => [FRAMEWORKS[tag.framework] ?? tag.framework, tag.stage, tag.code].filter(Boolean).join(" ");

/** The badge for a stop in the list: where it stands, in words (never colour alone). */
function statusOf(
  row: StudioStop | undefined,
  problems: string[] | undefined,
): {
  key: string;
  values?: Record<string, string>;
  variant: "neutral" | "primary" | "success" | "info";
} {
  if (!row) return { key: "khmerPathStudio.status.empty", variant: "neutral" };
  if (row.publishedRev && !row.changed)
    return {
      key: "khmerPathStudio.status.live",
      values: { rev: String(row.publishedRev) },
      variant: "success",
    };
  if (row.publishedRev && row.changed) return { key: "khmerPathStudio.status.changed", variant: "info" };
  if (problems && problems.length === 0) return { key: "khmerPathStudio.status.ready", variant: "primary" };
  const { ok, total } = checkedCount(row.draft);
  return {
    key: "khmerPathStudio.status.checked",
    values: { ok: String(ok), total: String(total) },
    variant: "neutral",
  };
}

export const KhmerPathStudio: React.FC = () => {
  const { t, language: lang } = useT();
  const [courses, setCourses] = useState<StudioCourse[] | null>(null);
  const [course, setCourse] = useState<string | null>(null);
  const [units, setUnits] = useState<StudioUnit[] | null>(null);
  const [canPublish, setCanPublish] = useState(false);
  const [unitId, setUnitId] = useState<string | null>(null);
  /** The course whose settings are open, or "new" for a new course. */
  const [settings, setSettings] = useState<string | null>(null);
  const [error, setError] = useState("");

  const refreshCourses = useCallback(async () => {
    try {
      const r = await PathStudioAPI.courses();
      setCourses(r.courses);
      setCanPublish(r.canPublish);
      return r.courses;
    } catch (e) {
      setError(messageOf(e));
      return null;
    }
  }, []);
  useEffect(() => {
    // One course: straight to its units, as before there were more.
    void refreshCourses().then((list) => {
      if (list?.length === 1) setCourse(list[0].id);
    });
  }, [refreshCourses]);
  const info = courses?.find((c) => c.id === course) ?? null;
  const language = info?.language ?? course ?? "km";

  const refreshUnits = useCallback(async () => {
    if (!course) return;
    try {
      const r = await PathStudioAPI.units(course);
      setUnits(r.units);
      setError("");
    } catch (e) {
      setError(messageOf(e));
    }
  }, [course]);
  useEffect(() => {
    void refreshUnits();
  }, [refreshUnits]);

  const unit = units?.find((u) => u.id === unitId) ?? null;
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [unitId, course, settings]);

  /** Swap a unit with its neighbour, and save both. */
  const move = async (i: number, by: -1 | 1) => {
    if (!units || !course) return;
    const a = units[i];
    const b = units[i + by];
    if (!b) return;
    try {
      await PathStudioAPI.saveUnit(course, a.id, {
        title: a.title,
        stops: a.stops,
        tags: a.tags,
        order: b.order,
      });
      await PathStudioAPI.saveUnit(course, b.id, {
        title: b.title,
        stops: b.stops,
        tags: b.tags,
        order: a.order,
      });
      await refreshUnits();
    } catch (e) {
      setError(messageOf(e));
    }
  };

  const addUnit = async () => {
    if (!units || !course) return;
    const n = Math.max(0, ...units.map((u) => Number(u.id.match(/-u(\d+)/)?.[1] ?? 0))) + 1;
    const order = Math.max(0, ...units.map((u) => u.order)) + 1;
    try {
      await PathStudioAPI.saveUnit(course, `${course}-u${n}`, {
        title: { [info?.helper ?? "en"]: t("khmerPathStudio.unit.newTitle", { n: String(n) }) },
        order,
        stops: [],
        tags: [],
      });
      await refreshUnits();
      setUnitId(`${course}-u${n}`);
    } catch (e) {
      setError(messageOf(e));
    }
  };

  return (
    <CourseLanguageContext.Provider value={language}>
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <UISectionHeader title={t("khmerPathStudio.title")} subtitle={t("khmerPathStudio.subtitle")} icon={<ListChecks className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />} />
      {error && (
        <p role="alert" className={themeSystem.flash("error")}>
          {error}
        </p>
      )}

      {settings ? (
        <CourseEditor
          key={settings}
          course={settings === "new" ? null : (courses?.find((c) => c.id === settings) ?? null)}
          canPublish={canPublish}
          onBack={() => setSettings(null)}
          onSaved={async (saved) => {
            await refreshCourses();
            if (settings === "new") {
              setSettings(null);
              setUnitId(null);
              setUnits(null);
              setCourse(saved.id);
            }
          }}
        />
      ) : !course ? (
        <section className="space-y-3" aria-label={t("khmerPathStudio.course.list")}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {(courses ?? []).map((c) => (
              <li key={c.id} className={themeSystem.card("default", "flex items-center gap-2 p-3")}>
                <button type="button" onClick={() => setCourse(c.id)} className="min-w-0 flex-1 text-left">
                  <span lang={c.language} className="block truncate text-lg font-black text-ink">
                    {titleOf(c.title, lang) || languageName(c.language)}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    <span className={themeSystem.badge(c.published ? "success" : "neutral")}>{c.published ? t("khmerPathStudio.unit.live") : t("khmerPathStudio.unit.notLive")}</span>
                    <span className={themeSystem.badge("info")}>{languageName(c.language)}</span>
                  </span>
                </button>
                <button type="button" aria-label={t("khmerPathStudio.course.settingsOf", { course: titleOf(c.title, lang) || c.id })} onClick={() => setSettings(c.id)} className={themeSystem.button("ghost", "icon")}>
                  <Settings2 className="h-5 w-5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <UIButton variant="secondary" icon={<Plus />} onClick={() => setSettings("new")} disabled={!courses}>
            {t("khmerPathStudio.course.add")}
          </UIButton>
        </section>
      ) : unit ? (
        <UnitEditor key={unit.id} course={course} unit={unit} canPublish={canPublish} onBack={() => setUnitId(null)} onChanged={refreshUnits} />
      ) : (
        <section className="space-y-3" aria-label={t("khmerPathStudio.units")}>
          <div className="flex flex-wrap items-center gap-2">
            <UIButton
              variant="ghost"
              icon={<Undo2 />}
              onClick={() => {
                setCourse(null);
                setUnits(null);
              }}
            >
              {t("khmerPathStudio.course.all")}
            </UIButton>
            <h2 lang={language} className="min-w-0 flex-1 truncate text-xl font-black text-ink">
              {info ? titleOf(info.title, lang) || languageName(info.language) : course}
            </h2>
            <UIButton variant="ghost" icon={<Settings2 />} onClick={() => setSettings(course)}>
              {t("khmerPathStudio.course.settings")}
            </UIButton>
          </div>
          <ol className="space-y-2">
            {(units ?? []).map((u, i) => (
              <li key={u.id} className={themeSystem.card("default", "flex items-center gap-3 p-3")}>
                <span className="w-8 shrink-0 text-center font-mono text-sm font-black text-muted">{i + 1}</span>
                <button type="button" onClick={() => setUnitId(u.id)} className="min-w-0 flex-1 text-left">
                  <span lang={language} className="block truncate text-lg font-black text-ink">
                    {titleOf(u.title, lang) || u.id}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    <span className={themeSystem.badge(u.published ? "success" : "neutral")}>{u.published ? t("khmerPathStudio.unit.live") : t("khmerPathStudio.unit.notLive")}</span>
                    <span className={themeSystem.badge("neutral")}>
                      {t("khmerPathStudio.unit.stopCount", {
                        n: String(u.stops.length),
                      })}
                    </span>
                    {u.tags.map((tag, k) => (
                      <span key={k} className={themeSystem.badge("info")}>
                        {tagText(tag)}
                      </span>
                    ))}
                  </span>
                </button>
                <button type="button" aria-label={t("khmerPathStudio.moveUp")} disabled={i === 0} onClick={() => void move(i, -1)} className={themeSystem.button("ghost", "icon")}>
                  <ArrowUp className="h-5 w-5" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={t("khmerPathStudio.moveDown")}
                  disabled={i === (units?.length ?? 0) - 1}
                  onClick={() => void move(i, 1)}
                  className={themeSystem.button("ghost", "icon")}
                >
                  <ArrowDown className="h-5 w-5" aria-hidden />
                </button>
              </li>
            ))}
          </ol>
          <UIButton variant="secondary" icon={<Plus />} onClick={() => void addUnit()} disabled={!units}>
            {t("khmerPathStudio.unit.add")}
          </UIButton>
        </section>
      )}
    </div>
    </CourseLanguageContext.Provider>
  );
};

/* ------------------------------------------------------------------ unit */

const UnitEditor: React.FC<{
  course: string;
  unit: StudioUnit;
  canPublish: boolean;
  onBack(): void;
  onChanged(): Promise<void>;
}> = ({ course, unit, canPublish, onBack, onChanged }) => {
  const { t } = useT();
  const language = useCourseLanguage();
  const [form, setForm] = useState<UnitIn>({
    title: unit.title,
    order: unit.order,
    stops: unit.stops,
    tags: unit.tags,
  });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [rows, setRows] = useState<Map<string, StudioStop>>(new Map());
  const [problems, setProblems] = useState<Record<string, string[]>>({});
  const [openStop, setOpenStop] = useState<string | null>(null);
  const [newStop, setNewStop] = useState("");

  const loadStops = useCallback(async () => {
    try {
      const r = await PathStudioAPI.unitStops(course, unit.id);
      setRows(new Map(r.stops.map((s) => [s.id, s])));
      setProblems(r.problems);
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    }
  }, [course, unit.id]);
  useEffect(() => {
    void loadStops();
  }, [loadStops]);
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [openStop]);

  const edit = (patch: Partial<UnitIn>) => {
    setForm({ ...form, ...patch });
    setDirty(true);
    setMessage(null);
  };
  const editTag = (i: number, patch: Partial<UnitTagIn>) =>
    edit({
      tags: form.tags.map((tag, j) => (j === i ? { ...tag, ...patch } : tag)),
    });
  const moveStop = (i: number, by: -1 | 1) => {
    const stops = [...form.stops];
    [stops[i], stops[i + by]] = [stops[i + by], stops[i]];
    edit({ stops });
  };

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      setDirty(false);
      await onChanged();
      setMessage({ tone: "success", text: done });
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    } finally {
      setBusy(false);
    }
  };

  if (openStop) {
    return (
      <StopEditor
        key={openStop}
        course={course}
        stopId={openStop}
        title={
          isCheck(openStop)
            ? t("khmerPathStudio.check", {
                letters: titleOf(form.title, course),
              })
            : t("khmerPathStudio.letter", {
                letter: symbolOf(openStop, rows.get(openStop)),
              })
        }
        row={rows.get(openStop)}
        problems={problems[openStop]}
        canPublish={canPublish}
        onBack={() => setOpenStop(null)}
        onChanged={loadStops}
      />
    );
  }

  const newId = newStop.trim().toLowerCase();
  const canAdd = STOP_ID.test(newId) && !form.stops.includes(newId);
  const blockers = dirty ? [t("khmerPathStudio.saveFirst")] : unit.problems;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <UIButton variant="ghost" icon={<Undo2 />} onClick={onBack}>
          {t("khmerPathStudio.allUnits")}
        </UIButton>
        <h2 lang={language} className="text-xl font-black text-ink">
          {titleOf(form.title, course) || unit.id}
        </h2>
        <span className={themeSystem.badge(unit.published ? "success" : "neutral")}>{unit.published ? t("khmerPathStudio.unit.live") : t("khmerPathStudio.unit.notLive")}</span>
      </div>
      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={themeSystem.flash(message.tone)}>
          {message.text}
        </p>
      )}

      <section className={themeSystem.card("default", "space-y-3 p-4")}>
        <h3 className="font-black text-ink">{t("khmerPathStudio.unit.titles")}</h3>
        <div className="flex flex-wrap gap-3">
          {[course, "en"]
            .filter((v, i, a) => a.indexOf(v) === i)
            .map((code) => (
              <label key={code} className="min-w-48 flex-1">
                <span className={FIELD}>
                  {t("khmerPathStudio.unit.titleIn", {
                    lang: code.toUpperCase(),
                  })}
                </span>
                <UIInput lang={code} value={form.title[code] ?? ""} onChange={(e) => edit({ title: { ...form.title, [code]: e.target.value } })} />
              </label>
            ))}
        </div>
      </section>

      <section className={themeSystem.card("default", "space-y-3 p-4")}>
        <h3 className="font-black text-ink">{t("khmerPathStudio.unit.tags")}</h3>
        <p className="text-sm text-muted">{t("khmerPathStudio.unit.tagsHelp")}</p>
        {form.tags.map((tag, i) => (
          <div key={i} className="flex flex-wrap items-end gap-3">
            <label className="w-40">
              <span className={FIELD}>{t("khmerPathStudio.unit.framework")}</span>
              <select value={tag.framework} onChange={(e) => editTag(i, { framework: e.target.value })} className="block h-11 w-full rounded-xl border-2 border-line bg-surface px-3 text-ink">
                <option value="moeys">MoEYS</option>
                <option value="cambridge">Cambridge</option>
              </select>
            </label>
            <label className="w-28">
              <span className={FIELD}>{t("khmerPathStudio.unit.stage")}</span>
              <UIInput value={tag.stage} placeholder="Grade 1" onChange={(e) => editTag(i, { stage: e.target.value })} />
            </label>
            <label className="w-28">
              <span className={FIELD}>{t("khmerPathStudio.unit.code")}</span>
              <UIInput value={tag.code} placeholder="1Rw.01" onChange={(e) => editTag(i, { code: e.target.value })} />
            </label>
            <label className="min-w-48 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.unit.label")}</span>
              <UIInput value={tag.label} onChange={(e) => editTag(i, { label: e.target.value })} />
            </label>
            <UIButton size="sm" variant="ghost" icon={<Trash2 />} onClick={() => edit({ tags: form.tags.filter((_, j) => j !== i) })}>
              {t("khmerPathStudio.remove")}
            </UIButton>
          </div>
        ))}
        <UIButton
          size="sm"
          variant="secondary"
          icon={<Plus />}
          onClick={() =>
            edit({
              tags: [...form.tags, { framework: "cambridge", stage: "", code: "", label: "" }],
            })
          }
        >
          {t("khmerPathStudio.unit.addTag")}
        </UIButton>
      </section>

      <section className={themeSystem.card("default", "space-y-3 p-4")}>
        <h3 className="font-black text-ink">{t("khmerPathStudio.unit.stops")}</h3>
        <ol className="space-y-2">
          {form.stops.map((id, i) => {
            const row = rows.get(id);
            const status = statusOf(row, problems[id]);
            return (
              <li key={id} className="flex items-center gap-2 rounded-2xl border border-line p-2">
                <button type="button" onClick={() => setOpenStop(id)} disabled={dirty} className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-60">
                  <span lang={language} className="grid h-11 min-w-11 shrink-0 place-items-center rounded-xl bg-indigo-50 px-2 text-xl font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                    {isCheck(id) ? <ListChecks className="h-5 w-5" aria-hidden /> : symbolOf(id, row)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-black text-ink">{stopName(id, t)}</span>
                    <span className={themeSystem.badge(status.variant)}>{t(status.key, status.values)}</span>
                  </span>
                </button>
                <button type="button" aria-label={t("khmerPathStudio.moveUp")} disabled={i === 0} onClick={() => moveStop(i, -1)} className={themeSystem.button("ghost", "icon")}>
                  <ArrowUp className="h-5 w-5" aria-hidden />
                </button>
                <button type="button" aria-label={t("khmerPathStudio.moveDown")} disabled={i === form.stops.length - 1} onClick={() => moveStop(i, 1)} className={themeSystem.button("ghost", "icon")}>
                  <ArrowDown className="h-5 w-5" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={t("khmerPathStudio.unit.removeStop", { id })}
                  onClick={() => edit({ stops: form.stops.filter((s) => s !== id) })}
                  className={themeSystem.button("ghost", "icon")}
                >
                  <Trash2 className="h-5 w-5" aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
        {dirty ? <p className="text-sm text-muted">{t("khmerPathStudio.unit.saveToOpen")}</p> : null}
        <div className="flex flex-wrap items-end gap-2">
          <label className="w-48">
            <span className={FIELD}>{t("khmerPathStudio.unit.newStop")}</span>
            <UIInput value={newStop} placeholder="aa" onChange={(e) => setNewStop(e.target.value)} />
          </label>
          <UIButton
            size="sm"
            variant="secondary"
            icon={<Plus />}
            disabled={!canAdd}
            onClick={() => {
              edit({ stops: [...form.stops, newId] });
              setNewStop("");
            }}
          >
            {t("khmerPathStudio.unit.addStop")}
          </UIButton>
        </div>
        <p className="text-xs text-muted">{t("khmerPathStudio.unit.newStopHelp")}</p>
      </section>

      <section className={themeSystem.card("default", "space-y-3 p-4")}>
        {blockers.length ? (
          <div>
            <p className="font-black text-ink">{t("khmerPathStudio.notYet")}</p>
            <ul className="mt-1 list-disc pl-5 text-sm text-body">
              {blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <UIButton icon={<Save />} onClick={() => void act(() => PathStudioAPI.saveUnit(course, unit.id, form), t("khmerPathStudio.saved"))} disabled={busy || !dirty}>
            {t("khmerPathStudio.save")}
          </UIButton>
          {canPublish ? (
            unit.published ? (
              <UIButton variant="ghost" onClick={() => void act(() => PathStudioAPI.unpublishUnit(course, unit.id), t("khmerPathStudio.unit.unpublished"))} disabled={busy || dirty}>
                {t("khmerPathStudio.unpublish")}
              </UIButton>
            ) : (
              <UIButton
                variant="secondary"
                icon={<Send />}
                onClick={() => void act(() => PathStudioAPI.publishUnit(course, unit.id), t("khmerPathStudio.unit.published"))}
                disabled={busy || blockers.length > 0}
              >
                {t("khmerPathStudio.publish")}
              </UIButton>
            )
          ) : (
            <p className="self-center text-sm text-muted">{t("khmerPathStudio.ownerPublishes")}</p>
          )}
        </div>
      </section>
    </div>
  );
};

/* ------------------------------------------------------------------ editor */

const FIELD = "block text-xs font-bold text-muted";

const StopEditor: React.FC<{
  course: string;
  stopId: string;
  title: string;
  row: StudioStop | undefined;
  problems: string[] | undefined;
  canPublish: boolean;
  onBack(): void;
  onChanged(): Promise<void>;
}> = ({ course, stopId, title, row, problems, canPublish, onBack, onChanged }) => {
  const { t } = useT();
  const language = useCourseLanguage();
  const [draft, setDraft] = useState<StopDraft>(() => ({
    ...emptyDraft(),
    ...(row?.draft ?? {}),
  }));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [voicing, setVoicing] = useState<{ done: number; total: number } | null>(null);
  const [soundsText, setSoundsText] = useState(() => (row?.draft.sounds ?? []).join(" "));

  const change = (next: StopDraft) => {
    setDraft(next);
    setDirty(true);
    setMessage(null);
  };
  /** Editing an item's text means it has to be checked again. */
  const editWord = (list: "words" | "build", i: number, patch: Partial<Word>) =>
    change({
      ...draft,
      [list]: draft[list].map((w, j) =>
        j === i
          ? {
              ...w,
              ...dropStaleAudio(w, patch),
              ok: "ok" in patch ? Boolean(patch.ok) : false,
            }
          : w,
      ),
    });
  const editSentence = (i: number, patch: Partial<Sentence>) =>
    change({
      ...draft,
      sentences: draft.sentences.map((s, j) =>
        j === i
          ? {
              ...s,
              ...dropStaleAudio(s, patch),
              ok: "ok" in patch ? Boolean(patch.ok) : false,
            }
          : s,
      ),
    });
  /** Meeting the letter is one item: any change turns its OK off. */
  const meet: Meet = draft.meet ?? {
    name: "",
    hint: "",
    word: null,
    ok: false,
  };
  const editMeet = (patch: Partial<Meet>) =>
    change({
      ...draft,
      meet: {
        ...meet,
        ...patch,
        ok: "ok" in patch ? Boolean(patch.ok) : false,
      },
    });
  const editMeetWord = (patch: Partial<PathWord>) => {
    const word: PathWord = meet.word ?? {
      km: "",
      say: "",
      en: "",
      picture: null,
      tiles: [],
    };
    editMeet({ word: { ...word, ...dropStaleAudio(word, patch) } });
  };

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      setDirty(false);
      await onChanged();
      setMessage({ tone: "success", text: done });
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    } finally {
      setBusy(false);
    }
  };
  const save = () => act(() => PathStudioAPI.saveStop(course, stopId, draft), t("khmerPathStudio.saved"));
  const publish = () => act(() => PathStudioAPI.publishStop(course, stopId), t("khmerPathStudio.published"));
  const unpublish = () => act(() => PathStudioAPI.unpublishStop(course, stopId), t("khmerPathStudio.unpublished"));
  // The steps chosen here, else the stop's default; what the editor shows follows them.
  const steps: StepKind[] = draft.steps?.length ? draft.steps : defaultSteps(isCheck(stopId));
  const has = (step: StepKind) => steps.includes(step);
  /** A recording changes only the item's audio: its OK stays (the text is what was checked). */
  type Spot = { list: "words" | "build"; i: number } | { list: "sentences"; i: number } | { list: "meet" } | { list: "sound"; s: string };
  const setAudio = (spot: Spot, audio: string | null) => {
    setDraft((d) => {
      if (spot.list === "sound") {
        const soundAudio = { ...(d.soundAudio ?? {}) };
        if (audio) soundAudio[spot.s] = audio;
        else delete soundAudio[spot.s];
        return { ...d, soundAudio };
      }
      if (spot.list === "meet") return d.meet?.word ? { ...d, meet: { ...d.meet, word: { ...d.meet.word, audio } } } : d;
      if (spot.list === "sentences") return { ...d, sentences: d.sentences.map((x, j) => (j === spot.i ? { ...x, audio } : x)) };
      const list = spot.list;
      return { ...d, [list]: d[list].map((w, j) => (j === spot.i ? { ...w, audio } : w)) };
    });
    setDirty(true);
    setMessage(null);
  };
  /** Every item in this stop that has text and no recording yet, in the order the Studio shows them. */
  const unvoiced: { spot: Spot; text: string }[] = [
    ...(has("meet") && meet.word?.km && !meet.word.audio ? [{ spot: { list: "meet" } as Spot, text: meet.word.km }] : []),
    ...(has("read") && !isCheck(stopId) ? draft.sounds.filter((x) => !draft.soundAudio?.[x]).map((x) => ({ spot: { list: "sound", s: x } as Spot, text: x })) : []),
    ...draft.words.flatMap((w, i) => (w.km && !w.audio ? [{ spot: { list: "words", i } as Spot, text: w.km }] : [])),
    ...draft.build.flatMap((w, i) => (w.km && !w.audio ? [{ spot: { list: "build", i } as Spot, text: w.km }] : [])),
    ...draft.sentences.flatMap((x, i) => (x.km && !x.audio ? [{ spot: { list: "sentences", i } as Spot, text: x.km }] : [])),
  ];
  const voiceMissing = async () => {
    const todo = unvoiced;
    setVoicing({ done: 0, total: todo.length });
    try {
      for (const [n, item] of todo.entries()) {
        setAudio(item.spot, await geminiClip(item.text, language));
        setVoicing({ done: n + 1, total: todo.length });
      }
      setMessage({ tone: "success", text: t("khmerPathStudio.voice.madeAll", { n: String(todo.length) }) });
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    } finally {
      setVoicing(null);
    }
  };
  const toggleStep = (step: StepKind) =>
    change({
      ...draft,
      steps: STEPS.filter((x) => (x === step ? !has(x) : has(x))),
    });

  const { ok, total } = checkedCount(draft);
  /** After reading the whole stop: every item OK at once (then Save). */
  const markAllOk = () =>
    change({
      ...draft,
      soundsOk: draft.sounds.length > 0 || draft.soundsOk,
      words: draft.words.map((w) => ({ ...w, ok: true })),
      build: draft.build.map((w) => ({ ...w, ok: true })),
      sentences: draft.sentences.map((x) => ({ ...x, ok: true })),
      meet: draft.meet ? { ...draft.meet, ok: true } : draft.meet,
    });
  const blockers = dirty ? [t("khmerPathStudio.saveFirst")] : (problems ?? (row ? [] : [t("khmerPathStudio.status.empty")]));

  const wordRows = (list: "words" | "build") => (
    <div className="space-y-3">
      {draft[list].map((w, i) => (
        <div key={i} className={themeSystem.card("default", "space-y-3 p-3")}>
          <div className="flex flex-wrap items-end gap-3">
            <PicturePicker value={w.picture} label={w.en || w.km} onChange={(picture) => editWord(list, i, { picture })} />
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.khmer")}</span>
              <UIInput lang={language} value={w.km} onChange={(e) => editWord(list, i, { km: e.target.value })} className="text-xl" />
            </label>
            <button
              type="button"
              aria-label={t("khmerPathStudio.hear", { text: w.km })}
              onClick={() => void speak(w.km, language, w.audio ?? undefined)}
              disabled={!w.km}
              className={`${themeSystem.button("ghost", "icon")} ${w.audio ? "text-emerald-600" : ""}`}
            >
              <Volume2 className="h-5 w-5" aria-hidden />
            </button>
            <ClipControls text={w.km} audio={w.audio} onAudio={(a) => setAudio({ list, i }, a)} />
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.say")}</span>
              <UIInput value={w.say} onChange={(e) => editWord(list, i, { say: e.target.value })} />
            </label>
            <label className="min-w-32 flex-[2]">
              <span className={FIELD}>{t("khmerPathStudio.english")}</span>
              <UIInput value={w.en} onChange={(e) => editWord(list, i, { en: e.target.value })} />
            </label>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-32 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.tiles")}</span>
              <UIInput
                lang={language}
                defaultValue={tilesText(w.tiles)}
                onBlur={(e) => {
                  const tiles = parseTiles(e.target.value);
                  if (tiles.join("|") !== w.tiles.join("|")) editWord(list, i, { tiles });
                }}
              />
            </label>
            <OkSwitch ok={w.ok} onChange={() => editWord(list, i, { ok: !w.ok })} what={w.km} />
            <UIButton
              size="sm"
              variant="ghost"
              icon={<Trash2 />}
              onClick={() =>
                change({
                  ...draft,
                  [list]: draft[list].filter((_, j) => j !== i),
                })
              }
            >
              {t("khmerPathStudio.remove")}
            </UIButton>
          </div>
          {w.tiles.length > 0 && w.tiles.join("") !== w.km ? <p className="text-sm font-bold text-rose-600">{t("khmerPathStudio.tilesWrong")}</p> : null}
        </div>
      ))}
      <UIButton
        size="sm"
        variant="secondary"
        icon={<Plus />}
        onClick={() =>
          change({
            ...draft,
            [list]: [...draft[list], { km: "", say: "", en: "", picture: null, tiles: [], ok: false }],
          })
        }
      >
        {t("khmerPathStudio.addWord")}
      </UIButton>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <UIButton variant="ghost" icon={<Undo2 />} onClick={onBack}>
          {t("khmerPathStudio.backToUnit")}
        </UIButton>
        <h2 className="text-xl font-black text-ink">{title}</h2>
        <span className={themeSystem.badge(ok === total && total > 0 ? "success" : "neutral")}>
          {t("khmerPathStudio.status.checked", {
            ok: String(ok),
            total: String(total),
          })}
        </span>
        {row?.publishedRev ? (
          <span className={themeSystem.badge(row.changed ? "info" : "success")}>
            {row.changed
              ? t("khmerPathStudio.status.changed")
              : t("khmerPathStudio.status.live", {
                  rev: String(row.publishedRev),
                })}
          </span>
        ) : null}
      </div>

      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={themeSystem.flash(message.tone)}>
          {message.text}
        </p>
      )}

      <section className={themeSystem.card("default", "space-y-3 p-4")} aria-label={t("khmerPathStudio.steps.title")}>
        <h3 className="font-black text-ink">{t("khmerPathStudio.steps.title")}</h3>
        <p className="text-sm text-muted">{t("khmerPathStudio.steps.help")}</p>
        <div className="flex flex-wrap gap-2">
          {STEPS.map((step) => (
            <button
              key={step}
              type="button"
              aria-pressed={has(step)}
              onClick={() => toggleStep(step)}
              className={`rounded-xl border-2 px-3 py-1.5 text-sm font-black ${has(step) ? "border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" : "border-line text-muted"}`}
            >
              {t(`khmerPathStudio.steps.${step}`)}
            </button>
          ))}
        </div>
      </section>

      {!has("meet") && !letterById(stopId) && !isCheck(stopId) ? (
        <section className={themeSystem.card("default", "space-y-2 p-4")}>
          <label className="block w-40">
            <span className={FIELD}>{t("khmerPathStudio.meet.symbol")}</span>
            <UIInput lang={language} value={meet.symbol ?? ""} onChange={(e) => editMeet({ symbol: e.target.value })} className="text-xl" />
          </label>
          <p className="text-sm text-muted">{t("khmerPathStudio.meet.symbolHelp")}</p>
        </section>
      ) : null}

      {has("meet") ? (
        <section className={themeSystem.card("default", "space-y-3 p-4")} aria-label={t("khmerPathStudio.meet.title")}>
          <h3 className="font-black text-ink">{t("khmerPathStudio.meet.title")}</h3>
          <p className="text-sm text-muted">{t("khmerPathStudio.meet.help")}</p>
          <div className="flex flex-wrap items-end gap-3">
            {letterById(stopId) ? null : (
              <label className="w-28">
                <span className={FIELD}>{t("khmerPathStudio.meet.symbol")}</span>
                <UIInput lang={language} value={meet.symbol ?? ""} placeholder="ា" onChange={(e) => editMeet({ symbol: e.target.value })} className="text-xl" />
              </label>
            )}
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.meet.name")}</span>
              <UIInput value={meet.name} placeholder="kaw" onChange={(e) => editMeet({ name: e.target.value })} />
            </label>
            <label className="min-w-48 flex-[3]">
              <span className={FIELD}>{t("khmerPathStudio.meet.hint")}</span>
              <UIInput value={meet.hint} onChange={(e) => editMeet({ hint: e.target.value })} />
            </label>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <PicturePicker value={meet.word?.picture} label={meet.word?.en || meet.word?.km || ""} onChange={(picture) => editMeetWord({ picture })} />
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.meet.word")}</span>
              <UIInput lang={language} value={meet.word?.km ?? ""} onChange={(e) => editMeetWord({ km: e.target.value })} className="text-xl" />
            </label>
            <button
              type="button"
              aria-label={t("khmerPathStudio.hear", {
                text: meet.word?.km ?? "",
              })}
              onClick={() => meet.word && void speak(meet.word.km, language, meet.word.audio ?? undefined)}
              disabled={!meet.word?.km}
              className={`${themeSystem.button("ghost", "icon")} ${meet.word?.audio ? "text-emerald-600" : ""}`}
            >
              <Volume2 className="h-5 w-5" aria-hidden />
            </button>
            <ClipControls text={meet.word?.km ?? ""} audio={meet.word?.audio} onAudio={(a) => setAudio({ list: "meet" }, a)} />
            <label className="min-w-32 flex-[2]">
              <span className={FIELD}>{t("khmerPathStudio.english")}</span>
              <UIInput value={meet.word?.en ?? ""} onChange={(e) => editMeetWord({ en: e.target.value })} />
            </label>
            <OkSwitch ok={meet.ok} onChange={() => editMeet({ ok: !meet.ok })} what={t("khmerPathStudio.meet.title")} />
          </div>
        </section>
      ) : null}

      {!isCheck(stopId) && has("read") ? (
        <section className={themeSystem.card("default", "space-y-3 p-4")}>
          <h3 className="font-black text-ink">{t("khmerPathStudio.sounds")}</h3>
          <p className="text-sm text-muted">{t("khmerPathStudio.soundsHelp")}</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-48 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.sounds")}</span>
              <UIInput
                lang={language}
                value={soundsText}
                onChange={(e) => {
                  setSoundsText(e.target.value);
                  change({
                    ...draft,
                    sounds: parseTiles(e.target.value),
                    soundsOk: false,
                  });
                }}
                className="text-xl"
              />
            </label>
            <OkSwitch ok={draft.soundsOk} onChange={() => change({ ...draft, soundsOk: !draft.soundsOk })} what={t("khmerPathStudio.sounds")} />
          </div>
          <div className="flex flex-wrap gap-2">
            {draft.sounds.map((s) => (
              <span key={s} className="inline-flex items-center rounded-xl border-2 border-line pr-1">
                <button
                  type="button"
                  lang={language}
                  onClick={() => void speak(s, language, draft.soundAudio?.[s])}
                  className={`px-3 py-1 text-2xl font-bold ${draft.soundAudio?.[s] ? "text-emerald-700 dark:text-emerald-300" : "text-ink"}`}
                >
                  {s}
                </button>
                <ClipControls compact text={s} audio={draft.soundAudio?.[s]} onAudio={(a) => setAudio({ list: "sound", s }, a)} />
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {!isCheck(stopId) && (has("find") || has("read") || has("spell")) ? (
        <section className="space-y-3">
          <h3 className="font-black text-ink">{t("khmerPathStudio.words")}</h3>
          {wordRows("words")}
        </section>
      ) : null}
      {has("sentence") ? (
        <section className="space-y-3">
          <h3 className="font-black text-ink">{t("khmerPathStudio.sentences")}</h3>
          {draft.sentences.map((s, i) => (
            <div key={i} className={themeSystem.card("default", "space-y-3 p-3")}>
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-48 flex-[2]">
                  <span className={FIELD}>{t("khmerPathStudio.khmer")}</span>
                  <UIInput lang={language} value={s.km} onChange={(e) => editSentence(i, { km: e.target.value })} className="text-xl" />
                </label>
                <button
                  type="button"
                  aria-label={t("khmerPathStudio.hear", { text: s.km })}
                  onClick={() => void speak(s.km, language, s.audio ?? undefined)}
                  disabled={!s.km}
                  className={`${themeSystem.button("ghost", "icon")} ${s.audio ? "text-emerald-600" : ""}`}
                >
                  <Volume2 className="h-5 w-5" aria-hidden />
                </button>
                <ClipControls text={s.km} audio={s.audio} onAudio={(a) => setAudio({ list: "sentences", i }, a)} />
                <label className="min-w-48 flex-[2]">
                  <span className={FIELD}>{t("khmerPathStudio.english")}</span>
                  <UIInput value={s.en} onChange={(e) => editSentence(i, { en: e.target.value })} />
                </label>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-48 flex-[2]">
                  <span className={FIELD}>{t("khmerPathStudio.question")}</span>
                  <UIInput value={s.question} onChange={(e) => editSentence(i, { question: e.target.value })} />
                </label>
                <label className="min-w-32 flex-1">
                  <span className={FIELD}>{t("khmerPathStudio.choices")}</span>
                  <UIInput
                    lang={language}
                    defaultValue={s.choices.join(" · ")}
                    onBlur={(e) => {
                      const choices = parseTiles(e.target.value);
                      if (choices.join("|") !== s.choices.join("|"))
                        editSentence(i, {
                          choices,
                          answer: choices.includes(s.answer) ? s.answer : "",
                        });
                    }}
                  />
                </label>
                <label className="min-w-24">
                  <span className={FIELD}>{t("khmerPathStudio.answer")}</span>
                  <select
                    lang={language}
                    value={s.answer}
                    onChange={(e) => editSentence(i, { answer: e.target.value })}
                    className="block h-11 rounded-xl border-2 border-line bg-surface px-3 text-lg text-ink"
                  >
                    <option value="">—</option>
                    {s.choices.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <OkSwitch ok={s.ok} onChange={() => editSentence(i, { ok: !s.ok })} what={s.km} />
                <UIButton
                  size="sm"
                  variant="ghost"
                  icon={<Trash2 />}
                  onClick={() =>
                    change({
                      ...draft,
                      sentences: draft.sentences.filter((_, j) => j !== i),
                    })
                  }
                >
                  {t("khmerPathStudio.remove")}
                </UIButton>
              </div>
            </div>
          ))}
          <UIButton
            size="sm"
            variant="secondary"
            icon={<Plus />}
            onClick={() =>
              change({
                ...draft,
                sentences: [
                  ...draft.sentences,
                  {
                    km: "",
                    en: "",
                    question: "",
                    choices: [],
                    answer: "",
                    pictures: [],
                    ok: false,
                  },
                ],
              })
            }
          >
            {t("khmerPathStudio.addSentence")}
          </UIButton>
        </section>
      ) : null}
      {isCheck(stopId) && has("spell") ? (
        <section className="space-y-3">
          <h3 className="font-black text-ink">{t("khmerPathStudio.build")}</h3>
          {wordRows("build")}
        </section>
      ) : null}

      <section className={themeSystem.card("default", "space-y-2 p-4")}>
        <label className="block">
          <span className="font-black text-ink">{t("khmerPathStudio.note")}</span>
          <span className="mb-2 block text-sm text-muted">{t("khmerPathStudio.noteHelp")}</span>
          <UITextarea value={draft.note} rows={3} onChange={(e) => change({ ...draft, note: e.target.value })} />
        </label>
      </section>

      <section className={themeSystem.card("default", "space-y-3 p-4")}>
        {blockers.length ? (
          <div>
            <p className="font-black text-ink">{t("khmerPathStudio.notYet")}</p>
            <ul className="mt-1 list-disc pl-5 text-sm text-body">
              {blockers.slice(0, 6).map((b) => (
                <li key={b} lang={language}>
                  {b}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="flex items-center gap-2 font-black text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5" aria-hidden /> {t("khmerPathStudio.readyText")}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <UIButton icon={<Save />} onClick={() => void save()} disabled={busy || !dirty}>
            {t("khmerPathStudio.save")}
          </UIButton>
          {unvoiced.length || voicing ? (
            <UIButton variant="ghost" icon={<Sparkles />} onClick={() => void voiceMissing()} disabled={busy || voicing !== null}>
              {voicing ? t("khmerPathStudio.voice.making", { done: String(voicing.done), total: String(voicing.total) }) : t("khmerPathStudio.voice.makeMissing", { n: String(unvoiced.length) })}
            </UIButton>
          ) : null}
          {ok < total ? (
            <UIButton variant="ghost" icon={<CheckCircle2 />} onClick={markAllOk} disabled={busy}>
              {t("khmerPathStudio.markAllOk")}
            </UIButton>
          ) : null}
          {canPublish ? (
            <UIButton variant="secondary" icon={<Send />} onClick={() => void publish()} disabled={busy || blockers.length > 0}>
              {row?.publishedRev ? t("khmerPathStudio.publishAgain") : t("khmerPathStudio.publish")}
            </UIButton>
          ) : (
            <p className="self-center text-sm text-muted">{t("khmerPathStudio.ownerPublishes")}</p>
          )}
          {canPublish && row?.publishedRev ? (
            <UIButton variant="ghost" onClick={() => void unpublish()} disabled={busy}>
              {t("khmerPathStudio.unpublish")}
            </UIButton>
          ) : null}
        </div>
      </section>
    </div>
  );
};

const OkSwitch: React.FC<{ ok: boolean; onChange(): void; what: string }> = ({ ok, onChange, what }) => {
  const { t } = useT();
  return (
    <span className="flex items-center gap-2 pb-2">
      <UIToggle checked={ok} onChange={onChange} label={t("khmerPathStudio.okFor", { what })} tone="emerald" />
      <span className={`text-sm font-black ${ok ? "text-emerald-700 dark:text-emerald-300" : "text-muted"}`}>{ok ? t("khmerPathStudio.ok") : t("khmerPathStudio.notChecked")}</span>
    </span>
  );
};
