import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Check, Headphones, Sparkles } from 'lucide-react';

import { BASE_LANGUAGE, useT } from '../lib/i18n';
import { themeSystem } from '../lib/themeSystem';
import { usePermissions, type ApiError } from '../lib/sync';
import { clipUrl as englishClipUrl, COMMON_VOICE } from '../lib/voiceClips';
import { forgetHeardLines, heardLines } from '../lib/heardLines';
import { clipUrl as savedClipUrl } from '../library/clips';
import { voxVoice } from '../library/voxApi';
import { useRecorder } from '../library/studio/recorder';
import { loadSkill } from '../skills/registry';
import { gradeName } from '../lib/grades';
import {
  UIButton,
  UIModal,
  UIPagination,
  UISearchInput,
  UISelect,
  UIUndoToast,
} from '../components/ui';
import { artVoiceLines } from './artLines';
import { BADGE } from './badges';
import { declaredVoiceLines } from './declared';
import { LineEditor, StatusBadge, type LineActions } from './LineEditor';
import {
  countLines,
  lineKey,
  studioLines,
  type LineStatus,
  type SavedLine,
  type StudioLine,
  type VoiceSource,
} from './lines';
import { useVoiceJob, VoiceJobPanel } from './VoiceJobPanel';
import {
  actorFor,
  usePlayer,
  useVoicePrefs,
  voiceLanguageFor,
  voiceLanguages,
} from './prefs';
import { buildRows, type StudioRow } from './rows';
import {
  COMMON_KINDS,
  commonLines,
  sharedLines,
  twoWordings,
  useAllLines,
  useWordsVersion,
  withCommon,
  wordsChanged,
  type SharedLine,
} from './shared';
import { useVoxReader } from './useVoxReader';
import { useReaderName, VoiceBar } from './VoiceBar';
import { gradeCapLabel } from './VoiceSettings';
import { VoiceReview } from './VoiceReview';
import { WordingIndex } from './wording';
import {
  geminiLine,
  removeLine,
  saveLine,
  savedLines,
  uploadRecording,
  voiceSummary,
} from './api';

/**
 * Voice Studio: one skill's voice in one language, or the common sounds.
 *
 * The list is on one side and the line being worked on is beside it: its words,
 * its sound, and where children hear it. A wrong word is corrected right where
 * it is recorded. A sentence other skills say too is a common sound: recorded
 * once, here or anywhere, and heard in all of them. Children only ever hear
 * approved lines.
 *
 * Quick by design: this skill's lines show as soon as they are read, the other
 * skills are read behind them, and the list is drawn a page at a time.
 */

type Filter = 'all' | LineStatus | 'changed';
const PAGE = 20;
const NO_SHARED: ReadonlyMap<string, SharedLine> = new Map();

/**
 * One skill's voice in another language — or the shared voice, as `common`.
 * Used by a skill's Voice tab and by Voice Studio, which is why the skill is a
 * prop: nothing here picks one.
 */
