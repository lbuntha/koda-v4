import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, CircleDashed, Headphones } from 'lucide-react';

import { useT } from '../lib/i18n';
import { themeSystem } from '../lib/themeSystem';
import type { ApiError } from '../lib/sync';
import { COMMON_VOICE } from '../lib/voiceClips';
import { gradeSpan } from '../curriculum';
import { heardLines } from '../lib/heardLines';
import { SKILLS } from '../skills/registry';
import {
  UIDataTable,
  UIGradeBadge,
  UIProgressBar,
  UIStatGrid,
  UIStatTile,
  type UIDataTableColumn,
} from '../components/ui';
import { voiceSummary, type VoiceJob, type VoiceSummary } from './api';
import { countLines, type SavedLine } from './lines';
import { sharedLines, skillName, withCommon, type AllLines } from './shared';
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
  /** Of those, the ones every skill shares. */
  common: number;
  missing: number;
  draft: number;
  approved: number;
  job: VoiceJob | null;
}

const asSaved = (rows: [string, 'draft' | 'approved'][]): SavedLine[] =>
  rows.map(([text, status]) => ({ text, status, base: '', clipId: '' }));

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
  all,
  query,
}: {
  onOpen: (skillId: string) => void;
  /** Every skill's lines, read once by the page for all its tabs. */
  all: AllLines | null;
  /** Typed in the page's search: narrows the skills by name. */
  query: string;
}) {
  const { t } = useT();
  const [{ lang: chosen, upToGrade }] = useVoicePrefs();
  const lang = voiceLanguageFor(chosen);
  const [summary, setSummary] = useState<VoiceSummary | null>(null);
  const [error, setError] = useState('');
  const summaryRef = useRef(summary);
  summaryRef.current = summary;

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

  const everyRow = useMemo<Row[]>(() => {
    const none = {
      lines: 0,
      common: 0,
      missing: 0,
      draft: 0,
      approved: 0,
      job: null,
    };
    // The skills show at once, ready to open; their numbers join when read.
    if (!all || !summary)
      return SKILLS.map(({ manifest, lessons }) => ({
        ...none,
        id: manifest.id,
        name: skillName(manifest.id),
        grades: gradeSpan(lessons),
      }));
    const shared = sharedLines(all, lang);
    const common = asSaved(summary.skills[COMMON_VOICE]?.rows ?? []);
    return SKILLS.map(({ manifest, lessons }) => {
      const id = manifest.id;
      const row = { id, name: skillName(id), grades: gradeSpan(lessons) };
      const own = all.get(id);
      // A skill that teaches English has nothing to record in another language.
      if (!own)
        return {
          ...row,
          ...none,
          englishOnly: true,
        };
      const saved = summary.skills[id];
      const status = new Map(saved?.rows ?? []);
      const known = new Set(own.map((l) => l.text));
      const heard = heardLines(id, lang).filter(
        (text) => !known.has(text),
      ).length;
      const lines = withCommon(
        id,
        own.map((line) => {
          const said = status.get(line.text);
          return said
            ? { ...line, status: said, saved: asSaved([[line.text, said]])[0] }
            : line;
        }),
        common,
        shared,
      ).filter((l) => l.grade <= upToGrade);
      const counts = countLines(lines);
      const fromCommon = lines.filter((l) => l.owner === COMMON_VOICE);
      return {
        ...row,
        lines: counts.all + heard,
        common: fromCommon.length,
        // Common sounds still to record are counted once, on their own tab.
        missing:
          counts.missing +
          heard -
          fromCommon.filter((l) => l.status === 'missing').length,
        draft: lines.filter((l) => l.status === 'draft' && l.owner === id)
          .length,
        approved: counts.approved,
        job: saved?.job ?? null,
      };
    });
  }, [all, summary, lang, upToGrade]);
  const rows = everyRow.filter((r) =>
    r.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const ready = all !== null && summary !== null;
  const totals = everyRow.reduce(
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
      sortValue: (r) => r.name.toLowerCase(),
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
      render: (r) => (ready ? r.lines || '—' : '…'),
    },
    {
      key: 'common',
      header: t('voiceStudio.common'),
      numeric: true,
      align: 'right',
      sortValue: (r) => r.common,
      render: (r) => r.common || '—',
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
      render: (r) =>
        r.englishOnly || !ready ? (
          '—'
        ) : (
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

  // A search that names no skill: the lines it found, above, are the answer.
  if (!rows.length) return null;

  return (
    <div className="space-y-4">
      <UIStatGrid>
        <UIStatTile
          icon={<CircleDashed className="h-5 w-5" aria-hidden />}
          value={ready ? totals.missing : '…'}
          label={t('voiceStudio.overview.totalMissing')}
          tone="danger"
        />
        <UIStatTile
          icon={<Headphones className="h-5 w-5" aria-hidden />}
          value={ready ? totals.draft : '…'}
          label={t('voiceStudio.overview.totalDrafts')}
          tone="primary"
        />
        <UIStatTile
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden />}
          value={ready ? totals.approved : '…'}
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
