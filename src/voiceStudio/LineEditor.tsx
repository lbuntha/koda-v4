import { useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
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
import { gradeName } from '../lib/grades';
import { themeSystem } from '../lib/themeSystem';
import { clipUrl as englishClipUrl, COMMON_VOICE } from '../lib/voiceClips';
import { UIButton, UIGradeIcon, UIPagination } from '../components/ui';
import { BADGE, GRADE_TONE, GROUP_TONE, STATUS_TONE } from './badges';
import type { StudioLine } from './lines';
import { wordsOf, type StudioRow } from './rows';
import { skillName, type TwoWording } from './shared';
import { WordsField } from './WordsField';

/** Versions on one page of a row that has many. */
const VERSIONS = 6;

/** What can be done with a recording; the list and this editor share them. */
export interface LineActions {
  busy: Record<string, string>;
  errors: Record<string, string>;
  recording: string | null;
  playing: string;
  /** AI cannot read yet: no voice is chosen. */
  needsReader: boolean;
  provider: string;
  onPlay(line: StudioLine): void;
  onPlayEnglish(line: StudioLine): void;
  onStop(): void;
  onGenerate(line: StudioLine): void;
  onRecord(line: StudioLine): void;
  onUpload(line: StudioLine, file: File | undefined): void;
  onApprove(line: StudioLine, approved: boolean): Promise<void>;
  onRemove(line: StudioLine): void;
}

export function StatusBadge({
  status,
  stale,
}: {
  status: StudioLine['status'];
  stale?: boolean;
}) {
  const { t } = useT();
  return (
    <span className={`${BADGE} whitespace-nowrap ${STATUS_TONE[status]}`}>
      {t(
        stale && status === 'missing'
          ? 'voiceStudio.wordsChanged'
          : `voiceStudio.status.${status}`,
      )}
    </span>
  );
}

/**
 * One line, put right from top to bottom: what it means, its words, its sound,
 * and where children hear it.
 */
export function LineEditor({
  row,
  lang,
  dir,
  canWord,
  skillId,
  other,
  actions,
  onStep,
  onClose,
  onApproved,
  onSaved,
}: {
  row: StudioRow;
  lang: string;
  dir: 'ltr' | 'rtl';
  canWord: boolean;
  skillId: string;
  /** The same English, said another way in other skills. */
  other?: TwoWording;
  actions: LineActions;
  onStep: (step: 1 | -1) => void;
  onClose: () => void;
  onApproved: () => void;
  onSaved: (undo: () => Promise<void>) => void;
}) {
  const { t } = useT();
  const [dirty, setDirty] = useState(false);
  const [suggestion, setSuggestion] = useState<string>();
  const [page, setPage] = useState(1);
  const line = row.lines[0];
  const many = row.lines.length > 1;
  const english = lang === BASE_LANGUAGE;
  const skills = row.skills ?? (skillId === COMMON_VOICE ? [] : [skillId]);
  const hasEnglish = Boolean(line.base && englishClipUrl(line.base));
  const others =
    row.wordings.length === 1 && canWord
      ? (other?.variants.filter((v) => v.text !== line.text) ?? [])
      : [];
  const pages = Math.ceil(row.lines.length / VERSIONS);
  const heading = 'text-sm font-extrabold text-ink';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <UIButton
          size="sm"
          variant="ghost"
          icon={<ChevronLeft />}
          className="@4xl:hidden"
          onClick={onClose}
        >
          {t('voiceStudio.allLines')}
        </UIButton>
        <div className="flex gap-2">
          <UIButton
            size="sm"
            variant="secondary"
            aria-label={t('voiceStudio.previousLine')}
            icon={<ChevronLeft />}
            onClick={() => onStep(-1)}
          />
          <UIButton
            size="sm"
            variant="secondary"
            iconRight={<ChevronRight />}
            onClick={() => onStep(1)}
          >
            {t('voiceStudio.nextLine')}
          </UIButton>
        </div>
        <span className="ml-auto">
          <StatusBadge status={row.status} stale={row.stale} />
        </span>
      </div>

      {!english && (
        <section className="space-y-1.5">
          <h3 className={heading}>{t('voiceStudio.english')}</h3>
          <div
            lang={BASE_LANGUAGE}
            className="flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2 text-base text-ink"
          >
            <span className={`flex-1 ${row.base ? '' : 'italic text-muted'}`}>
              {row.base || t('voiceStudio.noEnglish')}
            </span>
            {hasEnglish && !many && (
              <UIButton
                size="sm"
                variant="ghost"
                aria-label={t('voiceStudio.playEnglish')}
                icon={
                  actions.playing === `en:${line.text}` ? <Pause /> : <Play />
                }
                onClick={() =>
                  actions.playing === `en:${line.text}`
                    ? actions.onStop()
                    : actions.onPlayEnglish(line)
                }
              />
            )}
          </div>
        </section>
      )}

      <section className="space-y-1.5">
        <h3 className={heading}>{t('voiceStudio.words')}</h3>
        {!english && canWord && row.wordings.length > 0 ? (
          <>
            {row.wordings.length > 1 && (
              <p className="text-sm text-muted">
                {t('voiceStudio.joined', { count: row.wordings.length })}
              </p>
            )}
            {row.wordings.map((wording, i) => (
              <WordsField
                // The words as saved are part of the key: a save or an Undo starts the box again.
                key={`${wording.key}:${i}:${wordsOf(lang, wording.key)}:${suggestion ?? ''}`}
                wording={wording}
                lang={lang}
                dir={dir}
                skills={skills}
                label={
                  row.wordings.length > 1
                    ? t('voiceStudio.wordsPart', { n: i + 1 })
                    : t('voiceStudio.words')
                }
                suggestion={suggestion}
                onDirty={setDirty}
                onSaved={(undo) => {
                  setSuggestion(undefined);
                  onSaved(undo);
                }}
              />
            ))}
            {many && (
              <p className="text-sm text-muted">
                {t('voiceStudio.versionsNote', { count: row.lines.length })}
              </p>
            )}
          </>
        ) : (
          <>
            <p
              lang={lang}
              dir={dir}
              className="rounded-xl border-2 border-line px-3 py-2 text-lg font-bold leading-relaxed text-ink"
            >
              {row.text}
            </p>
            {!english && (
              <p className="text-sm text-muted">
                {t(canWord ? 'voiceStudio.notHere' : 'voiceStudio.askAdmin')}
              </p>
            )}
          </>
        )}
      </section>

      {others.length > 0 && (
        <section className="space-y-1.5">
          <h3 className={heading}>{t('voiceStudio.otherWords')}</h3>
          <ul className="space-y-2">
            {others.map((v) => (
              <li
                key={v.text}
                className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-line px-3 py-2"
              >
                <span className="min-w-40 flex-1">
                  <span
                    lang={lang}
                    dir={dir}
                    className="block text-base font-bold text-ink"
                  >
                    {v.text}
                  </span>
                  <span className="text-xs text-muted">
                    {v.skills.map((id) => skillName(id)).join(', ')}
                  </span>
                </span>
                <UIButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSuggestion(v.text);
                    setDirty(true);
                  }}
                >
                  {t('voiceStudio.useThis')}
                </UIButton>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <h3 className={heading}>{t('voiceStudio.sound')}</h3>
        {row.lines.some((l) => l.stale) && (
          <p className={themeSystem.flash('warning', 'text-sm')}>
            {t('voiceStudio.staleNote')}
          </p>
        )}
        {dirty && (
          <p className="text-sm text-muted">{t('voiceStudio.saveFirst')}</p>
        )}
        {many ? (
          <>
            <ul className="space-y-2">
              {row.lines
                .slice((page - 1) * VERSIONS, page * VERSIONS)
                .map((l) => (
                  <li
                    key={l.text}
                    className="space-y-2 rounded-xl border-2 border-line p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        lang={lang}
                        dir={dir}
                        className="text-base font-bold text-ink"
                      >
                        {l.text}
                      </span>
                      <StatusBadge status={l.status} stale={Boolean(l.stale)} />
                    </div>
                    <SoundButtons line={l} actions={actions} locked={dirty} />
                  </li>
                ))}
            </ul>
            <UIPagination page={page} pages={pages} onPage={setPage} />
          </>
        ) : (
          <SoundButtons
            line={line}
            actions={actions}
            locked={dirty}
            onApproved={onApproved}
          />
        )}
      </section>

      <section className="space-y-2">
        <h3 className={heading}>{t('voiceStudio.heardIn')}</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          {row.kind && !row.skills && (
            <span className={`${BADGE} bg-surface-muted text-body`}>
              {t(
                row.kind === 'world'
                  ? 'voiceStudio.kind.world'
                  : 'voiceStudio.everySkill',
              )}
            </span>
          )}
          {(row.skills ?? (row.kind ? [] : skills)).map((id) => (
            <span key={id} className={`${BADGE} bg-surface-muted text-body`}>
              {skillName(id)}
            </span>
          ))}
          <span
            className={`${BADGE} ${GRADE_TONE} inline-flex items-center gap-1`}
          >
            <UIGradeIcon grade={line.grade} className="size-4" />
            {t('voiceStudio.fromGrade', { grade: gradeName(t, line.grade) })}
          </span>
          {line.group && (
            <span className={`${BADGE} ${GROUP_TONE}`}>
              {t(
                line.group === 'incorrect'
                  ? 'voiceStudio.kind.again'
                  : 'voiceStudio.kind.praise',
              )}
            </span>
          )}
          {line.source !== 'skill' && (
            <span className={`${BADGE} bg-surface-muted text-muted`}>
              {t(`voiceStudio.source.${line.source}`)}
            </span>
          )}
        </div>
        {line.label && <p className="text-sm text-muted">{line.label}</p>}
      </section>
    </div>
  );
}

/** Record, make with AI or upload; then listen, approve, or take it away. */
function SoundButtons({
  line,
  actions,
  locked,
  onApproved,
}: {
  line: StudioLine;
  actions: LineActions;
  locked: boolean;
  onApproved?: () => void;
}) {
  const { t } = useT();
  const file = useRef<HTMLInputElement>(null);
  const busy = actions.busy[line.text];
  const error = actions.errors[line.text];
  const recording = actions.recording === line.text;
  const off =
    locked || Boolean(busy) || (actions.recording !== null && !recording);
  const playing = actions.playing === `saved:${line.text}`;

  return (
    <div className="space-y-2" aria-busy={Boolean(busy)}>
      <div className="flex flex-wrap gap-2">
        {line.saved && (
          <UIButton
            size="sm"
            variant="secondary"
            disabled={off}
            icon={playing ? <Pause /> : <Play />}
            onClick={() => (playing ? actions.onStop() : actions.onPlay(line))}
          >
            {t('voiceStudio.play')}
          </UIButton>
        )}
        <UIButton
          size="sm"
          variant={recording ? 'danger' : line.saved ? 'secondary' : 'primary'}
          disabled={off}
          aria-pressed={recording}
          icon={recording ? <Square /> : <Mic />}
          onClick={() => actions.onRecord(line)}
        >
          {t(
            recording
              ? 'voiceStudio.stopRecording'
              : line.saved
                ? 'voiceStudio.reRecord'
                : 'voiceStudio.record',
          )}
        </UIButton>
        <UIButton
          size="sm"
          variant="secondary"
          disabled={off || actions.needsReader}
          isLoading={busy === 'generating'}
          icon={<Sparkles />}
          onClick={() => actions.onGenerate(line)}
        >
          {t(line.saved ? 'voiceStudio.remake' : 'voiceStudio.makeOne', {
            provider: actions.provider,
          })}
        </UIButton>
        <UIButton
          size="sm"
          variant="secondary"
          disabled={off}
          icon={<Upload />}
          onClick={() => file.current?.click()}
        >
          {t('voiceStudio.upload')}
        </UIButton>
        <input
          ref={file}
          type="file"
          accept="audio/*"
          className="hidden"
          aria-label={t('voiceStudio.upload')}
          onChange={(e) => {
            actions.onUpload(line, e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {line.saved && (
        <div className="flex flex-wrap gap-2">
          {line.status === 'draft' ? (
            <UIButton
              size="sm"
              variant="success"
              disabled={off}
              icon={<Check />}
              onClick={() =>
                void actions.onApprove(line, true).then(onApproved)
              }
            >
              {t(
                onApproved ? 'voiceStudio.approveNext' : 'voiceStudio.approve',
              )}
            </UIButton>
          ) : (
            <UIButton
              size="sm"
              variant="ghost"
              disabled={off}
              icon={<Undo2 />}
              onClick={() => void actions.onApprove(line, false)}
            >
              {t('voiceStudio.unapprove')}
            </UIButton>
          )}
          <UIButton
            size="sm"
            variant="ghost"
            disabled={off}
            icon={<Trash2 />}
            onClick={() => actions.onRemove(line)}
          >
            {t('voiceStudio.remove')}
          </UIButton>
        </div>
      )}
      {error && (
        <p role="alert" className={themeSystem.flash('error', 'text-sm')}>
          {error}
        </p>
      )}
    </div>
  );
}