export function VoiceWorkbench({
  skillId,
  art = false,
  focus,
}: {
  skillId: string;
  art?: boolean;
  /** A line to open at once: what a search found. */
  focus?: string;
}) {
  const { t } = useT();
  const { can } = usePermissions();
  const canWord = can('wording:write');
  const common = skillId === COMMON_VOICE;
  const languages = voiceLanguages(skillId);
  const [prefs] = useVoicePrefs();
  const { autoApprove, upToGrade } = prefs;
  const lang = voiceLanguageFor(prefs.lang, skillId);
  const vox = useVoxReader(lang);
  const needsReader = vox.enabled && !vox.selected;
  const [progress, setProgress] = useState<string>('');
  const [batchError, setBatchError] = useState('');
  const batch = useRef<AbortController | null>(null);
  useEffect(() => {
    setProgress('');
    setBatchError('');
    return () => batch.current?.abort();
  }, [skillId, lang, vox.enabled, vox.selected?.id]);
  const voice = actorFor(prefs, lang);
  const [skill, setSkill] = useState<VoiceSource | null>(null);
  const [rows, setRows] = useState<SavedLine[] | null>(null);
  /** The common recordings a skill also plays. */
  const [commonRows, setCommonRows] = useState<SavedLine[]>([]);
  const [heard, setHeard] = useState<string[]>([]);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    undo?: () => Promise<void>;
  } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reviewing, setReviewing] = useState(false);
  const recorder = useRecorder();
  const { playing, play, stop } = usePlayer();
  const dir = languages.find((l) => l.code === lang)?.dir ?? 'ltr';

  // The translator is a new function every render; read it through a ref so the
  // list loads once per skill and language, not on every render.
  const tRef = useRef(t);
  tRef.current = t;

  const reload = useCallback(async () => {
    setLoadError('');
    setRows(null);
    setHeard(heardLines(skillId, lang));
    try {
      const source: Promise<VoiceSource | undefined> = common
        ? Promise.resolve({
            manifest: { id: COMMON_VOICE },
            lessons: [],
            voiceLines: art ? artVoiceLines : undefined,
          })
        : loadSkill(skillId);
      const [loaded, list, sharedRows] = await Promise.all([
        source,
        savedLines(skillId, lang),
        common || lang === BASE_LANGUAGE ? [] : savedLines(COMMON_VOICE, lang),
      ]);
      setSkill(loaded ?? null);
      setCommonRows(sharedRows);
      setRows(list);
    } catch (err) {
      const problem = err as ApiError;
      setLoadError(
        problem?.isOffline
          ? tRef.current('voiceStudio.offline')
          : (problem?.message ?? String(err)),
      );
      setRows([]);
    }
  }, [skillId, lang, art, common]);

  useEffect(() => {
    stop();
    setPage(1);
    setSelected(null);
    void reload();
  }, [reload, stop]);

  // The rows again, quietly, while a server run fills them in.
  const refreshRows = useCallback(async () => {
    try {
      setRows(await savedLines(skillId, lang));
    } catch {
      /* the next progress tick tries again */
    }
  }, [skillId, lang]);
  const job = useVoiceJob(skillId, lang, () => void refreshRows());

  // What every skill says, read behind this one: it tells which lines are common.
  const words = useWordsVersion();
  const all = useAllLines(lang);
  const shared = useMemo(
    () => (all ? sharedLines(all, lang) : NO_SHARED),
    [all, lang],
  );
  const ready = art || lang === BASE_LANGUAGE || all !== null;
  const lines = useMemo((): StudioLine[] => {
    if (!skill || !rows) return [];
    if (art)
      return studioLines(skill, lang, [], rows).filter(
        (line) => line.source === 'skill',
      );
    if (common) return commonLines(lang, rows, shared);
    return withCommon(
      skillId,
      studioLines(skill, lang, heard, rows),
      commonRows,
      shared,
    );
    // `words`: a corrected sentence makes new lines.
  }, [
    skill,
    rows,
    commonRows,
    lang,
    heard,
    art,
    common,
    skillId,
    shared,
    words,
  ]);
  const index = useMemo(() => {
    if (lang === BASE_LANGUAGE) return null;
    const whole = new WordingIndex('', lang);
    return common ? whole : new WordingIndex(`skills.${skillId}.`, lang, whole);
  }, [lang, common, skillId, words]);
  // Declared English this skill never translated: a text job before a voice one.
  const untranslated = useMemo(
    () =>
      skill ? declaredVoiceLines(skill.manifest.id, lang).untranslated : [],
    [skill, lang, words],
  );
  // Only the grades that get a voice; older students read on their own.
  const inGrades = useMemo(
    () => lines.filter((line) => line.grade <= upToGrade),
    [lines, upToGrade],
  );
  const olderOnly = lines.length - inGrades.length;
  const counts = countLines(inGrades);
  // What "make missing" makes here. A skill's common lines are made once, as common.
  const toMake = inGrades.filter(
    (line) => line.status === 'missing' && (line.owner ?? skillId) === skillId,
  );
  const commonMissing = counts.missing - toMake.length;

  const allRows = useMemo(
    () => buildRows(inGrades, lang, index),
    [inGrades, lang, index],
  );
  const typed = useDeferredValue(query.trim().toLowerCase());
  const visible = useMemo(
    () =>
      allRows.filter((row) => {
        if (
          filter === 'changed'
            ? !row.stale
            : filter !== 'all' && !row.lines.some((l) => l.status === filter)
        )
          return false;
        if (kind !== 'all') {
          if (common && row.kind !== kind) return false;
          if (
            !common &&
            (row.lines[0].owner === COMMON_VOICE) !== (kind === 'common')
          )
            return false;
        }
        return (
          !typed ||
          `${row.text} ${row.base} ${row.lines.map((l) => `${l.text} ${l.base} ${l.label ?? ''}`).join(' ')}`
            .toLowerCase()
            .includes(typed)
        );
      }),
    [allRows, filter, kind, typed, common],
  );
  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const at = Math.min(page, pages);
  // A corrected sentence is a new line with a new name. The line worked on stays
  // open through the change, and through Undo: it is known by what it means.
  const worked = useRef<{ base: string; group?: string | null } | null>(null);
  const current =
    allRows.find((row) => row.id === selected) ??
    (selected && worked.current
      ? allRows.find(
          (row) =>
            row.base === worked.current!.base &&
            row.lines[0].group === worked.current!.group,
        )
      : undefined) ??
    null;
  useEffect(() => {
    if (!current) return;
    worked.current = { base: current.base, group: current.lines[0].group };
    if (current.id !== selected) setSelected(current.id);
  }, [current, selected]);
  const conflicts = useMemo(
    () => new Map(all ? twoWordings(all, lang).map((w) => [w.base, w]) : []),
    [all, lang],
  );

  // Opened from a search: that line, once it is there.
  const sought = useRef(focus);
  useEffect(() => {
    if (!sought.current) return;
    const row = allRows.find((r) =>
      r.lines.some((l) => l.text === sought.current),
    );
    if (!row) return;
    sought.current = undefined;
    setSelected(row.id);
    setPage(Math.floor(allRows.indexOf(row) / PAGE) + 1);
  }, [allRows]);

  const select = (row: StudioRow | undefined) => {
    if (!row) return;
    stop();
    setSelected(row.id);
    const place = visible.indexOf(row);
    if (place >= 0) setPage(Math.floor(place / PAGE) + 1);
  };
  const step = (by: 1 | -1) => {
    const place = visible.findIndex((row) => row.id === current?.id);
    select(visible[place < 0 ? 0 : place + by]);
  };
  const look =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };

  const setLineBusy = (text: string, what: string | null) =>
    setBusy((b) => {
      const next = { ...b };
      if (what) next[text] = what;
      else delete next[text];
      return next;
    });
  const setLineError = (text: string, message: string | null) =>
    setErrors((e) => {
      const next = { ...e };
      if (message) next[text] = message;
      else delete next[text];
      return next;
    });
  const ownerOf = (line: StudioLine) => line.owner ?? skillId;
  const replaceRow = (owner: string, row: SavedLine | null, text: string) => {
    const swap = (current: SavedLine[] | null) => {
      const rest = (current ?? []).filter((r) => r.text !== text);
      return row ? [...rest, row] : rest;
    };
    if (owner === skillId) setRows(swap);
    else setCommonRows(swap);
  };

  const run = async (
    line: StudioLine,
    what: string,
    job: () => Promise<void>,
  ) => {
    setLineBusy(line.text, what);
    setLineError(line.text, null);
    try {
      await job();
    } catch (err) {
      const problem = err as ApiError;
      setLineError(
        line.text,
        problem?.isOffline
          ? t('voiceStudio.offline')
          : (problem?.message ?? String(err)),
      );
    } finally {
      setLineBusy(line.text, null);
    }
  };

  /** Keep a new recording for a line: uploaded, saved, and heard at once. */
  const keep = async (line: StudioLine, blob: Blob, listen = true) => {
    const owner = ownerOf(line);
    const clipId = await uploadRecording(blob);
    const row = await saveLine(owner, lang, {
      text: line.text,
      base: line.base,
      clipId,
      status: autoApprove ? 'approved' : 'draft',
      group: line.group ?? null,
    });
    replaceRow(owner, row, line.text);
    // The recording of the words before: nothing says them now.
    if (line.stale) {
      const old = line.stale.text;
      void removeLine(owner, lang, old).then(
        () => replaceRow(owner, null, old),
        () => undefined,
      );
    }
    if (line.source === 'heard') forgetHeardLines(skillId, lang, line.text);
    if (listen) play(`saved:${line.text}`, await savedClipUrl(clipId));
  };

  const synthesize = async (line: StudioLine, signal?: AbortSignal) => {
    if (!vox.enabled) return geminiLine(line.text, lang, voice);
    if (!vox.selected) throw new Error(t('studio.voice.chooseVoxFirst'));
    if (line.text.trim().length > 400)
      throw new Error(t('voiceStudio.voxLong'));
    return voxVoice(line.text, vox.selected.id, vox.style, signal);
  };
  const generate = (line: StudioLine) =>
    run(line, 'generating', async () => keep(line, await synthesize(line)));

  const makeVoxMissing = async () => {
    if (needsReader || batch.current) return;
    const controller = new AbortController();
    batch.current = controller;
    const missing = toMake;
    setBatchError('');
    stop();
    try {
      for (const [i, line] of missing.entries()) {
        if (controller.signal.aborted) break;
        setProgress(`${i + 1} / ${missing.length}`);
        const blob = await synthesize(line, controller.signal);
        if (controller.signal.aborted) break;
        await keep(line, blob, false);
      }
    } catch (err) {
      if (!controller.signal.aborted)
        setBatchError(err instanceof Error ? err.message : String(err));
    } finally {
      if (batch.current === controller) {
        batch.current = null;
        setProgress('');
      }
    }
  };
  const record = (line: StudioLine) => {
    if (recorder.recording === line.text) {
      recorder.stop();
      return;
    }
    stop();
    setLineError(line.text, null);
    void recorder
      .start(
        line.text,
        (blob) => void run(line, 'saving', () => keep(line, blob)),
      )
      .catch(() => setLineError(line.text, t('voiceStudio.noMic')));
  };
  const upload = (line: StudioLine, file: File | undefined) => {
    if (file) void run(line, 'saving', () => keep(line, file));
  };
  const setStatus = (line: StudioLine, status: 'draft' | 'approved') =>
    run(line, 'status', async () => {
      if (!line.saved) return;
      replaceRow(
        ownerOf(line),
        await saveLine(ownerOf(line), lang, {
          ...line.saved,
          base: line.base || line.saved.base,
          status,
        }),
        line.text,
      );
    });
  const remove = (line: StudioLine) =>
    run(line, 'remove', async () => {
      await removeLine(ownerOf(line), lang, line.text);
      replaceRow(ownerOf(line), null, line.text);
    });

  /** One click: the server voices every missing line in these grades. */
  const makeAllMissing = () =>
    job.start(
      voice,
      autoApprove,
      toMake.map((l) => ({
        text: l.text,
        base: l.base,
        group: l.group ?? null,
      })),
    );
  const approveAll = async () => {
    for (const line of inGrades.filter((l) => l.status === 'draft'))
      await setStatus(line, 'approved');
  };

  /** Recordings a skill already made of a sentence that turned out to be common. */
  const [madeBefore, setMadeBefore] = useState<
    { line: StudioLine; skill: string }[]
  >([]);
  useEffect(() => {
    if (!common || art || !all || !rows) return setMadeBefore([]);
    let alive = true;
    const missing = commonLines(lang, rows, shared).filter(
      (l) => l.status === 'missing' && l.skills,
    );
    if (missing.length)
      voiceSummary(lang).then(
        ({ skills }) => {
          if (!alive) return;
          const made = new Map<string, string>();
          for (const [id, entry] of Object.entries(skills))
            for (const [text, status] of entry.rows)
              if (status === 'approved' && !made.has(lineKey(text)))
                made.set(lineKey(text), id);
          setMadeBefore(
            missing.flatMap((line) => {
              const from = made.get(line.text);
              return from ? [{ line, skill: from }] : [];
            }),
          );
        },
        () => undefined,
      );
    return () => {
      alive = false;
    };
  }, [common, art, all, rows, shared, lang]);
  const reuse = async () => {
    setBatchError('');
    try {
      for (const id of new Set(madeBefore.map((m) => m.skill))) {
        const made = new Map(
          (await savedLines(id, lang)).map((row) => [lineKey(row.text), row]),
        );
        for (const { line } of madeBefore.filter((m) => m.skill === id)) {
          const row = made.get(line.text);
          if (row)
            replaceRow(
              COMMON_VOICE,
              await saveLine(COMMON_VOICE, lang, { ...row, group: null }),
              line.text,
            );
        }
      }
    } catch (err) {
      const problem = err as ApiError;
      setBatchError(
        problem?.isOffline
          ? t('voiceStudio.offline')
          : (problem?.message ?? String(err)),
      );
    }
  };

  const filters: [Filter, string][] = [
    ['all', t('voiceStudio.filterAll', { count: counts.all })],
    ['missing', t('voiceStudio.filterMissing', { count: counts.missing })],
    ['draft', t('voiceStudio.filterDraft', { count: counts.draft })],
    ['approved', t('voiceStudio.filterApproved', { count: counts.approved })],
    ...(counts.changed || filter === 'changed'
      ? [
          [
            'changed',
            t('voiceStudio.filterChanged', { count: counts.changed }),
          ] as [Filter, string],
        ]
      : []),
  ];
  const reader = useReaderName(vox, lang);
  const working =
    !!progress ||
    Object.keys(busy).length > 0 ||
    recorder.recording !== null ||
    job.running ||
    job.sending;
  const actions: LineActions = {
    busy,
    errors,
    recording: recorder.recording,
    playing,
    needsReader,
    provider: vox.provider,
    onPlay: (line) =>
      void (async () => {
        if (line.saved)
          play(`saved:${line.text}`, await savedClipUrl(line.saved.clipId));
      })(),
    onPlayEnglish: (line) => play(`en:${line.text}`, englishClipUrl(line.base)),
    onStop: stop,
    onGenerate: (line) => void generate(line),
    onRecord: record,
    onUpload: upload,
    onApprove: (line, approved) =>
      setStatus(line, approved ? 'approved' : 'draft'),
    onRemove: (line) => void remove(line),
  };

  if (languages.length === 0)
    return (
      <p className="py-10 text-center text-sm text-muted">
        {t('voiceStudio.noLanguages')}
      </p>
    );

  // On a phone an open line has the screen: what is about the whole list waits behind it.
  const listOnly = current && !reviewing ? 'hidden @4xl:block' : '';

  return (
    <div ref={top} className="@container scroll-mt-20 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <VoiceBar
          vox={vox}
          skillId={common ? undefined : skillId}
          locked={working}
        />
        <div className={listOnly}>
          <div className="flex flex-wrap gap-2">
            <UIButton
              disabled={
                needsReader || working || !toMake.length || !rows || !ready
              }
              icon={<Sparkles />}
              onClick={() => setAsking(true)}
            >
              {t('voiceStudio.makeAllMissing', {
                provider: vox.provider,
                count: toMake.length,
              })}
            </UIButton>
            {(reviewing || counts.draft + counts.approved > 0) && (
              <UIButton
                variant="secondary"
                disabled={!!progress}
                aria-pressed={reviewing}
                icon={<Headphones />}
                onClick={() => {
                  stop();
                  setReviewing(!reviewing);
                }}
              >
                {reviewing
                  ? t('voiceStudio.review.backToList')
                  : counts.draft
                    ? t('voiceStudio.review.open', { count: counts.draft })
                    : t('voiceStudio.review.title')}
              </UIButton>
            )}
            {counts.draft > 0 && (
              <UIButton
                variant="secondary"
                disabled={!!progress || job.running}
                icon={<Check />}
                onClick={() => void approveAll()}
              >
                {t('voiceStudio.approveAll', { count: counts.draft })}
              </UIButton>
            )}
          </div>
        </div>
      </div>
      <p className={`text-sm text-muted ${listOnly}`}>
        {t('voiceStudio.scope', {
          count: inGrades.length,
          grades: gradeCapLabel(t, upToGrade),
        })}
        {olderOnly > 0 &&
          ` ${t('voiceStudio.olderHidden', { count: olderOnly, grade: gradeName(t, upToGrade + 1) })}`}
        {commonMissing > 0 &&
          ` ${t('voiceStudio.commonMissing', { count: commonMissing })}`}
        {!ready && rows && ` ${t('voiceStudio.findingCommon')}`}
      </p>
      {needsReader && vox.notes}
      {batchError && (
        <p role="alert" className={themeSystem.flash('error', 'text-sm')}>
          {batchError}
        </p>
      )}
      {progress && (
        <div className="flex items-center gap-3">
          <span role="status">
            {vox.provider} · {progress}
          </span>
          <UIButton
            size="sm"
            variant="secondary"
            onClick={() => batch.current?.abort()}
          >
            {t('voiceStudio.stopRecording')}
          </UIButton>
        </div>
      )}
      {madeBefore.length > 0 && (
        <div className={listOnly}>
          <div
            className={themeSystem.flash(
              'info',
              'flex-wrap items-center justify-between text-sm',
            )}
          >
            <span className="min-w-52 flex-1">
              {t('voiceStudio.madeBefore', { count: madeBefore.length })}
            </span>
            <UIButton
              size="sm"
              variant="secondary"
              onClick={() => void reuse()}
            >
              {t('voiceStudio.reuse')}
            </UIButton>
          </div>
        </div>
      )}

      <VoiceJobPanel
        job={job.job}
        error={job.error}
        sending={job.sending}
        onCancel={() => void job.cancel()}
        onResume={() => void job.resume()}
      />

      {progress ? null : reviewing && rows && skill ? (
        <VoiceReview
          provider={vox.provider}
          needsReader={needsReader}
          lines={inGrades}
          lang={lang}
          dir={dir}
          busy={busy}
          errors={errors}
          recording={recorder.recording}
          playing={playing}
          onPlay={play}
          onStop={stop}
          onApprove={(line) => setStatus(line, 'approved')}
          onUnapprove={(line) => setStatus(line, 'draft')}
          onGenerate={(line) => generate(line)}
          onRecord={record}
          onUpload={upload}
          onClose={() => setReviewing(false)}
        />
      ) : (
        <div className="grid items-start gap-4 @4xl:grid-cols-2">
          <div
            className={`min-w-0 space-y-3 ${current ? 'hidden @4xl:block' : ''}`}
          >
            <UISearchInput
              label={t('voiceStudio.search')}
              value={query}
              onChange={(e) => look(setQuery)(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <div
                role="tablist"
                aria-label={t('voiceStudio.show')}
                className="flex flex-1 flex-wrap gap-1 rounded-xl bg-surface-muted p-1"
              >
                {filters.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={filter === id}
                    onClick={() => look(setFilter)(id)}
                    className={`min-h-9 flex-1 cursor-pointer whitespace-nowrap rounded-lg px-2 text-sm font-bold transition ${filter === id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {!art && lang !== BASE_LANGUAGE && (
                <div className="w-full sm:w-48">
                  <UISelect
                    aria-label={t('voiceStudio.kindOf')}
                    value={kind}
                    onChange={(e) => look(setKind)(e.target.value)}
                  >
                    <option value="all">{t('voiceStudio.kind.all')}</option>
                    {common ? (
                      COMMON_KINDS.map((k) => (
                        <option key={k} value={k}>
                          {t(`voiceStudio.kind.${k}`)}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="own">{t('voiceStudio.kind.own')}</option>
                        <option value="common">
                          {t('voiceStudio.common')}
                        </option>
                      </>
                    )}
                  </UISelect>
                </div>
              )}
            </div>

            {loadError && (
              <p role="alert" className={themeSystem.flash('error', 'text-sm')}>
                {loadError}
              </p>
            )}

            {!rows || !skill ? (
              <p className="py-10 text-center text-sm text-muted">
                {t('voiceStudio.loading')}
              </p>
            ) : visible.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted">
                {t('voiceStudio.nothing')}
              </p>
            ) : (
              <ul
                className={themeSystem.card(
                  'default',
                  'divide-y divide-line overflow-hidden',
                )}
              >
                {visible.slice((at - 1) * PAGE, at * PAGE).map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      aria-current={row.id === current?.id || undefined}
                      onClick={() => {
                        select(row);
                        // On a phone the line takes the list's place: start at its top.
                        if ((top.current?.clientWidth ?? 0) < 896)
                          top.current?.scrollIntoView?.({ block: 'start' });
                      }}
                      className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition hover:bg-surface-muted ${row.id === current?.id ? 'bg-indigo-50 dark:bg-indigo-950/50' : ''}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span
                          lang={lang}
                          dir={dir}
                          className="block break-words text-base font-bold leading-relaxed text-ink"
                        >
                          {row.text}
                        </span>
                        {lang !== BASE_LANGUAGE && (
                          <span
                            lang={BASE_LANGUAGE}
                            className="block text-sm text-muted"
                          >
                            {row.base || t('voiceStudio.noEnglish')}
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <StatusBadge status={row.status} stale={row.stale} />
                        {row.lines.length > 1 && (
                          <span
                            className={`${BADGE} bg-surface-muted text-muted`}
                          >
                            {t('voiceStudio.versions', {
                              count: row.lines.length,
                            })}
                          </span>
                        )}
                        {row.skills && (
                          <span
                            className={`${BADGE} bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300`}
                          >
                            {t('voiceStudio.inSkills', {
                              count: row.skills.length,
                            })}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {visible.length > PAGE && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-muted">
                  {t('voiceStudio.range', {
                    from: (at - 1) * PAGE + 1,
                    to: Math.min(at * PAGE, visible.length),
                    total: visible.length,
                  })}
                </span>
                <UIPagination
                  page={at}
                  pages={pages}
                  onPage={(next) => {
                    setPage(next);
                    top.current?.scrollIntoView?.({ block: 'start' });
                  }}
                />
              </div>
            )}

            {untranslated.length > 0 && (
              <details className={themeSystem.flash('info', 'block text-sm')}>
                <summary className="cursor-pointer font-bold">
                  {t('voiceStudio.untranslated', {
                    count: untranslated.length,
                  })}
                </summary>
                <p className="mt-2 text-xs">
                  {t('voiceStudio.untranslatedNote')}
                </p>
                <ul
                  className="mt-2 list-disc space-y-0.5 pl-5 text-xs"
                  lang={BASE_LANGUAGE}
                >
                  {untranslated.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </details>
            )}
            {!common && (
              <p className="text-xs text-muted">
                {t('voiceStudio.heardNote', { count: heard.length })}{' '}
                {heard.length > 0 && (
                  <button
                    type="button"
                    className="cursor-pointer font-bold text-indigo-600 underline dark:text-indigo-300"
                    onClick={() => {
                      forgetHeardLines(skillId, lang);
                      setHeard([]);
                    }}
                  >
                    {t('voiceStudio.clearHeard')}
                  </button>
                )}
              </p>
            )}
          </div>

          <section
            aria-label={t('voiceStudio.line')}
            className={themeSystem.card(
              'default',
              `min-w-0 p-4 sm:p-5 @4xl:sticky @4xl:top-4 @4xl:max-h-[calc(100dvh-6rem)] @4xl:overflow-y-auto ${current ? '' : 'hidden @4xl:block'}`,
            )}
          >
            {current ? (
              <LineEditor
                key={current.id}
                row={current}
                lang={lang}
                dir={dir}
                canWord={canWord}
                skillId={skillId}
                other={conflicts.get(current.base)}
                actions={actions}
                onStep={step}
                onClose={() => {
                  stop();
                  setSelected(null);
                }}
                onApproved={() => step(1)}
                onSaved={(undo) => {
                  setToast({ message: t('voiceStudio.wordsSaved'), undo });
                }}
              />
            ) : (
              <div className="py-16 text-center">
                <p className="text-base font-extrabold text-ink">
                  {t('voiceStudio.chooseLine')}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {t('voiceStudio.chooseLineNote')}
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      <UIModal
        isOpen={asking}
        onClose={() => setAsking(false)}
        title={t('voiceStudio.askTitle', { count: toMake.length })}
        footer={
          <div className="flex justify-end gap-2">
            <UIButton variant="ghost" onClick={() => setAsking(false)}>
              {t('common.cancel')}
            </UIButton>
            <UIButton
              icon={<Sparkles />}
              onClick={() => {
                setAsking(false);
                void (vox.enabled ? makeVoxMissing() : makeAllMissing());
              }}
            >
              {t('voiceStudio.askMake')}
            </UIButton>
          </div>
        }
      >
        <div className="space-y-2 text-sm text-body">
          <p className="text-base font-bold text-ink">{reader}</p>
          {!vox.enabled && <p>{t('voiceStudio.askCost')}</p>}
          <p>
            {t(
              autoApprove ? 'voiceStudio.askApproved' : 'voiceStudio.askDraft',
            )}
          </p>
          <p>{t('voiceStudio.askWords')}</p>
        </div>
      </UIModal>
      {toast && (
        <UIUndoToast
          message={toast.message}
          actionLabel={t('voiceStudio.undo')}
          onAction={
            toast.undo &&
            (() => {
              const { undo } = toast;
              setToast(null);
              void undo!().then(wordsChanged, () =>
                setToast({ message: t('voiceStudio.undoFailed') }),
              );
            })
          }
          onDone={() => setToast(null)}
        />
      )}
    </div>
  );
}
