import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Mic,
  Pause,
  Play,
  Sparkles,
  Square,
  Undo2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';

import { BASE_LANGUAGE, useT } from '../lib/i18n';
import { themeSystem } from '../lib/themeSystem';
import { clipUrl as englishClipUrl } from '../lib/voiceClips';
import { clipUrl as savedClipUrl } from '../library/clips';
import { gradeName } from '../lib/grades';
import { UIGradeIcon, UIProgressBar } from '../components/ui';
import { BADGE, GRADE_TONE, GROUP_TONE, STATUS_TONE } from './badges';
import type { StudioLine } from './lines';

/**
 * Review, one line at a time: hear it, then approve it, make it again, or move on.
 *
 * Which lines: drafts (the usual job after a run), approved ones (a second
 * listen), or everything recorded. The list is fixed when a set is chosen, so
 * approving a line does not reshuffle what comes next; opening it again starts
 * from the drafts still waiting.
 *
 * Keys, for going through a long skill with one hand: Enter approves, → skips,
 * ← goes back, Space plays again, R makes it again with Gemini, M records,
 * Esc closes.
 */

export type ReviewScope = 'draft' | 'approved' | 'recorded';

const inScope = (line: StudioLine, scope: ReviewScope) =>
  scope === 'recorded' ? line.status !== 'missing' : line.status === scope;

interface Props {
  lines: StudioLine[];
  lang: string;
  dir: 'ltr' | 'rtl';
  busy: Record<string, string>;
  errors: Record<string, string>;
  recording: string | null;
  playing: string;
  onPlay: (id: string, url: string | null | undefined) => void;
  onStop: () => void;
  onApprove: (line: StudioLine) => Promise<void> | void;
  onUnapprove: (line: StudioLine) => Promise<void> | void;
  provider?: string;
  needsReader?: boolean;
  onGenerate: (line: StudioLine) => Promise<void> | void;
  onRecord: (line: StudioLine) => void;
  onUpload: (line: StudioLine, file: File | undefined) => void;
  onClose: () => void;
}

