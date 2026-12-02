import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Mic, Play, Sparkles, Square, Trash2, Upload } from "lucide-react";
import { geminiClip } from "../khmerPath/studio/ClipControls";
import type { LetterClass } from "../khmerPath/studio/studioApi";
import { translate, useT } from "../lib/i18n";
import { fetchSpellingUnitsInUse } from "../library/api";
import { useShelf } from "../library/bookStore";
import { asStandardAudio, uploadClip } from "../library/clips";
import { unitLabel } from "../library/data/khmer";
import { UNIT_GROUPS } from "../library/data/khmerCoach";
import { sayAny, stop } from "../library/voice";
import { useRecorder } from "../library/studio/recorder";
import { SoundNames, useSoundNames } from "./store";
import { unitsUsedBy } from "./used";

/**
 * Sound names, for one course — a person records each piece's name once (or
 * asks the AI voice for it), and every child hears it.
 *
 * Khmer keeps its chart of spelling units (consonants, vowels, feet, signs:
 * the pieces a child's tiles are made of), with the ones the Library's books
 * use first. Any other course lists its own letters, from its stops, grouped
 * by its kinds of letter, with a box for what the voice should say.
 */

const KHMER = "font-['Noto_Sans_Khmer','Khmer_OS','Khmer_MN',sans-serif]";
const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45";
const quiet = `${btn} border border-line bg-surface text-ink hover:border-indigo-400`;
const chip = (on: boolean) =>
  `${btn} border ${on ? "border-indigo-600 bg-indigo-50 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100" : "border-line bg-surface text-ink hover:border-indigo-400"}`;
const icon = "grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink hover:border-indigo-400 disabled:opacity-40";
const chartIcon = "grid h-8 w-8 place-items-center rounded-full border border-line bg-surface text-ink hover:border-indigo-400 disabled:opacity-40";

/** A group's heading in the app's language; `UNIT_GROUPS` keeps the English titles its logic keys on. */
const GROUP_KEY: Record<string, string> = {
  Consonants: "consonants",
  "Independent vowels": "independentVowels",
  "Feet (subscripts)": "feet",
  Vowels: "vowels",
  "Consonant shifters": "shifters",
  Signs: "signs",
};
const groupName = (title: string) => (GROUP_KEY[title] ? translate(`soundNames.group.${GROUP_KEY[title]}`) : title);

export interface SoundPiece {
  unit: string;
  kind?: string;
}

interface Group {
  key: string;
  title: string;
  units: string[];
  /** The card chart (a grid of letter cards); otherwise rows with the name written out. */
  chart: "consonants" | "vowels" | "letters" | null;
}

/** Another course's letters, grouped by its kinds of letter in the course's order, the rest last. */
export function groupPieces(pieces: readonly SoundPiece[], classes: readonly LetterClass[], lang: string): Group[] {
  const seen = new Set<string>();
  const unique = pieces.filter((p) => p.unit && !seen.has(p.unit) && seen.add(p.unit));
  const groups: Group[] = classes.map((c) => ({
    key: c.id,
    title: c.name[lang] || c.name.en || Object.values(c.name)[0] || c.id,
    units: unique.filter((p) => p.kind === c.id).map((p) => p.unit),
    chart: "letters",
  }));
  const known = new Set(classes.map((c) => c.id));
  groups.push({ key: "", title: translate("soundNames.group.other"), units: unique.filter((p) => !p.kind || !known.has(p.kind)).map((p) => p.unit), chart: "letters" });
  return groups.filter((g) => g.units.length);
}

const KHMER_GROUPS: Group[] = UNIT_GROUPS.map((g) => ({
  key: g.title,
  title: groupName(g.title),
  units: g.units,
  chart: g.kind === "consonant" && g.title === "Consonants" ? "consonants" : g.kind === "consonant" && g.title === "Independent vowels" ? "vowels" : null,
}));

