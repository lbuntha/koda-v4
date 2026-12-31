import { useVoxReader } from './useVoxReader';
import { voxVoice } from '../library/voxApi';
import { artVoiceLines } from './artLines';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Headphones,
  Mic,
  Pause,
  Play,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';

import { BASE_LANGUAGE, useT } from '../lib/i18n';
import { themeSystem } from '../lib/themeSystem';
import { ApiError } from '../lib/sync';
import { clipUrl as englishClipUrl } from '../lib/voiceClips';
import { forgetHeardLines, heardLines } from '../lib/heardLines';
import { clipUrl as savedClipUrl } from '../library/clips';
import { useRecorder } from '../library/studio/recorder';
import { loadSkill } from '../skills/registry';
import { COMMON_VOICE } from '../lib/voiceClips';
import { commonVoiceLines } from '../voice/common/lines';
import { gradeName } from '../lib/grades';
import { UIGradeIcon, UISearchInput } from '../components/ui';
import { declaredVoiceLines } from './declared';
import {
  countLines,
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
import { gradeCapLabel, VoiceSettings } from './VoiceSettings';
import { VoiceReview } from './VoiceReview';
import { BADGE, GRADE_TONE, GROUP_TONE, STATUS_TONE } from './badges';
import {
  geminiLine,
  removeLine,
  saveLine,
  savedLines,
  uploadRecording,
} from './api';

/**
 * Voice Studio: a skill's voice in one language, line by line.
 *
 * Pick a skill and a language. Every line the skill says is listed beside its
 * English — lesson intros, the skill's own lines, and anything this device
 * heard it say while someone played it. Each line can be made with Gemini,
 * recorded on the microphone or uploaded, played back, made again as often as
 * it takes, approved, or removed. Children only ever hear approved lines.
 */

type Filter = 'all' | LineStatus | 'changed';
const PAGE = 30;

/**
 * One skill's voice in another language — or the shared voice, as `common`.
 * Used by a skill's Voice tab and by Voice Studio, which is why the skill is a
 * prop: nothing here picks one.
 */
export function VoiceWorkbench({ skillId, art = false }: { skillId: string; art?: boolean }) {
  const { t } = useT();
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
  const [heard, setHeard] = useState<string[]>([]);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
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
      const source: Promise<VoiceSource | undefined> =
        skillId === COMMON_VOICE
          ? Promise.resolve({
              manifest: { id: COMMON_VOICE },
              lessons: [],
              voiceLines: art ? artVoiceLines : commonVoiceLines,
            })
          : loadSkill(skillId);
      const [loaded, list] = await Promise.all([
        source,
        savedLines(skillId, lang),
      ]);
      setSkill(loaded ?? null);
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
  }, [skillId, lang, art]);

  useEffect(() => {
    stop();
    setShown(PAGE);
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

  const lines = useMemo(
    () => {
      if (!skill || !rows) return [];
      const all = studioLines(skill, lang, heard, rows);
      return art ? all.filter(line => line.source === 'skill') : all;
    },
    [skill, rows, lang, heard, art],
  );
  // Declared English this skill never translated: a text job before a voice one.
  const untranslated = useMemo(
    () =>
      skill ? declaredVoiceLines(skill.manifest.id, lang).untranslated : [],
    [skill, lang],
  );
  // Only the grades that get a voice; older students read on their own.
  const inGrades = lines.filter((line) => line.grade <= upToGrade);
  const olderOnly = lines.length - inGrades.length;
  const counts = countLines(inGrades);
  const needle = query.trim().toLowerCase();
  const visible = inGrades.filter((line) => {
    if (
      filter === 'changed'
        ? !line.changed
        : filter !== 'all' && line.status !== filter
    )
      return false;
    return (
      !needle ||
      `${line.text} ${line.base} ${line.label ?? ''}`
        .toLowerCase()
        .includes(needle)
    );
  });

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
  const replaceRow = (row: SavedLine | null, text: string) =>
    setRows((current) => {
      const rest = (current ?? []).filter((r) => r.text !== text);
      return row ? [...rest, row] : rest;
    });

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
    const clipId = await uploadRecording(blob);
    const row = await saveLine(skillId, lang, {
      text: line.text,
      base: line.base,
      clipId,
      status: autoApprove ? 'approved' : 'draft',
      group: line.group ?? null,
    });
    replaceRow(row, line.text);
    if (line.source === 'heard') forgetHeardLines(skillId, lang, line.text);
    if (listen) play(`saved:${line.text}`, await savedClipUrl(clipId));
  };

  const synthesize = async (line: StudioLine, signal?: AbortSignal) => {
    if (!vox.enabled) return geminiLine(line.text, lang, voice);
    if (!vox.selected) throw new Error(t('studio.voice.chooseVoxFirst'));
    if (line.text.trim().length > 400) throw new Error(t('voiceStudio.voxLong'));
    return voxVoice(line.text, vox.selected.id, vox.style, signal);
  };
  const generate = (line: StudioLine) =>
    run(line, 'generating', async () => keep(line, await synthesize(line)));

  const makeVoxMissing = async () => {
    if (needsReader || batch.current) return;
    const controller = new AbortController();
    batch.current = controller;
    const missing = inGrades.filter((line) => line.status === 'missing');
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
      if (!controller.signal.aborted) setBatchError(err instanceof Error ? err.message : String(err));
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
        await saveLine(skillId, lang, {
          ...line.saved,
          base: line.base || line.saved.base,
          status,
        }),
        line.text,
      );
    });
  const remove = (line: StudioLine) =>
    run(line, 'remove', async () => {
      await removeLine(skillId, lang, line.text);
      replaceRow(null, line.text);
    });

  /** One click: the server voices every missing line in these grades. */
  const makeAllMissing = () =>
    job.start(
      voice,
      autoApprove,
      inGrades
        .filter((l) => l.status === 'missing')
        .map((l) => ({ text: l.text, base: l.base, group: l.group ?? null })),
    );
  const approveAll = async () => {
    for (const line of inGrades.filter((l) => l.status === 'draft'))
      await setStatus(line, 'approved');
  };

  const filters: [Filter, string][] = [
    ['all', t('voiceStudio.filterAll', { count: counts.all })],
    ['missing', t('voiceStudio.filterMissing', { count: counts.missing })],
    ['draft', t('voiceStudio.filterDraft', { count: counts.draft })],
    ['approved', t('voiceStudio.filterApproved', { count: counts.approved })],
    ['changed', t('voiceStudio.filterChanged', { count: counts.changed })],
  ];

  if (languages.length === 0)
    return (
      <p className="py-10 text-center text-sm text-muted">
        {t('voiceStudio.noLanguages')}
      </p>
    );

  return (
    <div className="space-y-4">
      <section className="space-y-4 rounded-2xl border-2 border-line bg-surface p-3 sm:p-4">
        <fieldset className="min-w-0 space-y-3" disabled={!!progress || Object.keys(busy).length > 0 || recorder.recording !== null || job.running || job.sending}>
          {vox.sources}
          <VoiceSettings skillId={skillId} reader={vox.enabled ? vox.fields : undefined} />
          {vox.notes}
        </fieldset>
        {batchError && <p role="alert">{batchError}</p>}
        {progress && <div className="flex items-center gap-3">
          <span role="status">{vox.provider} · {progress}</span>
          <button type="button" className={themeSystem.button('secondary', 'sm')}
            onClick={() => batch.current?.abort()}>{t('voiceStudio.stopRecording')}</button>
        </div>}
        <div className="flex flex-col gap-3 border-t-2 border-line pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">
            {t('voiceStudio.scope', {
              count: inGrades.length,
              grades: gradeCapLabel(t, upToGrade),
            })}
            {olderOnly > 0 &&
              ` ${t('voiceStudio.olderHidden', { count: olderOnly, grade: gradeName(t, upToGrade + 1) })}`}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={needsReader || !!progress || recorder.recording !== null || Object.keys(busy).length > 0 || !counts.missing || !rows || job.running || job.sending}
              onClick={() => void (vox.enabled ? makeVoxMissing() : makeAllMissing())}
              className={themeSystem.button('primary', 'md')}
            >
              <Sparkles className="h-4 w-4" aria-hidden />{' '}
              {t('voiceStudio.makeAllMissing', { provider: vox.provider, count: counts.missing })}
            </button>
            <button
              type="button"
              disabled={!!progress || (!counts.draft && !counts.approved)}
              aria-pressed={reviewing}
              onClick={() => {
                stop();
                setReviewing(!reviewing);
              }}
              className={themeSystem.button('secondary', 'md')}
            >
              <Headphones className="h-4 w-4" aria-hidden />{' '}
              {reviewing
                ? t('voiceStudio.review.backToList')
                : counts.draft
                  ? t('voiceStudio.review.open', { count: counts.draft })
                  : t('voiceStudio.review.title')}
            </button>
            <button
              type="button"
              disabled={!!progress || !counts.draft || job.running}
              onClick={() => void approveAll()}
              className={themeSystem.button('secondary', 'md')}
            >
              <Check className="h-4 w-4" aria-hidden />{' '}
              {t('voiceStudio.approveAll', { count: counts.draft })}
            </button>
          </div>
        </div>
      </section>

      <VoiceJobPanel
        job={job.job}
        error={job.error}
        sending={job.sending}
        onCancel={() => void job.cancel()}
        onResume={() => void job.resume()}
      />

      {progress ? null : reviewing && rows && skill ? (
        <VoiceReview
          provider={vox.provider} needsReader={needsReader}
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
        <>
          <div className="space-y-3">
            <UISearchInput
              label={t('voiceStudio.search')}
              placeholder={t('voiceStudio.search')}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShown(PAGE);
              }}
            />
            <div
              role="tablist"
              aria-label={t('voiceStudio.show')}
              className="flex flex-wrap gap-1 rounded-xl bg-surface-muted p-1"
            >
              {filters.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={filter === id}
                  onClick={() => {
                    setFilter(id);
                    setShown(PAGE);
                  }}
                  className={`flex-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-bold transition cursor-pointer sm:text-sm ${filter === id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted">
              {t('voiceStudio.heardNote', { count: heard.length })}{' '}
              {heard.length > 0 && (
                <button
                  type="button"
                  className="font-bold text-indigo-600 underline dark:text-indigo-300"
                  onClick={() => {
                    forgetHeardLines(skillId, lang);
                    setHeard([]);
                  }}
                >
                  {t('voiceStudio.clearHeard')}
                </button>
              )}
            </p>
          </div>

          {untranslated.length > 0 && (
            <div className={themeSystem.flash('info', 'text-sm')}>
              <details className="w-full">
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
            </div>
          )}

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
            <ul className="space-y-3">
              {visible.slice(0, shown).map((line) => (
                <LineRow
                  provider={vox.provider} needsReader={needsReader}
                  key={line.text}
                  line={line}
                  lang={lang}
                  dir={dir}
                  busy={busy[line.text]}
                  error={errors[line.text]}
                  recording={recorder.recording === line.text}
                  anyRecording={recorder.recording !== null}
                  playing={playing}
                  onPlayEnglish={() =>
                    play(`en:${line.text}`, englishClipUrl(line.base))
                  }
                  onPlaySaved={async () =>
                    line.saved &&
                    play(
                      `saved:${line.text}`,
                      await savedClipUrl(line.saved.clipId),
                    )
                  }
                  onStop={stop}
                  onGenerate={() => void generate(line)}
                  onRecord={() => record(line)}
                  onUpload={(file) => upload(line, file)}
                  onApprove={() =>
                    void setStatus(
                      line,
                      line.status === 'approved' ? 'draft' : 'approved',
                    )
                  }
                  onRemove={() => void remove(line)}
                />
              ))}
            </ul>
          )}

          {visible.length > shown && (
            <div className="flex flex-col items-center gap-2 pb-6">
              <p className="text-xs text-muted">
                {t('voiceStudio.showing', { shown, total: visible.length })}
              </p>
              <button
                type="button"
                onClick={() => setShown(shown + PAGE)}
                className={themeSystem.button('secondary', 'md')}
              >
                {t('voiceStudio.more')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function LineRow(props: {
  provider: string;
  needsReader: boolean;
  line: StudioLine;
  lang: string;
  dir: 'ltr' | 'rtl';
  busy?: string;
  error?: string;
  recording: boolean;
  anyRecording: boolean;
  playing: string;
  onPlayEnglish(): void;
  onPlaySaved(): void;
  onStop(): void;
  onGenerate(): void;
  onRecord(): void;
  onUpload(file: File | undefined): void;
  onApprove(): void;
  onRemove(): void;
}) {
  const { t } = useT();
  const { line, busy, recording, playing } = props;
  const fileInput = useRef<HTMLInputElement>(null);
  const sameWords = props.lang === BASE_LANGUAGE;
  const hasEnglish = Boolean(line.base && englishClipUrl(line.base));
  const icon =
    'inline-flex h-10 items-center gap-1.5 rounded-xl border-2 border-line bg-surface px-3 text-sm font-bold text-ink transition hover:bg-surface-muted disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed';
  const locked = Boolean(busy) || (props.anyRecording && !recording);
  const PlayIcon = (id: string) => (playing === id ? Pause : Play);
  const EnglishIcon = PlayIcon(`en:${line.text}`);
  const SavedIcon = PlayIcon(`saved:${line.text}`);

  return (
    <li
      className="rounded-2xl border-2 border-line bg-surface p-3 sm:p-4"
      aria-busy={Boolean(busy)}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className={`${BADGE} ${STATUS_TONE[line.status]}`}>
          {t(`voiceStudio.status.${line.status}`)}
        </span>
        {line.changed && (
          <span
            className={`${BADGE} bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300`}
          >
            {t('voiceStudio.englishChanged')}
          </span>
        )}
        <span className={`${BADGE} bg-surface-muted text-muted`}>
          {t(`voiceStudio.source.${line.source}`)}
        </span>
        <span className={`${BADGE} ${GRADE_TONE} inline-flex items-center gap-1`}>
          <UIGradeIcon grade={line.grade} className="size-4" />
          {t('voiceStudio.fromGrade', { grade: gradeName(t, line.grade) })}
        </span>
        {line.group && (
          <span className={`${BADGE} ${GROUP_TONE}`}>
            {t('voiceStudio.reaction', { name: line.group })}
          </span>
        )}
        {line.label && (
          <span className="min-w-0 truncate text-xs text-muted">
            {line.label}
          </span>
        )}
      </div>

      <div
        className={`grid gap-2 md:gap-4 ${sameWords ? '' : 'md:grid-cols-2'}`}
      >
        <div
          hidden={sameWords && !hasEnglish}
          className="flex items-start gap-2 rounded-xl bg-surface-muted px-3 py-2 text-sm text-ink"
          lang={BASE_LANGUAGE}
        >
          {hasEnglish && (
            <button
              type="button"
              aria-label={t('voiceStudio.playEnglish')}
              onClick={() =>
                playing === `en:${line.text}`
                  ? props.onStop()
                  : props.onPlayEnglish()
              }
              className="mt-0.5 shrink-0 text-muted hover:text-ink cursor-pointer"
            >
              <EnglishIcon className="h-4 w-4" aria-hidden />
            </button>
          )}
          <span className={line.base ? '' : 'italic text-muted'}>
            {line.base || t('voiceStudio.noEnglish')}
          </span>
        </div>
        <div
          className="rounded-xl border-2 border-line px-3 py-2 text-base text-ink"
          lang={props.lang}
          dir={props.dir}
        >
          {line.text}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {line.saved && (
          <button
            type="button"
            disabled={locked}
            onClick={() =>
              playing === `saved:${line.text}`
                ? props.onStop()
                : props.onPlaySaved()
            }
            className={icon}
          >
            <SavedIcon className="h-4 w-4" aria-hidden />{' '}
            {t('voiceStudio.play')}
          </button>
        )}
        <button
          type="button"
          disabled={locked || props.needsReader}
          onClick={props.onGenerate}
          className={icon}
        >
          <Sparkles className="h-4 w-4" aria-hidden />{' '}
          {busy === 'generating'
            ? t('voiceStudio.making')
            : line.saved
              ? t('voiceStudio.remake', { provider: props.provider })
              : props.provider}
        </button>
        <button
          type="button"
          disabled={Boolean(busy) || (props.anyRecording && !recording)}
          onClick={props.onRecord}
          className={
            recording
              ? `${icon} border-rose-400 text-rose-700 dark:text-rose-300`
              : icon
          }
          aria-pressed={recording}
        >
          {recording ? (
            <Square className="h-4 w-4" aria-hidden />
          ) : (
            <Mic className="h-4 w-4" aria-hidden />
          )}
          {recording
            ? t('voiceStudio.stopRecording')
            : line.saved
              ? t('voiceStudio.reRecord')
              : t('voiceStudio.record')}
        </button>
        <button
          type="button"
          disabled={locked}
          onClick={() => fileInput.current?.click()}
          className={icon}
        >
          <Upload className="h-4 w-4" aria-hidden /> {t('voiceStudio.upload')}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="audio/*"
          className="hidden"
          aria-label={t('voiceStudio.upload')}
          onChange={(e) => {
            props.onUpload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {line.saved && (
          <>
            <button
              type="button"
              disabled={locked}
              onClick={props.onApprove}
              className={icon}
            >
              {line.status === 'approved' ? (
                <Undo2 className="h-4 w-4" aria-hidden />
              ) : (
                <Check className="h-4 w-4" aria-hidden />
              )}
              {line.status === 'approved'
                ? t('voiceStudio.unapprove')
                : t('voiceStudio.approve')}
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={props.onRemove}
              className={icon}
              aria-label={t('voiceStudio.remove')}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </>
        )}
      </div>
      {busy && busy !== 'generating' && (
        <p className="mt-2 text-xs text-muted">{t('voiceStudio.saving')}</p>
      )}
      {props.error && (
        <p role="alert" className={themeSystem.flash('error', 'mt-2 text-sm')}>
          {props.error}
        </p>
      )}
    </li>
  );
}
