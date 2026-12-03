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
import { ArrowDown, ArrowUp, AudioLines, Play, Settings2, Sparkles, ListChecks, Plus, Save, Send, Trash2, Undo2 } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIInput, UISectionHeader } from "../../components/ui";
import { messageOf } from "../../rebus/studio/useStudioAction";
import { CourseSettingsContext, geminiClip, useCourseSettings } from "./ClipControls";
import { CourseEditor } from "./CourseEditor";
import { FIELD, StopEditor } from "./StopSteps";
import { CourseChecklist } from "./CourseChecklist";
import { STOP_FILTERS, passesFilter, stopFacts, stopMatches, stopName, symbolOf, type StopFilter } from "./stopFilters";
import { languageName } from "../languages";
import { letterById } from "../letters";
import { checkedCount } from "../content";
import { normalizeDraft } from "../items";
import { isCheck, missingVoices, withAudio } from "./aiFill";
import { DraftPath } from "./draftCourse";
import { SoundNamesPage, type SoundPiece } from "../../soundNames/SoundNamesPage";
import type { StopDraft } from "../content";
import { StudioCache, cacheKeys } from "./studioCache";
import { PathStudioAPI, type StudioCourse, type StudioStop, type StudioUnit, type UnitIn, type UnitTagIn } from "./studioApi";