export function SoundNamesPage({
  course,
  pieces = [],
  classes = [],
  backLabel,
  onClose,
}: {
  course: { id: string; language: string };
  /** Another course's letters (Khmer uses its own chart). */
  pieces?: readonly SoundPiece[];
  classes?: readonly LetterClass[];
  backLabel: string;
  onClose(): void;
}) {
  const { t, language: uiLang } = useT();
  const khmer = course.id === "km";
  const { voices, names } = useSoundNames(course.id);
  const shelf = useShelf();
  // Khmer: every book the server has (drafts too), plus what ships on the shelf.
  const [fromServer, setFromServer] = useState<string[]>([]);
  useEffect(() => {
    if (!khmer) return;
    let live = true;
    fetchSpellingUnitsInUse("km").then((u) => live && setFromServer(u)).catch(() => {});
    return () => {
      live = false;
    };
  }, [khmer]);
  const used = useMemo(() => (khmer ? new Set([...fromServer, ...unitsUsedBy(shelf)]) : new Set<string>()), [khmer, fromServer, shelf]);
  // Open on the complete list so authors can check every piece, including one no book uses yet.
  const [only, setOnly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [making, setMaking] = useState<{ done: number; total: number } | null>(null);
  const [err, setErr] = useState("");
  const recorder = useRecorder();
  const canRecord = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

  const groups = useMemo(() => (khmer ? KHMER_GROUPS : groupPieces(pieces, classes, uiLang)), [khmer, pieces, classes, uiLang]);
  const all = groups.flatMap((g) => g.units);
  const recorded = all.filter((u) => voices[u]).length;
  const usedRecorded = [...used].filter((u) => voices[u]).length;
  const missing = all.filter((u) => !voices[u]);
  const spoken = (u: string) => SoundNames.spoken(course.id, u);
  const label = (u: string) => (khmer ? unitLabel(u) : u);
  const font = khmer ? KHMER : "";
  /**
   * What the AI voice reads for a piece: the name an editor wrote, else the piece's
   * spoken name. A sound written in Latin letters for a piece in another script
   * ("kaw" for ក) is read as English spelling, not as the course's language.
   */
  const readAloud = (u: string): { text: string; language: string } => {
    const written = names[u]?.trim();
    if (!written) return { text: spoken(u), language: course.language };
    const latinSound = /^[\p{Script=Latin}\s'’.-]+$/u.test(written) && !/\p{Script=Latin}/u.test(u);
    return { text: written, language: latinSound ? "en" : course.language };
  };
  /** The box where an editor writes what is said (other courses) or how it sounds (Khmer). */
  const nameBox = (u: string, chart: boolean) => (
    <input
      key={names[u] ?? ""}
      lang={khmer ? undefined : course.language}
      defaultValue={names[u] ?? ""}
      placeholder={khmer ? t("soundNames.soundsLikeHint") : u}
      maxLength={40}
      aria-label={khmer ? t("soundNames.soundsLike", { piece: u }) : t("soundNames.nameOf", { piece: u })}
      onBlur={(e) => void rename(u, e.target.value)}
      className={chart ? "w-full min-w-0 rounded-lg border border-line bg-surface px-1.5 py-1 text-center text-sm text-ink" : "mt-1 w-full max-w-[12rem] rounded-lg border border-line bg-surface px-2 py-1 text-sm text-ink"}
    />
  );

  const keep = async (unit: string, blob: Blob) => {
    setBusy(unit);
    setErr("");
    try {
      await SoundNames.save(course.id, unit, { clip: (await uploadClip(asStandardAudio(blob))).id });
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("soundNames.saveFailed"));
    } finally {
      setBusy(null);
    }
  };
  const forget = async (unit: string) => {
    setBusy(unit);
    setErr("");
    try {
      await SoundNames.save(course.id, unit, { clip: null });
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("soundNames.removeFailed"));
    } finally {
      setBusy(null);
    }
  };
  const rename = async (unit: string, name: string) => {
    if ((names[unit] ?? "") === name.trim()) return;
    setErr("");
    try {
      await SoundNames.save(course.id, unit, { name: name.trim() || null });
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("soundNames.saveFailed"));
    }
  };
  /** The AI voice says one piece's name (billed: only on a press). True when it worked. */
  const aiOne = async (unit: string): Promise<boolean> => {
    setBusy(unit);
    try {
      const say = readAloud(unit);
      await SoundNames.save(course.id, unit, { clip: await geminiClip(say.text, say.language) });
      return true;
    } catch (e) {
      setErr(t("soundNames.aiFailed", { name: spoken(unit), reason: e instanceof Error ? e.message : "" }));
      return false;
    } finally {
      setBusy(null);
    }
  };
  const aiAll = async () => {
    const todo = missing.filter((u) => !only || used.has(u));
    setErr("");
    setMaking({ done: 0, total: todo.length });
    for (let i = 0; i < todo.length; i++) {
      if (!(await aiOne(todo[i]))) break;
      setMaking({ done: i + 1, total: todo.length });
    }
    setMaking(null);
  };

  const controls = (u: string, small: boolean) => {
    const clip = voices[u];
    const live = recorder.recording === u;
    const cls = small ? chartIcon : icon;
    const ic = small ? "h-3.5 w-3.5" : "h-4 w-4";
    const locked = busy !== null || making !== null;
    return (
      <>
        {clip && (
          <button type="button" className={cls} aria-label={t("soundNames.playName", { name: spoken(u) })} onClick={() => void sayAny(spoken(u), course.language, clip)}>
            <Play className={ic} aria-hidden="true" />
          </button>
        )}
        {canRecord && (
          <button
            type="button"
            className={`${cls} ${live ? "border-rose-600 bg-rose-600 text-white" : ""}`}
            aria-label={live ? t("soundNames.stopRecording", { name: spoken(u) }) : t("soundNames.recordName", { name: spoken(u) })}
            disabled={locked || (recorder.recording !== null && !live)}
            onClick={() => (live ? recorder.stop() : void recorder.start(u, (blob) => void keep(u, blob)).catch(() => setErr(t("soundNames.micFailed"))))}
          >
            {live ? <Square className={ic} aria-hidden="true" /> : <Mic className={ic} aria-hidden="true" />}
          </button>
        )}
        <label className={`${cls} cursor-pointer`} aria-label={t("soundNames.uploadFor", { name: spoken(u) })}>
          <Upload className={ic} aria-hidden="true" />
          <input
            type="file"
            accept="audio/*"
            className="sr-only"
            disabled={locked}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void keep(u, f);
            }}
          />
        </label>
        {!clip && (
          <button type="button" className={cls} aria-label={t("soundNames.ai", { name: spoken(u) })} disabled={locked || recorder.recording !== null} onClick={() => { setErr(""); void aiOne(u); }}>
            <Sparkles className={ic} aria-hidden="true" />
          </button>
        )}
        {clip && (
          <button type="button" className={cls} aria-label={t("soundNames.remove", { line: spoken(u) })} disabled={locked} onClick={() => void forget(u)}>
            <Trash2 className={ic} aria-hidden="true" />
          </button>
        )}
      </>
    );
  };

  const aiTodo = only ? missing.filter((u) => used.has(u)).length : missing.length;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-4 sm:px-6">
      <button type="button" className={quiet} onClick={() => { stop(); onClose(); }}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {backLabel}
      </button>
      <header className="mt-4">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">{khmer ? t("soundNames.khmerTitle") : t("soundNames.title")}</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">{khmer ? t("soundNames.intro") : t("soundNames.otherIntro")}</p>
        <p className="mt-2 text-sm font-bold text-ink">
          {t("soundNames.recordedOf", { done: recorded, total: all.length })}
          {used.size > 0 && ` · ${t("soundNames.usedRecorded", { done: usedRecorded, total: used.size })}`}
        </p>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("soundNames.show")}>
          {used.size > 0 && (
            <button type="button" aria-pressed={only} onClick={() => setOnly(true)} className={chip(only)}>
              {t("soundNames.usedInBooks", { count: used.size })}
            </button>
          )}
          {all.length > 0 && (
            <button type="button" aria-pressed={!only} onClick={() => setOnly(false)} className={chip(!only)}>
              {t("soundNames.all", { count: all.length })}
            </button>
          )}
        </div>
        {aiTodo > 0 && (
          <button type="button" className={`${quiet} sm:ml-auto`} disabled={busy !== null || making !== null || recorder.recording !== null} onClick={() => void aiAll()}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {making ? t("soundNames.aiWorking", making) : `${t("soundNames.aiAll")} (${aiTodo})`}
          </button>
        )}
      </div>
      {aiTodo > 0 && <p className="mt-2 text-xs text-muted">{t("soundNames.aiNote")}</p>}
      {err && <p role="alert" className="mt-3 rounded-2xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-200">{err}</p>}
      {!canRecord && <p className="mt-3 text-sm text-muted">{t("soundNames.noMic")}</p>}
      {all.length === 0 && <p className="mt-6 text-sm text-muted">{t("soundNames.empty")}</p>}

      {groups.map((g) => {
        const units = only ? g.units.filter((u) => used.has(u)) : g.units;
        if (!units.length) return null;
        return (
          <section key={g.key} className="mt-6" aria-label={g.title}>
            <div className="mb-2 flex items-end justify-between gap-3">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">{g.title}</h2>
              {g.chart && (
                <span className="text-xs font-semibold text-muted">
                  {t(g.chart === "consonants" ? "soundNames.basicLetters" : g.chart === "vowels" ? "soundNames.vowels" : "soundNames.letters", { count: units.length })}
                </span>
              )}
            </div>
            <ul className={g.chart ? `grid ${g.chart === "vowels" ? "grid-cols-3" : "grid-cols-5"} gap-1.5 sm:gap-2` : "grid gap-2 sm:grid-cols-2 lg:grid-cols-3"}>
              {units.map((u) => {
                const clip = voices[u];
                if (g.chart) {
                  return (
                    <li key={u} data-unit={u} className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface px-1 py-2 sm:px-2">
                      <span lang={course.language} className={`grid h-12 w-full place-items-center text-3xl font-bold leading-none text-indigo-950 dark:text-indigo-100 ${font}`} aria-label={u}>
                        {label(u)}
                      </span>
                      {nameBox(u, true)}
                      <span className={`h-1.5 w-1.5 rounded-full ${clip ? "bg-emerald-500" : "bg-slate-300"}`} aria-label={busy === u ? t("soundNames.saving") : clip ? t("soundNames.recordedCap") : t("soundNames.notRecorded")} />
                      <span className="flex max-w-full flex-wrap justify-center gap-1">{controls(u, true)}</span>
                    </li>
                  );
                }
                return (
                  <li key={u} data-unit={u} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2">
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full bg-surface-muted text-2xl text-ink ${font}`} aria-hidden="true">{label(u)}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-lg font-bold text-ink ${font}`}>{spoken(u)}</span>
                      {nameBox(u, false)}
                      <span className={`text-xs font-bold ${clip ? "text-emerald-700 dark:text-emerald-400" : "text-muted"}`}>{busy === u ? t("soundNames.saving") : clip ? `✓ ${t("soundNames.recordedCap")}` : t("soundNames.notRecorded")}</span>
                    </span>
                    <span className="flex flex-wrap justify-end gap-1">{controls(u, false)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
