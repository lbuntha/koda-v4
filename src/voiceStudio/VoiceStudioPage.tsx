import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';

import { BASE_LANGUAGE, useT } from '../lib/i18n';
import { studioLinkFor, studioLinkUsed } from '../lib/studioLink';
import { themeSystem } from '../lib/themeSystem';
import { COMMON_VOICE } from '../lib/voiceClips';
import { SKILLS } from '../skills/registry';
import {
  UIButton,
  UIPagination,
  UISearchInput,
  UITabs,
} from '../components/ui';
import { commonVoiceLines } from '../voice/common/lines';
import { useVoicePrefs, voiceLanguageFor, voiceLanguages } from './prefs';
import {
  sharedLines,
  skillName,
  twoWordings,
  useAllLines,
  type AllLines,
  type SharedLine,
} from './shared';
import { TwoWordings, useKeptWordings } from './TwoWordings';
import { useVoxReader } from './useVoxReader';
import { VoiceBar } from './VoiceBar';
import { VoiceOverview } from './VoiceOverview';
import { VoiceWorkbench } from './VoiceWorkbench';

/**
 * Voice Studio: where every skill's voice stands, the common sounds, and the
 * words themselves.
 *
 * Each skill's own lines are also voiced from its page in Skills Studio; the
 * same screen opens here, so a whole language can be worked through from one
 * place. One search looks through everything: a wrong word is usually heard in
 * a lesson, by someone who does not know which skill keeps it.
 */

type View = 'skills' | 'common' | 'words' | 'art';
const RESULTS = 10;