export function VoiceReview(props: Props) {
  const { lines, lang, dir, busy, errors, recording, playing, onPlay, onStop } =
    props;
  const { t } = useT();
  const count = (scope: ReviewScope) =>
    lines.filter((l) => inScope(l, scope)).length;
  const [scope, setScope] = useState<ReviewScope>(() =>
    count('draft') ? 'draft' : 'recorded',
  );
  const [queue, setQueue] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [advanceAfter, setAdvanceAfter] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // A new set: fixed now, so working through it does not move it.
  const linesRef = useRef(lines);
  linesRef.current = lines;
  useEffect(() => {
    setQueue(
      linesRef.current.filter((l) => inScope(l, scope)).map((l) => l.text),
    );
    setIndex(0);
  }, [scope]);

  const byText = useMemo(() => new Map(lines.map((l) => [l.text, l])), [lines]);
  const line =
    queue[index] !== undefined ? byText.get(queue[index]) : undefined;
  const finished = queue.length > 0 && index >= queue.length;

  const go = useCallback(
    (step: number) => {
      onStop();
      setIndex((i) => Math.max(0, Math.min(queue.length, i + step)));
    },
    [onStop, queue.length],
  );

  // Hear each line as it comes up — once, and not over a take that is already playing.
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const clipId = line?.saved?.clipId;
  const playSaved = useCallback(async () => {
    if (!line?.saved) return;
    onPlay(`saved:${line.text}`, await savedClipUrl(line.saved.clipId));
  }, [line, onPlay]);
  useEffect(() => {
    if (!line || !clipId || playingRef.current === `saved:${line.text}`) return;
    void playSaved();
    // Only when the line or its recording changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line?.text, clipId]);

  // Approving moves on once the save has landed; a failed save stays put to show why.
  useEffect(() => {
    if (!advanceAfter) return;
    const target = byText.get(advanceAfter);
    if (target?.status === 'approved') {
      setAdvanceAfter(null);
      if (queue[index] === advanceAfter) go(1);
    } else if (errors[advanceAfter]) setAdvanceAfter(null);
  }, [advanceAfter, byText, errors, go, index, queue]);

  const approve = useCallback(() => {
    if (!line || busy[line.text]) return;
    if (line.status === 'approved') {
      go(1);
      return;
    }
    setAdvanceAfter(line.text);
    void props.onApprove(line);
  }, [busy, go, line, props]);

  // Keys work anywhere on the page, except while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName))
      ) {
        if (!(el.tagName === 'BUTTON' && e.key !== 'Enter' && e.key !== ' '))
          return;
      }
      const key = e.key.toLowerCase();
      if (key === 'escape') props.onClose();
      else if (!line) return;
      else if (key === 'enter') approve();
      else if (key === 'arrowright') go(1);
      else if (key === 'arrowleft') go(-1);
      else if (key === ' ') void playSaved();
      else if (key === 'r' && !props.needsReader) void props.onGenerate(line);
      else if (key === 'm') props.onRecord(line);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [approve, go, line, playSaved, props]);

  const scopes: [ReviewScope, string][] = [
    ['draft', t('voiceStudio.review.scopeDraft', { count: count('draft') })],
    [
      'approved',
      t('voiceStudio.review.scopeApproved', { count: count('approved') }),
    ],
    [
      'recorded',
      t('voiceStudio.review.scopeAll', { count: count('recorded') }),
    ],
  ];
  const working = line ? busy[line.text] : undefined;
  const isRecording = line !== undefined && recording === line.text;
  const isPlaying = line !== undefined && playing === `saved:${line.text}`;

  return (
    <section
      aria-label={t('voiceStudio.review.title')}
      className="space-y-5 rounded-2xl border-2 border-line bg-surface p-4 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          role="tablist"
          aria-label={t('voiceStudio.review.which')}
          className="flex min-w-0 flex-1 flex-wrap gap-1 rounded-xl bg-surface-muted p-1"
        >
          {scopes.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={scope === id}
              onClick={() => setScope(id)}
              className={`flex-1 cursor-pointer whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-bold transition sm:text-sm ${scope === id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={props.onClose}
          aria-label={t('voiceStudio.review.close')}
          className={themeSystem.button('ghost', 'icon')}
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {queue.length > 0 && (
        <UIProgressBar
          value={Math.min(index + (finished ? 0 : 1), queue.length)}
          max={queue.length}
          size="sm"
          label={t('voiceStudio.review.title')}
          caption={t('voiceStudio.review.position', {
            at: Math.min(index + 1, queue.length),
            total: queue.length,
          })}
        />
      )}

      {!line ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-500" aria-hidden />
          <p className="text-lg font-bold text-ink">
            {finished
              ? t('voiceStudio.review.finished')
              : t('voiceStudio.review.empty')}
          </p>
          <p className="max-w-sm text-sm text-muted">
            {finished
              ? t('voiceStudio.review.finishedNote')
              : t('voiceStudio.review.emptyNote')}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {finished && (
              <button
                type="button"
                onClick={() => go(-queue.length)}
                className={themeSystem.button('secondary', 'md')}
              >
                <Undo2 className="h-4 w-4" aria-hidden />{' '}
                {t('voiceStudio.review.again')}
              </button>
            )}
            <button
              type="button"
              onClick={props.onClose}
              className={themeSystem.button('primary', 'md')}
            >
              {t('voiceStudio.review.backToList')}
            </button>
          </div>
        </div>
      ) : (
        <div aria-busy={Boolean(working)} className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`${BADGE} ${STATUS_TONE[line.status]}`}>
              {t(`voiceStudio.status.${line.status}`)}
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
            {line.changed && (
              <span className={`${BADGE} ${STATUS_TONE.missing}`}>
                {t('voiceStudio.englishChanged')}
              </span>
            )}
            {line.label && (
              <span className="min-w-0 truncate text-xs text-muted">
                {line.label}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => (isPlaying ? onStop() : void playSaved())}
              disabled={!line.saved}
              aria-label={
                isPlaying
                  ? t('voiceStudio.review.pause')
                  : t('voiceStudio.review.replay')
              }
              className="flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center rounded-full bg-indigo-600 text-white shadow-md transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isPlaying ? (
                <Pause className="h-7 w-7" aria-hidden />
              ) : (
                <Play className="ml-1 h-7 w-7" aria-hidden />
              )}
            </button>
            <div className="min-w-0 flex-1 space-y-2">
              <p
                lang={lang}
                dir={dir}
                className="text-2xl font-bold leading-relaxed text-ink sm:text-3xl"
              >
                {line.text}
              </p>
              {line.base && (
                <button
                  type="button"
                  onClick={() =>
                    onPlay(`en:${line.text}`, englishClipUrl(line.base))
                  }
                  className="flex max-w-full cursor-pointer items-start gap-1.5 text-left text-sm text-muted hover:text-ink"
                  lang={BASE_LANGUAGE}
                >
                  <Volume2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>{line.base}</span>
                </button>
              )}
            </div>
          </div>

          {errors[line.text] && (
            <p role="alert" className={themeSystem.flash('error', 'text-sm')}>
              {errors[line.text]}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 border-t-2 border-line pt-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-muted">
                {t('voiceStudio.review.makeAgain')}
              </span>
              <button
                type="button"
                disabled={props.needsReader || Boolean(working) || recording !== null}
                onClick={() => void props.onGenerate(line)}
                className={themeSystem.button('secondary', 'sm')}
              >
                <Sparkles className="h-4 w-4" aria-hidden />{' '}
                {working === 'generating'
                  ? t('voiceStudio.making')
                  : t('voiceStudio.remake', { provider: props.provider ?? 'Gemini' })}
              </button>
              <button
                type="button"
                disabled={
                  Boolean(working) || (recording !== null && !isRecording)
                }
                onClick={() => props.onRecord(line)}
                className={themeSystem.button(
                  isRecording ? 'danger' : 'secondary',
                  'sm',
                )}
              >
                {isRecording ? (
                  <Square className="h-4 w-4" aria-hidden />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden />
                )}{' '}
                {isRecording
                  ? t('voiceStudio.stopRecording')
                  : t('voiceStudio.record')}
              </button>
              <button
                type="button"
                disabled={Boolean(working) || recording !== null}
                onClick={() => fileInput.current?.click()}
                className={themeSystem.button('secondary', 'sm')}
              >
                <Upload className="h-4 w-4" aria-hidden />{' '}
                {t('voiceStudio.upload')}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  props.onUpload(line, e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => go(-1)}
                aria-label={t('voiceStudio.review.previous')}
                className={themeSystem.button('ghost', 'icon')}
              >
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              {line.status === 'approved' ? (
                <button
                  type="button"
                  disabled={Boolean(working)}
                  onClick={() => void props.onUnapprove(line)}
                  className={themeSystem.button('secondary', 'md')}
                >
                  <Undo2 className="h-4 w-4" aria-hidden />{' '}
                  {t('voiceStudio.unapprove')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => go(1)}
                  className={themeSystem.button('secondary', 'md')}
                >
                  {t('voiceStudio.review.skip')}{' '}
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </button>
              )}
              <button
                type="button"
                disabled={Boolean(working) || !line.saved}
                onClick={approve}
                className={themeSystem.button(
                  line.status === 'approved' ? 'secondary' : 'success',
                  'md',
                )}
              >
                {line.status === 'approved' ? (
                  <>
                    {t('voiceStudio.review.next')}{' '}
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" aria-hidden />{' '}
                    {t('voiceStudio.review.approve')}
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="hidden text-xs text-muted sm:block">
            {t('voiceStudio.review.keys', { provider: props.provider ?? 'Gemini' })}
          </p>
        </div>
      )}
    </section>
  );
}
