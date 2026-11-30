import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';

import { useT } from '../lib/i18n';
import { themeSystem } from '../lib/themeSystem';
import type { ApiError } from '../lib/sync';
import {
  cancelVoiceJob,
  latestVoiceJob,
  refreshDevice,
  resumeVoiceJob,
  startVoiceJob,
  voiceJob,
  type GeminiVoice,
  type VoiceJob,
  type VoiceJobLine,
} from './api';

/** How often a running job is read. The server does the work; this only watches. */
export const POLL_MS = 3000;

const say = (err: unknown, offline: string) => {
  const problem = err as ApiError;
  return problem?.isOffline ? offline : (problem?.message ?? String(err));
};

/**
 * The server-side "make all" run for one skill and language: the newest one is
 * found when the page opens (so a run started earlier, or on another computer,
 * shows up), and read every few seconds while it runs.
 *
 * `onProgress` runs whenever more lines are made, so the list fills in as the
 * server works.
 */
export function useVoiceJob(
  skillId: string,
  lang: string,
  onProgress: () => void,
) {
  const { t } = useT();
  const [job, setJob] = useState<VoiceJob | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const progress = useRef(onProgress);
  progress.current = onProgress;
  const offline = useRef('');
  offline.current = t('voiceStudio.offline');

  useEffect(() => {
    let alive = true;
    setJob(null);
    setError('');
    latestVoiceJob(skillId, lang)
      .then((found) => alive && setJob(found))
      .catch(() => {
        /* No run to show is fine; starting one reports its own errors. */
      });
    return () => {
      alive = false;
    };
  }, [skillId, lang]);

  const id = job?.id;
  const running = job?.status === 'running';
  useEffect(() => {
    if (!id || !running) return;
    const timer = setInterval(() => {
      voiceJob(id)
        .then((next) =>
          setJob((current) => (current?.id === id ? next : current)),
        )
        .catch(() => {
          /* A missed read is retried on the next tick. */
        });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [id, running]);

  const made = job?.made;
  const status = job?.status;
  useEffect(() => {
    if (!made && status === 'running') return;
    if (made !== undefined) progress.current();
    if (status && status !== 'running') refreshDevice(skillId, lang);
    // Only when the server has made more, or the run ended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [made, status]);

  const act = useCallback(
    async (call: () => Promise<VoiceJob>) => {
      setSending(true);
      setError('');
      try {
        setJob(await call());
      } catch (err) {
        const code = (err as ApiError)?.code;
        if (code === 'job_running') {
          // Someone (maybe this author, in another tab) already started one: show it.
          const current = await latestVoiceJob(skillId, lang).catch(() => null);
          if (current) setJob(current);
        }
        setError(say(err, offline.current));
      } finally {
        setSending(false);
      }
    },
    [skillId, lang],
  );

  return {
    job,
    error,
    sending,
    running,
    start: (voice: GeminiVoice, autoApprove: boolean, lines: VoiceJobLine[]) =>
      act(() =>
        startVoiceJob({ skill: skillId, lang, voice, autoApprove, lines }),
      ),
    cancel: () => (id ? act(() => cancelVoiceJob(id)) : Promise.resolve()),
    resume: () => (id ? act(() => resumeVoiceJob(id)) : Promise.resolve()),
  };
}

export function VoiceJobPanel({
  job,
  error,
  sending,
  onCancel,
  onResume,
}: {
  job: VoiceJob | null;
  error: string;
  sending: boolean;
  onCancel: () => void;
  onResume: () => void;
}) {
  const { t } = useT();
  if (!job && !error) return null;
  if (!job)
    return (
      <p role="alert" className={themeSystem.flash('error', 'text-sm')}>
        {error}
      </p>
    );

  const settled = job.made + job.skipped + job.failed;
  const pct = job.total ? Math.round((settled / job.total) * 100) : 0;
  const counts = t('voiceStudio.job.counts', {
    made: job.made,
    skipped: job.skipped,
    failed: job.failed,
  });
  const title =
    job.status === 'running'
      ? t('voiceStudio.job.running', { done: settled, total: job.total })
      : t(`voiceStudio.job.${job.status}`, { made: job.made });
  const canResume =
    job.status !== 'running' && (job.status !== 'done' || job.failed > 0);

  return (
    <section
      aria-label={t('voiceStudio.job.title')}
      aria-live="polite"
      className="space-y-2 rounded-2xl border-2 border-line bg-surface p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-ink">{title}</p>
        {job.status === 'running' ? (
          <button
            type="button"
            disabled={sending || job.cancelRequested}
            onClick={onCancel}
            className={themeSystem.button('secondary', 'sm')}
          >
            <Square className="h-4 w-4" aria-hidden />{' '}
            {job.cancelRequested
              ? t('voiceStudio.job.stopping')
              : t('voiceStudio.job.cancel')}
          </button>
        ) : (
          canResume && (
            <button
              type="button"
              disabled={sending}
              onClick={onResume}
              className={themeSystem.button('secondary', 'sm')}
            >
              <Play className="h-4 w-4" aria-hidden />{' '}
              {job.status === 'done'
                ? t('voiceStudio.job.retryFailed')
                : t('voiceStudio.job.resume')}
            </button>
          )
        )}
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={job.total}
        aria-valuenow={settled}
        aria-label={t('voiceStudio.job.title')}
        className="h-2 overflow-hidden rounded-full bg-surface-muted"
      >
        <div
          className={`h-full rounded-full transition-all ${job.failed && job.status !== 'running' ? 'bg-rose-500' : 'bg-indigo-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-muted">{counts}</p>
      {job.status === 'running' && (
        <p className="text-xs text-muted">{t('voiceStudio.job.closeOk')}</p>
      )}
      {job.message && (
        <p className="text-xs font-bold text-rose-600 dark:text-rose-300">
          {job.message}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="text-xs font-bold text-rose-600 dark:text-rose-300"
        >
          {error}
        </p>
      )}
      {job.errors.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-bold text-ink">
            {t('voiceStudio.job.errors', { count: job.errors.length })}
          </summary>
          <ul className="mt-1 space-y-1">
            {job.errors.map((e, i) => (
              <li key={`${e.text}-${i}`}>
                <span lang={job.lang} className="font-bold">
                  {e.text}
                </span>{' '}
                — {e.message}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