export function VoiceStudioPage() {
  const { t } = useT();
  const [view, setView] = useState<View>('skills');
  const [open, setOpen] = useState<{ id: string; line?: string } | null>(() => {
    const link = studioLinkFor('voice-studio');
    return link && { id: link.skill, line: link.line };
  });
  useEffect(studioLinkUsed, []);
  const [query, setQuery] = useState('');
  const [{ lang: chosen }] = useVoicePrefs();
  const lang = voiceLanguageFor(chosen);
  const dir = voiceLanguages().find((l) => l.code === lang)?.dir ?? 'ltr';
  const all = useAllLines(lang);
  const kept = useKeptWordings();
  const shared = useMemo(
    () => (all ? sharedLines(all, lang) : new Map<string, SharedLine>()),
    [all, lang],
  );
  const pairs = useMemo(() => (all ? twoWordings(all, lang) : []), [all, lang]);
  const commonCount = useMemo(
    () =>
      new Set([...commonVoiceLines(lang).map((l) => l.text), ...shared.keys()])
        .size,
    [lang, shared],
  );

  if (open) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <UIButton
            variant="ghost"
            size="sm"
            icon={<ChevronLeft />}
            onClick={() => setOpen(null)}
          >
            {t('voiceStudio.overview.allSkills')}
          </UIButton>
          <h2 className="text-lg font-bold text-ink">
            {open.id === COMMON_VOICE
              ? t('voiceStudio.common')
              : skillName(open.id)}
          </h2>
        </div>
        <VoiceWorkbench skillId={open.id} focus={open.line} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t('voiceStudio.intro')}</p>
      <UITabs
        items={[
          {
            id: 'skills',
            label: t('voiceStudio.overview.tab'),
            count: SKILLS.length,
          },
          {
            id: 'common',
            label: t('voiceStudio.common'),
            // Known once every skill is read: no number beats a wrong one.
            count: all ? commonCount : undefined,
          },
          ...(lang === BASE_LANGUAGE
            ? []
            : [
                {
                  id: 'words' as const,
                  label: t('voiceStudio.twoWordings'),
                  count: all
                    ? pairs.filter((w) => !kept.isKept(w)).length
                    : undefined,
                },
              ]),
          { id: 'art', label: t('artFlow.title') },
        ]}
        value={view}
        onChange={setView}
        label={t('nav.voice-studio')}
      />
      {view === 'common' || view === 'art' ? (
        <VoiceWorkbench
          key={view}
          skillId={COMMON_VOICE}
          art={view === 'art'}
        />
      ) : (
        <>
          <Bar lang={lang} />
          {view === 'words' && lang !== BASE_LANGUAGE ? (
            all ? (
              <TwoWordings items={pairs} lang={lang} dir={dir} kept={kept} />
            ) : (
              <p className="py-10 text-center text-sm text-muted">
                {t('voiceStudio.loading')}
              </p>
            )
          ) : (
            <>
              {lang !== BASE_LANGUAGE && (
                <div
                  className={themeSystem.card(
                    'default',
                    'flex flex-wrap items-center justify-between gap-3 p-4',
                  )}
                >
                  <div className="min-w-56 flex-1">
                    <h2 className="text-base font-extrabold text-ink">
                      {t('voiceStudio.startCommon')}
                    </h2>
                    <p className="text-sm text-muted">
                      {t('voiceStudio.startCommonNote', {
                        count: all ? commonCount : '…',
                      })}
                    </p>
                  </div>
                  <UIButton onClick={() => setView('common')}>
                    {t('voiceStudio.openCommon')}
                  </UIButton>
                </div>
              )}
              <UISearchInput
                label={t('voiceStudio.searchAll')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <FoundLines
                query={query}
                all={all}
                shared={shared}
                lang={lang}
                dir={dir}
                onOpen={setOpen}
              />
              <VoiceOverview
                all={all}
                query={query}
                onOpen={(id) => setOpen({ id })}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

/** Its own component: the reader is asked for only where no workbench asks already. */
function Bar({ lang }: { lang: string }) {
  return <VoiceBar vox={useVoxReader(lang)} />;
}

/** The lines a search finds, in any skill: a common one once, not once a skill. */
function FoundLines({
  query,
  all,
  shared,
  lang,
  dir,
  onOpen,
}: {
  query: string;
  all: AllLines | null;
  shared: ReadonlyMap<string, SharedLine>;
  lang: string;
  dir: 'ltr' | 'rtl';
  onOpen: (to: { id: string; line: string }) => void;
}) {
  const { t } = useT();
  const needle = useDeferredValue(query.trim().toLowerCase());
  const [page, setPage] = useState({ needle: '', at: 1 });
  const entries = useMemo(() => {
    const common = new Set([
      ...commonVoiceLines(lang).map((l) => l.text),
      ...shared.keys(),
    ]);
    return [
      ...commonVoiceLines(lang).map((l) => ({ ...l, id: COMMON_VOICE })),
      ...[...shared.values()].map((l) => ({ ...l, id: COMMON_VOICE })),
      ...[...(all ?? [])].flatMap(([id, lines]) =>
        lines
          .filter((l) => !common.has(l.text))
          .map((l) => ({ text: l.text, base: l.base, id })),
      ),
    ].map((l) => ({ ...l, find: `${l.text} ${l.base}`.toLowerCase() }));
  }, [all, shared, lang]);
  const found = useMemo(
    () => (needle ? entries.filter((l) => l.find.includes(needle)) : []),
    [entries, needle],
  );
  if (!needle) return null;
  const pages = Math.max(1, Math.ceil(found.length / RESULTS));
  const at = page.needle === needle ? Math.min(page.at, pages) : 1;
  return (
    <section aria-label={t('voiceStudio.foundLines')} className="space-y-2">
      <h2 className="text-base font-extrabold text-ink">
        {t('voiceStudio.foundLines')}{' '}
        {all && (
          <span className="text-sm font-bold text-muted">{found.length}</span>
        )}
      </h2>
      {!all && (
        // Not every skill is read yet: what is found so far is not the whole answer.
        <p role="status" className="text-sm text-muted">
          {t('voiceStudio.loading')}
        </p>
      )}
      {found.length === 0 ? (
        all && (
          <p className="text-sm text-muted">{t('voiceStudio.nothing')}</p>
        )
      ) : (
        <ul
          className={themeSystem.card(
            'default',
            'divide-y divide-line overflow-hidden',
          )}
        >
          {found.slice((at - 1) * RESULTS, at * RESULTS).map((line, i) => (
            <li key={`${line.id}:${line.text}:${i}`}>
              <button
                type="button"
                onClick={() => onOpen({ id: line.id, line: line.text })}
                className="flex w-full cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left transition hover:bg-surface-muted"
              >
                <span className="min-w-48 flex-1">
                  <span
                    lang={lang}
                    dir={dir}
                    className="block text-base font-bold leading-relaxed text-ink"
                  >
                    {line.text}
                  </span>
                  {lang !== BASE_LANGUAGE && (
                    <span lang={BASE_LANGUAGE} className="text-sm text-muted">
                      {line.base}
                    </span>
                  )}
                </span>
                <span className="text-sm font-bold text-muted">
                  {line.id === COMMON_VOICE
                    ? t('voiceStudio.common')
                    : skillName(line.id)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <UIPagination
        page={at}
        pages={pages}
        onPage={(next) => setPage({ needle, at: next })}
      />
    </section>
  );
}
