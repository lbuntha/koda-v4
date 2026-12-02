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
import { ArrowDown, ArrowUp, CheckCircle2, ImagePlus, Settings2, Sparkles, ListChecks, Plus, Save, Send, Trash2, Undo2, Volume2 } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIInput, UISectionHeader, UITextarea, UIToggle } from "../../components/ui";
import { messageOf } from "../../rebus/studio/useStudioAction";
import { PicturePicker } from "./PicturePicker";
import { ClipControls, CourseSettingsContext, geminiClip, speak, useCourseSettings } from "./ClipControls";
import { CourseEditor } from "./CourseEditor";
import { languageName } from "../languages";
import { letterById } from "../letters";
import { STEPS, checkedCount, defaultSteps, emptyDraft, parseTiles, tilesText, type Help, type HelpText, type PathMeet, type PathSentence, type PathWord, type StepKind, type StopDraft } from "../content";
import { normalizeDraft, splitTiles } from "../items";
import { isCheck, makePicture, missingPictures, missingVoices, picturePrompt, withAudio, withPicture, type VoiceSpot } from "./aiFill";
import { PathStudioAPI, type StudioCourse, type StudioStop, type StudioUnit, type UnitIn, type UnitTagIn } from "./studioApi";

type Word = PathWord & { ok: boolean };
type Sentence = PathSentence & { ok: boolean };
type Meet = PathMeet & { ok: boolean };

/** A new text means a new reading: a recording of the old one no longer fits. */
const dropStaleAudio = <T extends { text: string; audio?: string | null }>(item: T, patch: Partial<T>): Partial<T> => ("text" in patch && patch.text !== item.text ? { ...patch, audio: null } : patch);

