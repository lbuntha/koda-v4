import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, CircleDashed, Headphones } from 'lucide-react';

import { skillLanguage, useT } from '../lib/i18n';
import { themeSystem } from '../lib/themeSystem';
import type { ApiError } from '../lib/sync';
import { COMMON_VOICE } from '../lib/voiceClips';
import { gradeSpan } from '../curriculum';
import { heardLines } from '../lib/heardLines';
import { SKILLS, loadSkill } from '../skills/registry';
import { commonVoiceLines } from '../voice/common/lines';
import {
  UIDataTable,
  UIGradeBadge,
  UIProgressBar,
  UIStatGrid,
  UIStatTile,
  type UIDataTableColumn,
} from '../components/ui';
import { voiceSummary, type VoiceJob, type VoiceSummary } from './api';
import {
  countLines,
  studioLines,
  type SavedLine,
  type VoiceSource,
} from './lines';
import { useVoicePrefs, voiceLanguageFor } from './prefs';
import { BADGE, STATUS_TONE } from './badges';
import { POLL_MS } from './VoiceJobPanel';

/**
 * Every skill's voice in one language at a glance: what is missing, what waits
 * for a listen, what children already hear, and each skill's last run — for
 * the grades chosen above. "Open" goes to that skill's voice.
 */

interface Row {
  id: string;
  name: string;
  englishOnly?: boolean;
  /** First and last grade it teaches; none for the common voices. */
  grades?: [number, number];
  lines: number;
  missing: number;
  draft: number;
  approved: number;
  job: VoiceJob | null;
}

const asSaved = (rows: [string, 'draft' | 'approved'][]): SavedLine[] =>
  rows.map(([text, status]) => ({ text, status, base: '', clipId: '' }));

const commonSource: VoiceSource = {
  manifest: { id: COMMON_VOICE },
  lessons: [],
  voiceLines: commonVoiceLines,
};

const JOB_TONE: Record<VoiceJob['status'], string> = {
  running:
    'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
  done: STATUS_TONE.approved,
  cancelled: 'bg-surface-muted text-muted',
  failed: STATUS_TONE.missing,
  interrupted: STATUS_TONE.missing,
};