const STOP_ID = /^[a-z0-9]{1,12}$/;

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
  // The last copy shows at once; the server's fresh one follows.
  const [cached] = useState(() => StudioCache.get<{ courses: StudioCourse[]; canPublish: boolean }>(cacheKeys.courses));
  const [courses, setCourses] = useState<StudioCourse[] | null>(cached?.courses ?? null);
  const [course, setCourse] = useState<string | null>(cached?.courses.length === 1 ? cached.courses[0].id : null);
  const [units, setUnits] = useState<StudioUnit[] | null>(() => (course ? StudioCache.get<StudioUnit[]>(cacheKeys.units(course)) ?? null : null));
  const [canPublish, setCanPublish] = useState(cached?.canPublish ?? false);
  const [unitId, setUnitId] = useState<string | null>(null);
  /** A stop to open as its unit opens (from the course checklist). */
  const [startStop, setStartStop] = useState<string | null>(null);
  /** The course whose settings are open, or "new" for a new course. */
  const [settings, setSettings] = useState<string | null>(null);
  const [error, setError] = useState("");
  /** The whole course's drafts, playing on the child's path ("Play this course"). */
  const [playing, setPlaying] = useState<Record<string, StopDraft> | null>(null);
  /** The course's sound names page, with the letters its stops teach (Khmer uses its own chart). */
  const [sounds, setSounds] = useState<SoundPiece[] | null>(null);

  const refreshCourses = useCallback(async () => {
    try {
      const r = await PathStudioAPI.courses();
      setCourses(r.courses);
      setCanPublish(r.canPublish);
      StudioCache.set(cacheKeys.courses, r);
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
      StudioCache.set(cacheKeys.units(course), r.units);
      setError("");
    } catch (e) {
      setError(messageOf(e));
    }
  }, [course]);
  useEffect(() => {
    if (course) setUnits(StudioCache.get<StudioUnit[]>(cacheKeys.units(course)) ?? null);
  }, [course]);
  useEffect(() => {
    void refreshUnits();
  }, [refreshUnits]);
  /** Every stop of the course, in one request. */
  const courseStops = async (id: string) => {
    const r = await PathStudioAPI.courseStops(id);
    StudioCache.set(cacheKeys.courseStops(id), r.stops, false);
    return r.stops;
  };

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
        ages: a.ages ?? null,
        order: b.order,
      });
      await PathStudioAPI.saveUnit(course, b.id, {
        title: b.title,
        stops: b.stops,
        tags: b.tags,
        ages: b.ages ?? null,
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
    <CourseSettingsContext.Provider value={{ language, help: info?.help ?? ["en"], tiles: info?.tiles ?? "khmer", classes: info?.classes ?? [], lookalikes: info?.lookalikes, teams: info?.teams }}>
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
      ) : course && sounds ? (
        <SoundNamesPage
          course={{ id: course, language }}
          pieces={sounds}
          classes={info?.classes ?? []}
          backLabel={t("nav.khmer-path-studio")}
          onClose={() => setSounds(null)}
        />
      ) : course && playing && units ? (
        <DraftPath
          info={{ id: course, language, help: info?.help ?? [], tiles: info?.tiles ?? "letters", classes: info?.classes ?? [], title: info?.title ?? {}, lookalikes: info?.lookalikes, teams: info?.teams }}
          units={units.map((u) => ({ id: u.id, order: u.order, title: u.title, stops: u.stops, tags: [] }))}
          drafts={playing}
          onExit={() => setPlaying(null)}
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
        <UnitEditor
          key={unit.id}
          course={course}
          unit={unit}
          allUnits={units ?? []}
          canPublish={canPublish}
          startStop={startStop}
          onBack={() => {
            setUnitId(null);
            setStartStop(null);
          }}
          onChanged={refreshUnits}
        />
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
            <UIButton
              variant="secondary"
              icon={<Play />}
              disabled={!units?.length}
              onClick={async () => {
                // Every unit's drafts, played as a child would meet them; nothing is recorded.
                try {
                  const all = await courseStops(course);
                  setPlaying(Object.fromEntries(all.map((row) => [row.id, normalizeDraft(row.draft as StopDraft)])));
                } catch (e) {
                  setError(messageOf(e));
                }
              }}
            >
              {t("khmerPathStudio.course.play")}
            </UIButton>
            <UIButton
              variant="secondary"
              icon={<AudioLines />}
              disabled={course !== "km" && !units}
              onClick={async () => {
                if (course === "km") return setSounds([]);
                // The letters the course's stops teach, in unit order.
                try {
                  const all = await courseStops(course);
                  // In teaching order: each unit's own stop order (the server lists stops by id).
                  const byId = new Map(all.map((row) => [row.id, row.draft as StopDraft]));
                  setSounds(
                    (units ?? []).flatMap((u) =>
                      u.stops.flatMap((id) => {
                        const d = byId.get(id);
                        return d?.symbol ? [{ unit: d.symbol, kind: d.kind }] : [];
                      }),
                    ),
                  );
                } catch (e) {
                  setError(messageOf(e));
                }
              }}
            >
              {t("soundNames.open")}
            </UIButton>
          </div>
          {units?.length ? (
            <CourseChecklist
              key={course}
              course={course}
              units={units}
              unitTitle={(u) => titleOf(u.title, lang) || u.id}
              onOpenStop={(unit, stop) => {
                setStartStop(stop);
                setUnitId(unit);
              }}
            />
          ) : null}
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
  /** Every unit of the course, so a stop knows the letters taught before it. */
  allUnits: readonly StudioUnit[];
  canPublish: boolean;
  /** A stop to open once the unit's stops are in (the course checklist's choice). */
  startStop?: string | null;
  onBack(): void;
  onChanged(): Promise<void>;
}> = ({ course, unit, allUnits, canPublish, startStop = null, onBack, onChanged }) => {
  const { t, language: lang } = useT();
  const settings = useCourseSettings();
  const { language, help: helpLangs } = settings;
  const [voicing, setVoicing] = useState<{ k: number; n: number } | null>(null);
  const [form, setForm] = useState<UnitIn>({
    title: unit.title,
    order: unit.order,
    stops: unit.stops,
    tags: unit.tags,
    ages: unit.ages ?? null,
  });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const asRows = (stops: readonly StudioStop[]) => new Map(stops.map((s) => [s.id, { ...s, draft: normalizeDraft(s.draft) }]));
  const [lastCopy] = useState(() => StudioCache.get<{ stops: StudioStop[]; problems: Record<string, string[]> }>(cacheKeys.stops(course, unit.id)));
  const [rows, setRows] = useState<Map<string, StudioStop>>(() => asRows(lastCopy?.stops ?? []));
  const [problems, setProblems] = useState<Record<string, string[]>>(lastCopy?.problems ?? {});
  /** The server's copy is in: a stop opens only then, so an old copy is never saved over a newer one. */
  const [fresh, setFresh] = useState(false);
  const [openStop, setOpenStop] = useState<string | null>(null);
  const [newStop, setNewStop] = useState("");
  const [filter, setFilter] = useState<StopFilter>("all");
  const [search, setSearch] = useState("");

  const loadStops = useCallback(async () => {
    try {
      const r = await PathStudioAPI.unitStops(course, unit.id);
      // A draft saved before languages had their own help opens, and saves, in the shared shape.
      setRows(asRows(r.stops));
      setProblems(r.problems);
      setFresh(true);
      StudioCache.set(cacheKeys.stops(course, unit.id), r);
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    }
  }, [course, unit.id]);
  useEffect(() => {
    void loadStops();
  }, [loadStops]);
  // The checklist's stop opens once the server's copy is in, as a tap on the list would.
  const [wanted, setWanted] = useState(startStop);
  useEffect(() => {
    if (fresh && wanted) {
      setOpenStop(wanted);
      setWanted(null);
    }
  }, [fresh, wanted]);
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
  /** The symbols taught before a stop: every earlier unit's stops, then this unit's up to it (read when AI is asked, not before). */
  const taughtBefore = async (stopId: string): Promise<string[]> => {
    const symbolOfRow = (id: string, row?: StudioStop) => row?.draft.symbol || letterById(id)?.letter || "";
    const earlier = allUnits.filter((u) => u.order < unit.order);
    const all = earlier.length
      ? StudioCache.get<StudioStop[]>(cacheKeys.courseStops(course)) ??
        (await PathStudioAPI.courseStops(course).then(
          (r) => (StudioCache.set(cacheKeys.courseStops(course), r.stops, false), r.stops),
          () => [] as StudioStop[],
        ))
      : [];
    const earlierRows = new Map(all.map((r) => [r.id, r]));
    const before = [...earlier.flatMap((u) => u.stops).map((id) => symbolOfRow(id, earlierRows.get(id))), ...form.stops.slice(0, form.stops.indexOf(stopId)).map((id) => symbolOfRow(id, rows.get(id)))];
    return before.filter(Boolean);
  };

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
        taughtBefore={() => taughtBefore(openStop)}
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

      <UnitAges ages={form.ages ?? null} onChange={(ages) => edit({ ages })} />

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
        <div className="flex flex-wrap items-center gap-2">
          <label className="min-w-40 flex-1">
            <span className="sr-only">{t("khmerPathStudio.filter.search")}</span>
            <UIInput value={search} placeholder={t("khmerPathStudio.filter.search")} onChange={(e) => setSearch(e.target.value)} />
          </label>
          {STOP_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-full border-2 px-3 py-1 text-sm font-bold ${filter === f ? "border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" : "border-line text-muted"}`}
            >
              {t(`khmerPathStudio.filter.${f}`)}
            </button>
          ))}
        </div>
        <ol className="space-y-2">
          {form.stops.map((id, i) => {
            const row = rows.get(id);
            if (!stopMatches(id, row, search) || !passesFilter(stopFacts(row, problems[id], settings), filter)) return null;
            const status = statusOf(row, problems[id]);
            return (
              <li key={id} className="flex items-center gap-2 rounded-2xl border border-line p-2">
                <button type="button" onClick={() => setOpenStop(id)} disabled={dirty || !fresh} className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-60">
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

/**
 * Who a unit is for, [from, to] years old, as a skill's lessons carry: below a
 * learner it starts open, more than a year above them it is held back, and in
 * between it opens in order. Both empty: every age.
 */
const UnitAges: React.FC<{ ages: [number, number] | null; onChange(ages: [number, number] | null): void }> = ({ ages, onChange }) => {
  const { t } = useT();
  const [from, setFrom] = useState(ages ? String(ages[0]) : "");
  const [to, setTo] = useState(ages ? String(ages[1]) : "");
  const valid = (f: string, tt: string) => Boolean(f && tt) && Number(f) >= 3 && Number(tt) <= 99 && Number(f) <= Number(tt);
  const set = (f: string, tt: string) => {
    setFrom(f);
    setTo(tt);
    if (!f && !tt) onChange(null);
    else if (valid(f, tt)) onChange([Number(f), Number(tt)]);
  };
  const wrong = Boolean(from || to) && !valid(from, to);
  return (
    <section className={themeSystem.card("default", "space-y-3 p-4")}>
      <h3 className="font-black text-ink">{t("khmerPathStudio.unit.ages")}</h3>
      <p className="text-sm text-muted">{t("khmerPathStudio.unit.agesHelp")}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="w-28">
          <span className={FIELD}>{t("khmerPathStudio.unit.agesFrom")}</span>
          <UIInput type="number" inputMode="numeric" min={3} max={99} value={from} onChange={(e) => set(e.target.value, to)} />
        </label>
        <label className="w-28">
          <span className={FIELD}>{t("khmerPathStudio.unit.agesTo")}</span>
          <UIInput type="number" inputMode="numeric" min={3} max={99} value={to} onChange={(e) => set(from, e.target.value)} />
        </label>
      </div>
      {wrong ? <p className="text-sm font-bold text-rose-700 dark:text-rose-300">{t("khmerPathStudio.unit.agesWrong")}</p> : null}
    </section>
  );
};