const STOP_ID = /^[a-z0-9]{1,12}$/;
/** What a stop shows in lists: its symbol, a built-in letter, or its id until it has one. */
const symbolOf = (id: string, row: StudioStop | undefined) => row?.draft.symbol || letterById(id)?.letter || id;
/** A stop's name in lists: its title in the Studio's language, else in the course's, else its symbol or id. */
const stopName = (id: string, row: StudioStop | undefined, uiLang: string, courseLang: string, t: (key: string) => string) => {
  const title = row?.draft.title ?? {};
  return title[uiLang] || title[courseLang] || (isCheck(id) ? t("khmerPathStudio.checkStop") : symbolOf(id, row));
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
        title: { [info?.help[0] ?? lang]: t("khmerPathStudio.unit.newTitle", { n: String(n) }) },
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
    <CourseSettingsContext.Provider value={{ language, help: info?.help ?? ["en"], tiles: info?.tiles ?? "khmer", classes: info?.classes ?? [] }}>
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
    </CourseSettingsContext.Provider>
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
  const { t, language: lang } = useT();
  const { language, help: helpLangs } = useCourseSettings();
  const [voicing, setVoicing] = useState<{ k: number; n: number } | null>(null);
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
      // A draft saved before languages had their own help opens, and saves, in the shared shape.
      setRows(new Map(r.stops.map((s) => [s.id, { ...s, draft: normalizeDraft(s.draft) }])));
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

  /** The unit's stops with something to voice: Gemini reads them stop by stop, and each stop is saved as it is done. */
  const toVoice = form.stops.flatMap((id) => {
    const row = rows.get(id);
    const todo = row ? missingVoices(row.draft, id, language, helpLangs) : [];
    return row && todo.length ? [{ id, row, todo }] : [];
  });
  const voiceCount = toVoice.reduce((n, s) => n + s.todo.length, 0);
  const voiceUnit = async () => {
    setMessage(null);
    let made = 0;
    try {
      for (const [k, { id, row, todo }] of toVoice.entries()) {
        setVoicing({ k: k + 1, n: toVoice.length });
        let draft = row.draft;
        let failed: unknown = null;
        for (const item of todo) {
          try {
            draft = withAudio(draft, item.spot, await geminiClip(item.text, item.language), true);
            made++;
          } catch (e) {
            failed = e;
            break;
          }
        }
        // What was made before a failure is kept: the stop is saved either way.
        if (draft !== row.draft) await PathStudioAPI.saveStop(course, id, draft);
        if (failed) {
          setMessage({ tone: "error", text: t("khmerPathStudio.voice.unitFailed", { stop: stopName(id, row, lang, language, t), reason: messageOf(failed) }) });
          return;
        }
      }
      setMessage({ tone: "success", text: t("khmerPathStudio.voice.unitDone", { n: String(made) }) });
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    } finally {
      setVoicing(null);
      await loadStops();
    }
  };

  if (openStop) {
    return (
      <StopEditor
        key={openStop}
        course={course}
        stopId={openStop}
        title={stopName(openStop, rows.get(openStop), lang, language, t)}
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-black text-ink">{t("khmerPathStudio.unit.stops")}</h3>
          {voiceCount || voicing ? (
            <UIButton size="sm" variant="ghost" icon={<Sparkles />} onClick={() => void voiceUnit()} disabled={busy || voicing !== null}>
              {voicing ? t("khmerPathStudio.voice.unitMaking", { k: String(voicing.k), n: String(voicing.n) }) : t("khmerPathStudio.voice.makeUnit", { n: String(voiceCount) })}
            </UIButton>
          ) : null}
        </div>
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
                    <span className="block truncate font-black text-ink">{stopName(id, row, lang, language, t)}</span>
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
  const { t, language: uiLang } = useT();
  const { language, help: helpLangs, tiles: tileRule, classes } = useCourseSettings();
  const [draft, setDraft] = useState<StopDraft>(() => normalizeDraft({ ...emptyDraft(), ...(row?.draft ?? {}) }));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [voicing, setVoicing] = useState<{ done: number; total: number } | null>(null);
  const [picturing, setPicturing] = useState<{ done: number; total: number } | null>(null);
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
  const meet: Meet = draft.meet ?? { help: {}, word: null, ok: false };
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
    const word: PathWord = meet.word ?? { text: "", help: {}, picture: null, tiles: [] };
    editMeet({ word: { ...word, ...dropStaleAudio(word, patch) } });
  };

  /** The stop's own name, symbol and kind: not items a reader marks OK. */
  const editHead = (patch: Pick<StopDraft, "title" | "symbol" | "kind">) => change({ ...draft, ...patch });
  const titleLangs = [...new Set([language, ...helpLangs])];
  /** The name learners read for an item, for pictures and labels: the first help language's meaning, else its text. */
  const meaningOf = (item: { text: string; help: Help }) => (helpLangs[0] && item.help[helpLangs[0]]?.meaning) || item.text;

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
  /** A recording someone made keeps the item's OK (the text is what was checked); one Gemini made turns it off. */
  const setAudio = (spot: VoiceSpot, audio: string | null, ai = false) => {
    setDraft((d) => withAudio(d, spot, audio, ai));
    setDirty(true);
    setMessage(null);
  };
  /** Every text, sound and help meaning this stop shows with no recording yet, in the order the Studio shows them. */
  const unvoiced = missingVoices(draft, stopId, language, helpLangs);
  const unpictured = missingPictures(draft, stopId, helpLangs);
  const picturesMissing = async () => {
    const todo = unpictured;
    setPicturing({ done: 0, total: todo.length });
    try {
      for (const [n, item] of todo.entries()) {
        const picture = await makePicture(item.prompt);
        setDraft((d) => withPicture(d, item.ref, picture));
        setDirty(true);
        setPicturing({ done: n + 1, total: todo.length });
      }
      setMessage({ tone: "success", text: t("khmerPathStudio.aiPicture.madeAll", { n: String(todo.length) }) });
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    } finally {
      setPicturing(null);
    }
  };
  const voiceMissing = async () => {
    const todo = unvoiced;
    setVoicing({ done: 0, total: todo.length });
    try {
      for (const [n, item] of todo.entries()) {
        setAudio(item.spot, await geminiClip(item.text, item.language), true);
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
            <PicturePicker value={w.picture} label={meaningOf(w)} prompt={picturePrompt(w, helpLangs)} onChange={(picture) => editWord(list, i, { picture })} />
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{languageName(language)}</span>
              <UIInput lang={language} value={w.text} onChange={(e) => editWord(list, i, { text: e.target.value })} className="text-xl" />
            </label>
            <button
              type="button"
              aria-label={t("khmerPathStudio.hear", { text: w.text })}
              onClick={() => void speak(w.text, language, w.audio ?? undefined)}
              disabled={!w.text}
              className={`${themeSystem.button("ghost", "icon")} ${w.audio ? "text-emerald-600" : ""}`}
            >
              <Volume2 className="h-5 w-5" aria-hidden />
            </button>
            <ClipControls text={w.text} audio={w.audio} onAudio={(a, byAi) => setAudio({ kind: "text", ref: { list, i } }, a, byAi)} />
          </div>
          <HelpFields
            help={w.help}
            fields={["meaning", "sayAs"]}
            onChange={(help) => editWord(list, i, { help })}
            onVoice={(lang, a, byAi) => setAudio({ kind: "help", ref: { list, i }, lang }, a, byAi)}
          />
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-32 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.tiles")}</span>
              <UIInput
                key={w.tiles.join("|")}
                lang={language}
                defaultValue={tilesText(w.tiles)}
                onBlur={(e) => {
                  const tiles = parseTiles(e.target.value);
                  if (tiles.join("|") !== w.tiles.join("|")) editWord(list, i, { tiles });
                }}
              />
            </label>
            {tileRule !== "typed" ? (
              <UIButton size="sm" variant="ghost" aria-label={t("khmerPathStudio.splitFor", { text: w.text })} disabled={!w.text} onClick={() => editWord(list, i, { tiles: splitTiles(w.text, tileRule) })}>
                {t("khmerPathStudio.split")}
              </UIButton>
            ) : null}
            <OkSwitch ok={w.ok} onChange={() => editWord(list, i, { ok: !w.ok })} what={w.text} />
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
          {w.tiles.length > 0 && w.tiles.join("") !== w.text ? <p className="text-sm font-bold text-rose-600">{t("khmerPathStudio.tilesWrong")}</p> : null}
        </div>
      ))}
      <UIButton
        size="sm"
        variant="secondary"
        icon={<Plus />}
        onClick={() =>
          change({
            ...draft,
            [list]: [...draft[list], { text: "", help: {}, picture: null, tiles: [], ok: false }],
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

      <section className={themeSystem.card("default", "space-y-3 p-4")} aria-label={t("khmerPathStudio.stop.title")}>
        <div className="flex flex-wrap items-end gap-3">
          {titleLangs.map((code) => (
            <label key={code} className="min-w-40 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.course.titleIn", { language: languageName(code) })}</span>
              <UIInput
                lang={code}
                value={draft.title?.[code] ?? ""}
                onChange={(e) => {
                  const title = { ...(draft.title ?? {}), [code]: e.target.value };
                  if (!e.target.value) delete title[code];
                  editHead({ title });
                }}
              />
            </label>
          ))}
          {isCheck(stopId) ? null : (
            <label className="w-32">
              <span className={FIELD}>{t("khmerPathStudio.meet.symbol")}</span>
              <UIInput lang={language} value={draft.symbol ?? ""} placeholder={letterById(stopId)?.letter} onChange={(e) => editHead({ symbol: e.target.value })} className="text-xl" />
            </label>
          )}
          {isCheck(stopId) || classes.length === 0 ? null : (
            <label className="w-44">
              <span className={FIELD}>{t("khmerPathStudio.stop.kind")}</span>
              <select value={draft.kind ?? ""} onChange={(e) => editHead({ kind: e.target.value })} className="block h-11 w-full rounded-xl border-2 border-line bg-surface px-3 text-ink">
                <option value="">—</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name[uiLang] || (helpLangs[0] && c.name[helpLangs[0]]) || Object.values(c.name).find(Boolean) || c.id}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {isCheck(stopId) ? null : <p className="text-sm text-muted">{t("khmerPathStudio.stop.symbolHelp")}</p>}
      </section>

      {has("meet") ? (
        <section className={themeSystem.card("default", "space-y-3 p-4")} aria-label={t("khmerPathStudio.meet.title")}>
          <h3 className="font-black text-ink">{t("khmerPathStudio.meet.title")}</h3>
          <p className="text-sm text-muted">{t("khmerPathStudio.meet.help")}</p>
          <HelpFields help={meet.help} fields={["sayAs", "hint"]} onChange={(help) => editMeet({ help })} />
          <div className="flex flex-wrap items-end gap-3">
            <PicturePicker value={meet.word?.picture} label={meet.word ? meaningOf(meet.word) : ""} prompt={meet.word ? picturePrompt(meet.word, helpLangs) : ""} onChange={(picture) => editMeetWord({ picture })} />
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.meet.word")}</span>
              <UIInput lang={language} value={meet.word?.text ?? ""} onChange={(e) => editMeetWord({ text: e.target.value })} className="text-xl" />
            </label>
            <button
              type="button"
              aria-label={t("khmerPathStudio.hear", {
                text: meet.word?.text ?? "",
              })}
              onClick={() => meet.word && void speak(meet.word.text, language, meet.word.audio ?? undefined)}
              disabled={!meet.word?.text}
              className={`${themeSystem.button("ghost", "icon")} ${meet.word?.audio ? "text-emerald-600" : ""}`}
            >
              <Volume2 className="h-5 w-5" aria-hidden />
            </button>
            <ClipControls text={meet.word?.text ?? ""} audio={meet.word?.audio} onAudio={(a, byAi) => setAudio({ kind: "text", ref: { list: "meet" } }, a, byAi)} />
            <OkSwitch ok={meet.ok} onChange={() => editMeet({ ok: !meet.ok })} what={t("khmerPathStudio.meet.title")} />
          </div>
          <HelpFields
            help={meet.word?.help ?? {}}
            fields={["meaning"]}
            onChange={(help) => editMeetWord({ help })}
            onVoice={(lang, a, byAi) => setAudio({ kind: "help", ref: { list: "meet" }, lang }, a, byAi)}
          />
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
                <ClipControls compact text={s} audio={draft.soundAudio?.[s]} onAudio={(a, byAi) => setAudio({ kind: "sound", s }, a, byAi)} />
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
                  <span className={FIELD}>{languageName(language)}</span>
                  <UIInput lang={language} value={s.text} onChange={(e) => editSentence(i, { text: e.target.value })} className="text-xl" />
                </label>
                <button
                  type="button"
                  aria-label={t("khmerPathStudio.hear", { text: s.text })}
                  onClick={() => void speak(s.text, language, s.audio ?? undefined)}
                  disabled={!s.text}
                  className={`${themeSystem.button("ghost", "icon")} ${s.audio ? "text-emerald-600" : ""}`}
                >
                  <Volume2 className="h-5 w-5" aria-hidden />
                </button>
                <ClipControls text={s.text} audio={s.audio} onAudio={(a, byAi) => setAudio({ kind: "text", ref: { list: "sentences", i } }, a, byAi)} />
              </div>
              <HelpFields
                help={s.help}
                fields={["meaning"]}
                onChange={(help) => editSentence(i, { help })}
                onVoice={(lang, a, byAi) => setAudio({ kind: "help", ref: { list: "sentences", i }, lang }, a, byAi)}
              />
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
                <OkSwitch ok={s.ok} onChange={() => editSentence(i, { ok: !s.ok })} what={s.text} />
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
                    text: "",
                    help: {},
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
          {unpictured.length || picturing ? (
            <UIButton variant="ghost" icon={<ImagePlus />} onClick={() => void picturesMissing()} disabled={busy || picturing !== null}>
              {picturing
                ? t("khmerPathStudio.aiPicture.making", { done: String(picturing.done), total: String(picturing.total) })
                : t("khmerPathStudio.aiPicture.makeMissing", { n: String(unpictured.length) })}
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

type HelpField = Exclude<keyof HelpText, "audio">;
const HELP_LABEL: Record<HelpField, string> = { meaning: "khmerPathStudio.help.meaning", sayAs: "khmerPathStudio.help.sayAs", hint: "khmerPathStudio.help.hint" };

/**
 * An item's help for each of the course's help languages (none: nothing shown).
 * An emptied field is dropped, and a language left with nothing is dropped too,
 * so a saved item carries only the help someone wrote.
 */
const HelpFields: React.FC<{
  help: Help;
  fields: HelpField[];
  onChange(help: Help): void;
  /** A recording of the meaning, in that help language. */
  onVoice?(lang: string, audio: string | null, ai?: boolean): void;
}> = ({ help, fields, onChange, onVoice }) => {
  const { t } = useT();
  const { help: langs } = useCourseSettings();
  if (!langs.length) return null;
  const set = (lang: string, field: HelpField, value: string) => {
    const one: HelpText = { ...(help[lang] ?? {}), [field]: value };
    if (!value) delete one[field];
    const next: Help = { ...help, [lang]: one };
    if (!Object.keys(one).length) delete next[lang];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {langs.map((lang) => (
        <div key={lang} className="flex flex-wrap items-end gap-3 rounded-xl bg-surface-muted p-2">
          {fields.map((field) => (
            <React.Fragment key={field}>
              <label className={field === "hint" ? "min-w-48 flex-[3]" : "min-w-32 flex-1"}>
                <span className={FIELD}>{t(HELP_LABEL[field], { language: languageName(lang) })}</span>
                <UIInput lang={lang} value={help[lang]?.[field] ?? ""} onChange={(e) => set(lang, field, e.target.value)} />
              </label>
              {field === "meaning" && onVoice ? (
                <ClipControls language={lang} text={help[lang]?.meaning ?? ""} audio={help[lang]?.audio} onAudio={(a, byAi) => onVoice(lang, a, byAi)} />
              ) : null}
            </React.Fragment>
          ))}
        </div>
      ))}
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