export function VoiceOverview({
  onOpen,
}: {
  onOpen: (skillId: string) => void;
}) {
  const { t } = useT();
  const [{ lang: chosen, upToGrade }] = useVoicePrefs();
  const lang = voiceLanguageFor(chosen);
  const [sources, setSources] = useState<VoiceSource[] | null>(null);
  const [summary, setSummary] = useState<VoiceSummary | null>(null);
  const [error, setError] = useState('');
  const summaryRef = useRef(summary);
  summaryRef.current = summary;

  // Skills' line lists — code, loaded once.
  useEffect(() => {
    let alive = true;
    void Promise.all(SKILLS.map((s) => loadSkill(s.manifest.id))).then(
      (loaded) => {
        if (alive)
          setSources([
            commonSource,
            ...loaded.filter((s): s is NonNullable<typeof s> => Boolean(s)),
          ]);
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  // What is saved — per language, read again while a run is going.
  useEffect(() => {
    let alive = true;
    const read = () =>
      voiceSummary(lang)
        .then((next) => {
          if (!alive) return;
          setSummary(next);
          setError('');
        })
        .catch(
          (err: ApiError) =>
            alive &&
            setError(
              err?.isOffline
                ? t('voiceStudio.offline')
                : (err?.message ?? String(err)),
            ),
        );
    setSummary(null);
    void read();
    const timer = setInterval(() => {
      if (
        Object.values(summaryRef.current?.skills ?? {}).some(
          (s) => s.job?.status === 'running',
        )
      )
        void read();
    }, POLL_MS * 3);
    return () => {
      alive = false;
      clearInterval(timer);
    };
    // `t` is only for the error text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const rows = useMemo<Row[]>(() => {
    if (!sources || !summary) return [];
    const names = new Map(SKILLS.map((s) => [s.manifest.id, s.manifest.name]));
    return sources.map((source) => {
      const id = source.manifest.id;
      // A skill that teaches English has nothing to record in another language.
      if (skillLanguage(id, lang) !== lang)
        return {
          id,
          name: names.get(id) ?? id,
          grades: gradeSpan(source.lessons),
          englishOnly: true,
          lines: 0,
          missing: 0,
          draft: 0,
          approved: 0,
          job: null,
        };
      const saved = summary.skills[id];
      const lines = studioLines(
        source,
        lang,
        heardLines(id, lang),
        asSaved(saved?.rows ?? []),
      ).filter((l) => l.grade <= upToGrade && l.source !== 'saved');
      const counts = countLines(lines);
      return {
        id,
        name:
          id === COMMON_VOICE ? t('voiceStudio.common') : (names.get(id) ?? id),
        grades: gradeSpan(source.lessons),
        lines: counts.all,
        missing: counts.missing,
        draft: counts.draft,
        approved: counts.approved,
        job: saved?.job ?? null,
      };
    });
  }, [sources, summary, lang, upToGrade, t]);

  const totals = rows.reduce(
    (sum, r) => ({
      missing: sum.missing + r.missing,
      draft: sum.draft + r.draft,
      approved: sum.approved + r.approved,
    }),
    { missing: 0, draft: 0, approved: 0 },
  );

  const columns: UIDataTableColumn<Row>[] = [
    {
      key: 'name',
      header: t('voiceStudio.overview.skill'),
      sortValue: (r) => (r.id === COMMON_VOICE ? '' : r.name.toLowerCase()),
      render: (r) => (
        <button
          type="button"
          onClick={() => onOpen(r.id)}
          className="cursor-pointer text-left font-bold text-ink hover:text-indigo-600 dark:hover:text-indigo-300"
        >
          {r.name}
          {r.englishOnly && (
            <span className="block text-xs font-normal text-muted">
              {t('voiceStudio.overview.englishOnly')}
            </span>
          )}
        </button>
      ),
    },
    {
      key: 'grade',
      header: t('ages.label'),
      nowrap: true,
      sortValue: (r) => (r.grades ? r.grades[0] * 100 + r.grades[1] : -1000),
      render: (r) => (r.grades ? <UIGradeBadge grades={r.grades} /> : '—'),
    },
    {
      key: 'lines',
      header: t('voiceStudio.overview.lines'),
      numeric: true,
      align: 'right',
      sortValue: (r) => r.lines,
      render: (r) => r.lines || '—',
    },
    {
      key: 'missing',
      header: t('voiceStudio.overview.missing'),
      numeric: true,
      align: 'right',
      sortValue: (r) => r.missing,
      render: (r) =>
        r.missing ? (
          <span className="font-bold text-rose-600 dark:text-rose-300">
            {r.missing}
          </span>
        ) : (
          '—'
        ),
    },
    {
      key: 'draft',
      header: t('voiceStudio.overview.drafts'),
      numeric: true,
      align: 'right',
      sortValue: (r) => r.draft,
      render: (r) =>
        r.draft ? (
          <span className="font-bold text-violet-600 dark:text-violet-300">
            {r.draft}
          </span>
        ) : (
          '—'
        ),
    },
    {
      key: 'done',
      header: t('voiceStudio.overview.done'),
      sortValue: (r) => (r.lines ? r.approved / r.lines : 1),
      render: (r) => r.englishOnly ? '—' : (
        <div className="min-w-28">
          <UIProgressBar
            value={r.approved}
            max={Math.max(1, r.lines)}
            size="sm"
            tone="emerald"
            label={t('voiceStudio.overview.done')}
            caption={t('voiceStudio.overview.approvedOf', {
              approved: r.approved,
              total: r.lines,
            })}
          />
        </div>
      ),
    },
    {
      key: 'run',
      header: t('voiceStudio.overview.lastRun'),
      nowrap: true,
      sortValue: (r) => r.job?.status ?? '',
      render: (r) =>
        r.job ? (
          <span className={`${BADGE} ${JOB_TONE[r.job.status]}`}>
            {t(`voiceStudio.overview.run.${r.job.status}`, {
              made: r.job.made,
              total: r.job.total,
            })}
          </span>
        ) : (
          <span className="text-xs text-muted">—</span>
        ),
    },
    {
      key: 'open',
      header: '',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => onOpen(r.id)}
          className={themeSystem.button('secondary', 'sm')}
        >
          {t('voiceStudio.overview.open')}
        </button>
      ),
    },
  ];

  if (error)
    return (
      <p role="alert" className={themeSystem.flash('error', 'text-sm')}>
        {error}
      </p>
    );
  if (!sources || !summary)
    return (
      <p className="py-10 text-center text-sm text-muted">
        {t('voiceStudio.loading')}
      </p>
    );

  return (
    <div className="space-y-4">
      <UIStatGrid>
        <UIStatTile
          icon={<CircleDashed className="h-5 w-5" aria-hidden />}
          value={totals.missing}
          label={t('voiceStudio.overview.totalMissing')}
          tone="danger"
        />
        <UIStatTile
          icon={<Headphones className="h-5 w-5" aria-hidden />}
          value={totals.draft}
          label={t('voiceStudio.overview.totalDrafts')}
          tone="primary"
        />
        <UIStatTile
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden />}
          value={totals.approved}
          label={t('voiceStudio.overview.totalApproved')}
          tone="success"
        />
      </UIStatGrid>
      <UIDataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        defaultSort={{ key: 'name', direction: 'asc' }}
        caption={t('voiceStudio.overview.caption')}
      />
    </div>
  );
}
